import os
import json
import sys
from openai import OpenAI
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


def extract_text_from_json(json_file_path):
    """
    Extract HTML content from the datalab JSON output format (model answer sheet).

    Args:
        json_file_path (str): Path to the JSON file

    Returns:
        str: Extracted HTML content
    """
    try:
        with open(json_file_path, "r", encoding="utf-8") as f:
            json_data = json.load(f)

        html_parts = []

        # Process each page in the children array
        for page in json_data.get('children', []):
            html_content = page.get('html', '')

            if html_content:
                html_parts.append(html_content)

        extracted_html = "\n\n".join(html_parts)
        return extracted_html

    except Exception as e:
        print(f"Error reading JSON file: {e}")
        return None


def match_answers(question_groups, model_answers_text):
    """
    Match questions with their correct answers from the model answer sheet.

    Args:
        question_groups (list): List of question groups with parent_question and sub_questions
        model_answers_text (str): The text/HTML from the model answer sheet

    Returns:
        list: Updated question groups with correct_answer field added to each sub-question
    """

    # Create the prompt for OpenAI
    prompt = f"""You are an answer extraction assistant for exam/quiz documents. You need to match questions with their correct answers from a model answer sheet.

QUESTION GROUPS:
{json.dumps(question_groups, indent=2)}

MODEL ANSWER SHEET:
{model_answers_text}

For each sub-question in the question groups, find the corresponding correct answer from the model answer sheet.

Return a JSON object with a "question_groups" array in the EXACT SAME STRUCTURE, but with correct_answer added to each sub-question:
{{
  "question_groups": [
    {{
      "parent_question": "1",
      "sub_questions": [
        {{
          "question_number": "i)",
          "question_text": "Complete the sentence...",
          "context": "...",
          "correct_answer": "The complete correct answer for question 1i)"
        }},
        {{
          "question_number": "ii)",
          "question_text": "...",
          "context": "...",
          "correct_answer": "The complete correct answer for question 1ii)"
        }}
      ]
    }},
    {{
      "parent_question": "2",
      "sub_questions": [
        {{
          "question_number": "i)",
          "question_text": "...",
          "context": "...",
          "correct_answer": "The complete correct answer for question 2i)"
        }}
      ]
    }}
  ]
}}

Important:
- MAINTAIN THE GROUPED STRUCTURE with parent_question and sub_questions
- Match each sub-question to its answer by combining parent + sub number (e.g., "1i)", "1ii)", "2i)")
- Include the COMPLETE answer (tables, calculations, explanations, etc.)
- Preserve formatting, numbers, and structure of the answer
- If an answer includes tables, preserve the table data
- If an answer is not found, set correct_answer to "Answer not found in model sheet"
"""

    try:
        # Make API call to OpenAI
        print("Calling OpenAI API to match answers...")
        response = client.chat.completions.create(
            model="gpt-4o",  # Using GPT-4 for better accuracy
            messages=[
                {
                    "role": "system",
                    "content": "You are a precise answer matching assistant. You match questions with their correct answers from model answer sheets. You always return valid JSON with a 'question_groups' array containing grouped question objects. Each group has 'parent_question' and 'sub_questions' array with objects containing 'question_number', 'question_text', 'context', and 'correct_answer' fields."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.1,  # Low temperature for consistency
            response_format={"type": "json_object"}  # Ensure JSON response
        )

        # Extract the response
        result = response.choices[0].message.content
        print(f"Raw API response: {result[:200]}...")  # Debug output

        # Parse JSON
        parsed_result = json.loads(result)

        # Extract the question_groups array
        question_groups_with_answers = []
        if isinstance(parsed_result, dict):
            # Look for question_groups key
            if 'question_groups' in parsed_result and isinstance(parsed_result['question_groups'], list):
                question_groups_with_answers = parsed_result['question_groups']
            # Fallback to old format if needed (for backward compatibility)
            elif 'questions' in parsed_result and isinstance(parsed_result['questions'], list):
                print("Warning: Received old flat format from AI, but expected grouped format")
                return parsed_result['questions']  # Return as-is for backward compatibility

        # Validate the grouped structure
        if not isinstance(question_groups_with_answers, list):
            print(f"Warning: Unexpected response format. Got: {type(question_groups_with_answers)}")
            return []

        # Validate each group
        validated_groups = []
        for group in question_groups_with_answers:
            if isinstance(group, dict) and 'parent_question' in group and 'sub_questions' in group:
                # Validate sub_questions
                if isinstance(group['sub_questions'], list):
                    validated_sub_questions = []
                    for sq in group['sub_questions']:
                        required_fields = ['question_number', 'question_text', 'context', 'correct_answer']
                        if isinstance(sq, dict) and all(key in sq for key in required_fields):
                            validated_sub_questions.append(sq)
                        else:
                            print(f"Warning: Sub-question missing fields: {sq}")

                    if validated_sub_questions:
                        group['sub_questions'] = validated_sub_questions
                        validated_groups.append(group)
            else:
                print(f"Warning: Skipping invalid group format: {group}")

        return validated_groups

    except Exception as e:
        print(f"Error calling OpenAI API: {e}")
        import traceback
        traceback.print_exc()
        return None


def main(questions_json_path=None, model_answers_json_path=None, output_file=None):
    """Main function to match questions with answers."""

    # Validate input files
    if not questions_json_path or not model_answers_json_path:
        print("Error: Both questions JSON and model answers JSON are required!")
        print("Usage: python match_answers.py <questions_json> <model_answers_json> [output_json]")
        return

    if not os.path.exists(questions_json_path):
        print(f"Error: Questions file '{questions_json_path}' not found!")
        return

    if not os.path.exists(model_answers_json_path):
        print(f"Error: Model answers file '{model_answers_json_path}' not found!")
        return

    # Load question groups
    print(f"Reading question groups from {questions_json_path}...")
    try:
        with open(questions_json_path, "r", encoding="utf-8") as f:
            question_groups = json.load(f)

        # Validate format
        if isinstance(question_groups, list) and len(question_groups) > 0:
            if 'parent_question' in question_groups[0]:
                # New grouped format
                total_questions = sum(len(g.get('sub_questions', [])) for g in question_groups)
                print(f"✓ Loaded {len(question_groups)} question groups with {total_questions} total questions")
            else:
                # Old flat format
                print("Error: Old flat format detected. Please re-parse questions with updated parse_questions.py")
                return
        else:
            print("Error: Invalid questions file format")
            return
    except Exception as e:
        print(f"Error reading questions file: {e}")
        return

    # Load model answers
    print(f"Reading model answers from {model_answers_json_path}...")
    model_answers_text = extract_text_from_json(model_answers_json_path)
    if not model_answers_text:
        print("Error: Could not extract text from model answers file!")
        return
    print(f"✓ Extracted {len(model_answers_text)} characters from model answers")

    print("\n" + "="*50)

    # Match questions with answers
    question_groups_with_answers = match_answers(question_groups, model_answers_text)

    if question_groups_with_answers is not None and len(question_groups_with_answers) > 0:
        total_matched = sum(len(g.get('sub_questions', [])) for g in question_groups_with_answers)
        print(f"\n✓ Successfully matched {total_matched} questions with answers across {len(question_groups_with_answers)} groups!")
        print("\n" + "="*50)
        print("QUESTION GROUPS WITH ANSWERS:")
        print("="*50)

        # Display question groups with answers
        for group in question_groups_with_answers:
            parent = group.get('parent_question')
            sub_questions = group.get('sub_questions', [])

            print(f"\n【 Question {parent} 】 ({len(sub_questions)} sub-questions)")
            print("-" * 50)

            for sq in sub_questions:
                sub_num = sq.get('question_number')
                full_num = f"{parent}{sub_num}"

                print(f"\n  {full_num}")
                print(f"  Text: {sq.get('question_text')}")

                if sq.get('context'):
                    context_preview = sq.get('context', '')
                    if len(context_preview) > 100:
                        context_preview = context_preview[:100] + "..."
                    print(f"  Context: {context_preview}")

                if sq.get('correct_answer'):
                    answer_preview = sq.get('correct_answer', '')
                    if len(answer_preview) > 150:
                        answer_preview = answer_preview[:150] + "..."
                    print(f"  Answer: {answer_preview}")

        # Save to JSON file
        if output_file is None:
            output_file = "questions_with_answers.json"

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(question_groups_with_answers, f, indent=2, ensure_ascii=False)

        print("\n" + "="*50)
        print(f"✓ Question groups with answers saved to: {output_file}")
        print("="*50)

        return question_groups_with_answers
    else:
        print("✗ Failed to match questions with answers")
        return None


if __name__ == "__main__":
    # Parse command-line arguments
    questions_json_path = sys.argv[1] if len(sys.argv) > 1 else None
    model_answers_json_path = sys.argv[2] if len(sys.argv) > 2 else None
    output_file = sys.argv[3] if len(sys.argv) > 3 else None

    main(questions_json_path, model_answers_json_path, output_file)