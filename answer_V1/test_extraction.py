import json
from parse_questions import extract_questions

# Read the question paper markdown
with open('assignments/9f7cf619-396b-4196-835f-d0fbc0dc647a/question_extracted.md', 'r', encoding='utf-8') as f:
    question_markdown = f.read()

print("Testing question extraction with improved prompt...")
print("="*60)

# Extract questions
questions = extract_questions(question_markdown)

if questions:
    print(f"\n✓ Successfully extracted {len(questions)} questions!\n")
    print("="*60)
    print("EXTRACTED QUESTIONS:")
    print("="*60)

    # Display each question
    for i, q in enumerate(questions, 1):
        print(f"\n[{i}] Question Number: {q.get('question_number')}")
        print(f"    Question Text: {q.get('question_text')[:100]}...")
        print(f"    Context: {q.get('context', 'No context')[:80]}...")

    # Save to file
    output_file = 'assignments/9f7cf619-396b-4196-835f-d0fbc0dc647a/test_extracted_questions.json'
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(questions, f, indent=2, ensure_ascii=False)

    print(f"\n{'='*60}")
    print(f"✓ Full extraction saved to: {output_file}")
    print("="*60)
else:
    print("✗ Failed to extract questions")
