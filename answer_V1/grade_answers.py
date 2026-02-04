import os
import json
import sys
import re
from openai import OpenAI
from dotenv import load_dotenv
from collections import defaultdict

# Load environment variables
load_dotenv()

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


def extract_student_answers(student_markdown, expected_question_numbers=None):
    """
    Extract student answers and student name from the markdown content.

    Args:
        student_markdown (str): Markdown content from student's answer sheet
        expected_question_numbers (list): List of expected question numbers (e.g., ["1a", "1b", "2i)", "2ii)"])

    Returns:
        dict: Dictionary with student info and answers:
              {
                "student_name": "Full Name",
                "first_name": "First",
                "last_name": "Last",
                "answers": {"1a": "answer 1a", "1b": "answer 1b", ...}
              }
    """
    try:
        print("Extracting student answers and name...")

        # Build the expected questions section if provided
        expected_questions_text = ""
        if expected_question_numbers and len(expected_question_numbers) > 0:
            questions_list = ", ".join([f'"{q}"' for q in expected_question_numbers])
            expected_questions_text = f"""

EXPECTED QUESTION NUMBERS:
The exam has these question numbers: {questions_list}

CRITICAL INSTRUCTIONS FOR MATCHING:
- Map the student's messy/handwritten question numbers to these EXACT expected question numbers
- Students may write variations like:
  - "प्र. १ अ. १." or "1 a 1" or "1a1" → should map to the expected format
  - "i)" or "1) i)" or "Q1 i)" → intelligently map to expected format like "1i)" if that exists
  - Numbers in Marathi (१, २, etc.) → convert to English (1, 2, etc.)
- Use context from section headers to determine the correct parent question number
- If you see "i)" under a section marked "1.", map it to "1i)" not just "i)"
- ONLY use question numbers from the expected list above
- If you cannot confidently map a student's answer to an expected question number, use the closest match
"""

        response = client.chat.completions.create(
            model="gpt-4o-mini",  # Using mini for large documents (128K context window)
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert answer extraction assistant. You extract student names and answers from exam/quiz documents, intelligently mapping messy handwritten question numbers to expected format."
                },
                {
                    "role": "user",
                    "content": f"""Extract the student's name AND all answers from this student answer sheet.

Student Answer Sheet (Markdown):
{student_markdown}
{expected_questions_text}

Look for the student's name at the top of the sheet. Common formats include:
- "Name: John Doe"
- "Student Name: John Doe"
- "Student: John Doe"
- Just "John Doe" at the top

Return a JSON object with:
{{
  "student_name": "Full Name or null if not found",
  "first_name": "First or null if not found",
  "last_name": "Last or null if not found",
  "answers": {{
    "1a": "student's answer to question 1a...",
    "1b": "student's answer to question 1b...",
    "2i)": "student's answer to question 2i)..."
  }}
}}

Important:
- Try to extract the student's name from the document
- Split the name into first_name and last_name
- If name is not found in document, set student_name, first_name, and last_name to null
- Extract the complete answer for each question
- Preserve tables, calculations, and formatting in answers
- Use the EXACT expected question numbers as keys (from the list above)
- Map messy/handwritten question numbers intelligently to expected format
- If a question has no answer, set the value to "No answer provided"
- Handle Marathi/Hindi numerals and convert them appropriately
"""
                }
            ],
            temperature=0.1,
            response_format={"type": "json_object"}
        )

        result = response.choices[0].message.content
        extraction_result = json.loads(result)

        # Ensure the result has the expected structure
        if "answers" not in extraction_result:
            # If old format (just question answers), convert to new format
            extraction_result = {
                "student_name": None,
                "first_name": None,
                "last_name": None,
                "answers": extraction_result
            }

        return extraction_result

    except Exception as e:
        print(f"Error extracting student answers: {e}")
        import traceback
        traceback.print_exc()
        return None


def grade_question_group(question_group, student_answers, grading_config=None):
    """
    Grade all sub-questions in a question group in a single API call.

    Args:
        question_group (dict): Group with parent_question and sub_questions array
        student_answers (dict): All student answers mapped by full question number (e.g., "1i)", "1ii)")
        grading_config (dict): Optional grading configuration

    Returns:
        list: List of grading results for each sub-question
    """
    try:
        parent = question_group.get('parent_question')
        sub_questions = question_group.get('sub_questions', [])

        if not sub_questions:
            return []

        # Build prompt for grading all sub-questions at once
        questions_section = ""

        for sq in sub_questions:
            sub_num = sq.get('question_number')  # e.g., "i)"
            full_num = f"{parent}{sub_num}"  # e.g., "1i)"

            student_answer = student_answers.get(full_num, "No answer provided")
            config = grading_config.get(full_num, {}) if grading_config else {}
            max_points = config.get('max_points', sq.get('max_points', 10))
            correct_answer = sq.get('correct_answer', 'Not provided')

            rubric_section = ""
            if config.get('rubric'):
                rubric_section = f"\nGRADING RUBRIC: {config['rubric']}"

            partial_credit_section = ""
            if config.get('enable_partial_credit', True) and config.get('partial_credit_levels'):
                partial_credit_section = "\nPARTIAL CREDIT LEVELS:\n"
                for level in config['partial_credit_levels']:
                    partial_credit_section += f"- {level['percentage']}%: {level['description']}\n"

            questions_section += f"""
--- SUB-QUESTION {full_num} (Max Points: {max_points}) ---
QUESTION TEXT: {sq.get('question_text')}
CONTEXT/DATA: {sq.get('context', 'No context provided')}
CORRECT ANSWER: {correct_answer}
STUDENT ANSWER: {student_answer}
{rubric_section}{partial_credit_section}

"""

        prompt = f"""You are an expert grader for exam/quiz answers. Grade ALL the following sub-questions for Question {parent} in one response.

{questions_section}

Grade ALL sub-questions and provide detailed feedback for each. Return a JSON object with a "results" array:
{{
  "results": [
    {{
      "question_number": "1i)",
      "score": <number between 0-max_points>,
      "percentage": <percentage score 0-100>,
      "feedback": "Detailed feedback explaining what was correct/incorrect",
      "strengths": ["List of things done well"],
      "improvements": ["List of areas needing improvement"]
    }},
    {{
      "question_number": "1ii)",
      ...
    }}
  ]
}}

CRITICAL GRADING INSTRUCTIONS:
- Compare the STUDENT ANSWER against the CORRECT ANSWER provided for each sub-question
- Award points based on accuracy, not just completeness or presentation
- Accuracy: Does the student's answer match the correct answer? Are the facts, calculations, or conclusions correct?
- Completeness: Did they include all required components from the correct answer?
- Formatting: Is it presented properly (tables, statements, etc.)?
- Methodology: Did they show proper working/calculations that lead to the correct answer?

Be fair but thorough. Base your grading on correctness first, then presentation."""

        print(f"Grading Question {parent} ({len(sub_questions)} sub-questions) in one API call...")

        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert exam grader. You provide fair, detailed, and constructive feedback. You can efficiently grade multiple related sub-questions in one response."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.2,
            response_format={"type": "json_object"}
        )

        result = response.choices[0].message.content
        grading_result = json.loads(result)
        results = grading_result.get('results', [])

        # Format and validate results
        formatted_results = []
        for sq in sub_questions:
            sub_num = sq.get('question_number')
            full_num = f"{parent}{sub_num}"

            config = grading_config.get(full_num, {}) if grading_config else {}
            max_points = config.get('max_points', sq.get('max_points', 10))

            # Find result for this sub-question
            result_for_sq = next((r for r in results if r.get('question_number') == full_num), None)

            if result_for_sq:
                # Cap score at max_points
                if result_for_sq.get('score', 0) > max_points:
                    result_for_sq['score'] = max_points
                    result_for_sq['percentage'] = 100
                formatted_results.append(result_for_sq)
            else:
                # AI didn't return result for this sub-question
                formatted_results.append({
                    "question_number": full_num,
                    "score": 0,
                    "percentage": 0,
                    "feedback": "Error: No grading result returned for this sub-question",
                    "strengths": [],
                    "improvements": []
                })

        return formatted_results

    except Exception as e:
        print(f"Error grading question group {parent}: {e}")
        import traceback
        traceback.print_exc()

        # Return error results for all sub-questions
        error_results = []
        parent = question_group.get('parent_question')
        for sq in question_group.get('sub_questions', []):
            sub_num = sq.get('question_number')
            full_num = f"{parent}{sub_num}"
            error_results.append({
                "question_number": full_num,
                "score": 0,
                "percentage": 0,
                "feedback": f"Error grading: {str(e)}",
                "strengths": [],
                "improvements": []
            })
        return error_results


def grade_answer(question_data, student_answer, grading_config=None):
    """
    Grade a single student answer against the correct answer.

    Args:
        question_data (dict): Question with context and correct answer
        student_answer (str): Student's answer
        grading_config (dict): Optional grading configuration with rubric and partial credit

    Returns:
        dict: Grading result with score and feedback
    """
    try:
        question_num = str(question_data.get('question_number'))
        config = grading_config.get(question_num, {}) if grading_config else {}

        # Get max points (default to 10 if not configured)
        max_points = config.get('max_points', question_data.get('max_points', 10))

        # Build rubric section
        rubric_section = ""
        if config.get('rubric'):
            rubric_section = f"\n\nGRADING RUBRIC:\n{config['rubric']}\n"

        # Build partial credit section
        partial_credit_section = ""
        if config.get('enable_partial_credit', True) and config.get('partial_credit_levels'):
            partial_credit_section = "\n\nPARTIAL CREDIT LEVELS:\n"
            for level in config['partial_credit_levels']:
                partial_credit_section += f"- {level['percentage']}%: {level['description']}\n"
            partial_credit_section += "\nUse these levels as guidance for partial credit scoring."

        prompt = f"""You are an expert grader for exam/quiz answers. Grade the student's answer against the correct answer.

QUESTION:
{question_data.get('question_text')}

CONTEXT/DATA:
{question_data.get('context', 'No context provided')}

CORRECT ANSWER:
{question_data.get('correct_answer')}

STUDENT ANSWER:
{student_answer}
{rubric_section}{partial_credit_section}

Grade the student's answer and provide detailed feedback. Return a JSON object with:
{{
  "score": <number between 0-{max_points}>,
  "percentage": <percentage score 0-100>,
  "feedback": "Detailed feedback explaining what was correct, what was incorrect, and suggestions for improvement",
  "strengths": ["List of things done well"],
  "improvements": ["List of areas needing improvement"]
}}

Grading criteria:
- Accuracy: Is the answer mathematically/factually correct?
- Completeness: Did they include all required components?
- Formatting: Is it presented properly (tables, statements, etc.)?
- Methodology: Did they show proper working/calculations?

Be fair but thorough in your grading. Consider the rubric and partial credit levels provided above."""

        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert exam grader. You provide fair, detailed, and constructive feedback on student answers."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.2,
            response_format={"type": "json_object"}
        )

        result = response.choices[0].message.content
        grading_result = json.loads(result)

        # Ensure score doesn't exceed max_points
        if grading_result.get('score', 0) > max_points:
            grading_result['score'] = max_points
            grading_result['percentage'] = 100

        return grading_result

    except Exception as e:
        print(f"Error grading answer: {e}")
        import traceback
        traceback.print_exc()
        return {
            "score": 0,
            "percentage": 0,
            "feedback": f"Error grading answer: {str(e)}",
            "strengths": [],
            "improvements": []
        }


def grade_all_answers(question_groups, student_markdown, grading_config=None):
    """
    Grade all student answers using batch grading by question groups.

    Args:
        question_groups (list): List of question groups with parent_question and sub_questions
        student_markdown (str): Markdown content from student's answer sheet
        grading_config (dict): Optional grading configuration with rubrics and partial credit

    Returns:
        dict: Complete grading report with student info
    """
    # Extract expected question numbers from question groups (parent + sub combined)
    expected_question_numbers = []
    for group in question_groups:
        parent = group.get('parent_question')
        for sq in group.get('sub_questions', []):
            sub_num = sq.get('question_number')
            full_num = f"{parent}{sub_num}"
            expected_question_numbers.append(full_num)

    print(f"Expected question numbers: {expected_question_numbers}")
    print(f"Question groups: {len(question_groups)}")

    # Extract student answers and name with expected question numbers for intelligent mapping
    extraction_result = extract_student_answers(student_markdown, expected_question_numbers)
    if not extraction_result:
        return None

    # Get student info and answers from extraction result
    student_answers = extraction_result.get('answers', {})
    extracted_name = extraction_result.get('student_name')
    extracted_first_name = extraction_result.get('first_name')
    extracted_last_name = extraction_result.get('last_name')

    graded_results = []
    total_score = 0
    max_score = 0

    # Grade each question group in batch
    for group in question_groups:
        parent = group.get('parent_question')

        # Grade all sub-questions in this group in one API call
        group_results = grade_question_group(group, student_answers, grading_config)

        # Compile results for each sub-question
        for idx, sq in enumerate(group.get('sub_questions', [])):
            sub_num = sq.get('question_number')
            full_num = f"{parent}{sub_num}"

            grading = group_results[idx] if idx < len(group_results) else {
                "question_number": full_num,
                "score": 0,
                "percentage": 0,
                "feedback": "Error: No grading result",
                "strengths": [],
                "improvements": []
            }

            # Get max points
            config = grading_config.get(full_num, {}) if grading_config else {}
            question_max_points = config.get('max_points', sq.get('max_points', 10))

            # Compile result
            result = {
                "question_number": full_num,
                "question_text": sq.get('question_text'),
                "context": sq.get('context'),
                "correct_answer": sq.get('correct_answer', ''),
                "student_answer": student_answers.get(full_num, "No answer provided"),
                "score": grading.get('score', 0),
                "max_points": question_max_points,
                "percentage": grading.get('percentage', 0),
                "feedback": grading.get('feedback', ''),
                "strengths": grading.get('strengths', []),
                "improvements": grading.get('improvements', [])
            }

            graded_results.append(result)
            total_score += grading.get('score', 0)
            max_score += question_max_points

    # Calculate overall statistics
    overall_percentage = (total_score / max_score * 100) if max_score > 0 else 0

    total_questions = sum(len(g.get('sub_questions', [])) for g in question_groups)

    return {
        "student_info": {
            "student_name": extracted_name,
            "first_name": extracted_first_name,
            "last_name": extracted_last_name
        },
        "graded_questions": graded_results,
        "summary": {
            "total_questions": total_questions,
            "total_score": round(total_score, 2),
            "total_marks": max_score,
            "percentage": round(overall_percentage, 2),
            "grade": get_letter_grade(overall_percentage)
        }
    }


def get_letter_grade(percentage):
    """Convert percentage to letter grade."""
    if percentage >= 90:
        return "A"
    elif percentage >= 80:
        return "B"
    elif percentage >= 70:
        return "C"
    elif percentage >= 60:
        return "D"
    else:
        return "F"


def main(questions_json_path=None, student_markdown_path=None, output_file=None):
    """Main function to grade student answers."""

    if not questions_json_path or not student_markdown_path:
        print("Error: Both questions JSON and student markdown are required!")
        print("Usage: python grade_answers.py <questions_groups.json> <student_answers.md> [graded_output.json]")
        return

    # Load question groups
    print(f"Loading question groups from {questions_json_path}...")
    try:
        with open(questions_json_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        # Handle both grouped and flat structures
        if isinstance(data, list) and len(data) > 0:
            if 'parent_question' in data[0]:
                # New grouped format
                question_groups = data
                total_questions = sum(len(g.get('sub_questions', [])) for g in question_groups)
                print(f"✓ Loaded {len(question_groups)} question groups with {total_questions} total questions")
            else:
                # Old flat format - need to convert or error
                print("Error: Old flat format not supported. Please re-parse questions.")
                return
        else:
            print("Error: Invalid questions file format")
            return
    except Exception as e:
        print(f"Error reading questions file: {e}")
        return

    # Load student answers markdown
    print(f"Loading student answers from {student_markdown_path}...")
    try:
        with open(student_markdown_path, "r", encoding="utf-8") as f:
            student_markdown = f.read()

        print(f"✓ Loaded student answers ({len(student_markdown)} characters)")
    except Exception as e:
        print(f"Error reading student answers: {e}")
        return

    print("\n" + "="*50)
    print("GRADING STUDENT ANSWERS (BATCH MODE)")
    print("="*50 + "\n")

    # Grade all answers using batch grading
    grading_report = grade_all_answers(question_groups, student_markdown)

    if grading_report:
        print("\n" + "="*50)
        print("GRADING COMPLETE")
        print("="*50)

        summary = grading_report['summary']
        print(f"\nTotal Score: {summary['total_score']}/{summary['total_marks']}")
        print(f"Percentage: {summary['percentage']}%")
        print(f"Grade: {summary['grade']}")

        # Display individual results
        for result in grading_report['graded_questions']:
            max_pts = result.get('max_points', 10)
            print(f"\nQuestion {result['question_number']}: {result['score']}/{max_pts} ({result['percentage']}%)")
            print(f"Feedback: {result['feedback'][:100]}...")

        # Save results
        if output_file is None:
            output_file = "grading_report.json"

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(grading_report, f, indent=2, ensure_ascii=False)

        print(f"\n✓ Grading report saved to: {output_file}")

        return grading_report
    else:
        print("✗ Failed to grade answers")
        return None


if __name__ == "__main__":
    questions_json_path = sys.argv[1] if len(sys.argv) > 1 else None
    student_markdown_path = sys.argv[2] if len(sys.argv) > 2 else None
    output_file = sys.argv[3] if len(sys.argv) > 3 else None

    main(questions_json_path, student_markdown_path, output_file)