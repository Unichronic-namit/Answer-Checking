import os
import json
import sys
import re
from openai import OpenAI
from dotenv import load_dotenv
from bs4 import BeautifulSoup

# Load environment variables
load_dotenv()

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


def extract_text_from_json(json_file_path):
    """
    Extract HTML content from the datalab JSON output format.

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

def extract_questions(markdown_text):
    """
    Takes markdown text and uses OpenAI to parse out questions grouped by parent number.

    Args:
        markdown_text (str): The markdown text extracted from the PDF/DOCX

    Returns:
        list: List of question groups, each with parent_question and sub_questions array
              Format: [
                {
                  "parent_question": "1",
                  "sub_questions": [
                    {"question_number": "i)", "question_text": "...", "context": "..."},
                    ...
                  ]
                },
                ...
              ]
    """

    # Create the prompt for OpenAI
    prompt = f"""You are a precise question parser for exam/quiz documents. Analyze the following markdown text and extract all questions GROUPED BY PARENT QUESTION.

Markdown text to analyze:
{markdown_text}

Return a JSON object with "question_groups" array where each group has:
1. parent_question: The main question number (e.g., "1", "2", "Q.3")
2. sub_questions: Array of sub-questions under this parent

For each sub-question, extract:
- question_number: Just the sub-part (e.g., "i)", "ii)", "a)", "b)" - WITHOUT parent number)
- question_text: The complete question text
- context: Any scenario description, data tables, or information needed to answer it

Return in this EXACT format:
{{
  "question_groups": [
    {{
      "parent_question": "1",
      "sub_questions": [
        {{
          "question_number": "i)",
          "question_text": "First sub-question...",
          "context": "Any context/data for this question"
        }},
        {{
          "question_number": "ii)",
          "question_text": "Second sub-question...",
          "context": "..."
        }}
      ]
    }},
    {{
      "parent_question": "2",
      "sub_questions": [
        {{
          "question_number": "i)",
          "question_text": "...",
          "context": "..."
        }}
      ]
    }}
  ]
}}

CRITICAL RULES:
- Identify parent questions (main question numbers like "1", "2", "Q.3", "प्र.1")
- Group all sub-questions under their parent
- For sub-questions, use ONLY the sub-part: "i)", "ii)", "a)", "b)" etc. (NOT "1i)" or "2a)")
- If a question has no sub-parts (standalone question), still put it in a group with one sub-question
- For Marathi/Hindi: "प्र.1" is parent "1", "प्र २ रा" is parent "2"
- Convert Marathi numerals (१, २, ३) to English (1, 2, 3) for parent_question

Examples of CORRECT grouping:

Document: "1. Fill in blanks: \n  i) First blank... \n  ii) Second blank..."
Output:
{{
  "question_groups": [
    {{
      "parent_question": "1",
      "sub_questions": [
        {{"question_number": "i)", "question_text": "First blank...", "context": "Fill in blanks"}},
        {{"question_number": "ii)", "question_text": "Second blank...", "context": "Fill in blanks"}}
      ]
    }}
  ]
}}

Document: "Q.2 Multiple choice: \n  a) Option A... \n  b) Option B..."
Output:
{{
  "question_groups": [
    {{
      "parent_question": "2",
      "sub_questions": [
        {{"question_number": "a)", "question_text": "Option A...", "context": "Multiple choice"}},
        {{"question_number": "b)", "question_text": "Option B...", "context": "Multiple choice"}}
      ]
    }}
  ]
}}

Important:
- Extract ALL questions you find
- Group them properly by parent question
- Include complete question text and context
- Preserve tables, numbers, and financial data in context
- If no questions found, return: {{"question_groups": []}}
"""

    try:
        # Make API call to OpenAI
        print("Calling OpenAI API to parse questions...")
        response = client.chat.completions.create(
            model="gpt-4o",  # Using GPT-4 for better accuracy
            messages=[
                {
                    "role": "system",
                    "content": "You are a precise question extraction assistant for exam/quiz documents. You always return valid JSON with a 'question_groups' array containing grouped question objects. Each group has 'parent_question' and 'sub_questions' array with objects containing 'question_number', 'question_text', and 'context' fields. You extract all relevant context, data tables, and scenario information needed to answer each question."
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
        question_groups = []
        if isinstance(parsed_result, dict):
            # Look for question_groups key
            if 'question_groups' in parsed_result and isinstance(parsed_result['question_groups'], list):
                question_groups = parsed_result['question_groups']
            # Fallback to old format if needed
            elif 'questions' in parsed_result and isinstance(parsed_result['questions'], list):
                print("Warning: Received old format, converting to grouped format...")
                # Convert old format to new grouped format
                # This is for backward compatibility
                return parsed_result['questions']

        # Validate the structure
        if not isinstance(question_groups, list):
            print(f"Warning: Unexpected response format. Got: {type(question_groups)}")
            return []

        # Validate each group
        validated_groups = []
        for group in question_groups:
            if isinstance(group, dict) and 'parent_question' in group and 'sub_questions' in group:
                # Validate sub_questions
                if isinstance(group['sub_questions'], list):
                    validated_sub_questions = []
                    for sq in group['sub_questions']:
                        if isinstance(sq, dict) and 'question_number' in sq and 'question_text' in sq:
                            validated_sub_questions.append(sq)
                        else:
                            print(f"Warning: Skipping invalid sub-question format: {sq}")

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


def main(json_file_path=None, output_file=None):
    """Main function to process extracted text and parse questions."""

    extracted_text = None

    # If JSON file path is provided as argument, use it
    if json_file_path:
        if not os.path.exists(json_file_path):
            print(f"Error: File '{json_file_path}' not found!")
            return
        print(f"Reading from {json_file_path}...")
        extracted_text = extract_text_from_json(json_file_path)
    else:
        # Check for default files
        text_file = "extracted_text.txt"
        json_file = "extracted_data.json"

        # Try to read from text file first
        if os.path.exists(text_file):
            print(f"Reading from {text_file}...")
            with open(text_file, "r", encoding="utf-8") as f:
                extracted_text = f.read()
        # Otherwise try JSON file
        elif os.path.exists(json_file):
            print(f"Reading from {json_file}...")
            extracted_text = extract_text_from_json(json_file)
        else:
            print(f"Error: No input file found!")
            print("Usage: python parse_questions.py <input_json> [output_json]")
            print(f"Or place your extracted data in '{text_file}' or '{json_file}'")
            return

    if not extracted_text or len(extracted_text.strip()) == 0:
        print("Error: No text content found in extraction output!")
        return

    print(f"Extracted text length: {len(extracted_text)} characters")
    print("\n" + "="*50)

    # Parse questions using OpenAI
    question_groups = extract_questions(extracted_text)

    if question_groups is not None and len(question_groups) > 0:
        # Count total questions
        total_questions = sum(len(group.get('sub_questions', [])) for group in question_groups)

        print(f"\n✓ Successfully extracted {len(question_groups)} question groups with {total_questions} total questions!")
        print("\n" + "="*50)
        print("PARSED QUESTION GROUPS:")
        print("="*50)

        # Display question groups
        for group in question_groups:
            parent = group.get('parent_question')
            sub_questions = group.get('sub_questions', [])

            print(f"\n【 Question {parent} 】 ({len(sub_questions)} sub-questions)")
            print("-" * 50)

            for sq in sub_questions:
                print(f"\n  {parent}{sq.get('question_number')}")
                print(f"  Text: {sq.get('question_text')}")
                if sq.get('context'):
                    context_preview = sq.get('context', '')
                    if len(context_preview) > 100:
                        context_preview = context_preview[:100] + "..."
                    print(f"  Context: {context_preview}")

        # Save to JSON file
        if output_file is None:
            output_file = "questions_output.json"

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(question_groups, f, indent=2, ensure_ascii=False)

        print("\n" + "="*50)
        print(f"✓ Question groups saved to: {output_file}")
        print("="*50)

        return question_groups
    else:
        print("✗ Failed to extract questions or no questions found")
        return None


if __name__ == "__main__":
    # Parse command-line arguments
    json_file_path = sys.argv[1] if len(sys.argv) > 1 else None
    output_file = sys.argv[2] if len(sys.argv) > 2 else None
    main(json_file_path, output_file)