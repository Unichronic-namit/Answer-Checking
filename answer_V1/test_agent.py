"""
Quick test script for the intelligent agent extraction system.

Usage:
    python test_agent.py path/to/student.pdf
"""

import sys
import asyncio
from agent.extraction_agent import extract_student_answers_with_agent


async def main():
    if len(sys.argv) < 2:
        print("Usage: python test_agent.py <student_pdf_path>")
        print("\nExample:")
        print("  python test_agent.py uploads/student_answer_sheet.pdf")
        sys.exit(1)

    pdf_path = sys.argv[1]

    # Sample expected questions - modify for your test
    expected_questions = [
        "Q.1 i)",
        "Q.1 ii)",
        "Q.2 a)",
        "Q.2 b)"
    ]

    # Sample markdown - in real use, this comes from Marker API
    # For testing, you can provide a sample or extract from PDF first
    markdown_sample = """
    Name: John Doe

    Q.1 Fill in the blanks:
    i) Paris
    ii) 4

    Q.2 Short answers:
    a) Python is a programming language
    """

    print(f"\n{'='*70}")
    print(f"Testing Intelligent Agent Extraction")
    print(f"{'='*70}")
    print(f"PDF: {pdf_path}")
    print(f"Expected questions: {expected_questions}")
    print(f"{'='*70}\n")

    # Run extraction
    result = await extract_student_answers_with_agent(
        pdf_path=pdf_path,
        markdown=markdown_sample,
        expected_questions=expected_questions
    )

    # Display results
    print(f"\n{'='*70}")
    print(f"RESULTS")
    print(f"{'='*70}")
    print(f"\nStudent Info:")
    print(f"  Name: {result.student_name}")
    print(f"  First: {result.first_name}")
    print(f"  Last: {result.last_name}")

    print(f"\nAnswers:")
    for qnum, answer in result.answers.items():
        print(f"  {qnum}: {answer[:50]}{'...' if len(answer) > 50 else ''}")

    print(f"\nMetadata:")
    print(f"  Method: {result.metadata.extraction_method}")
    print(f"  Quality Score: {result.metadata.markdown_quality_score}/100")
    print(f"  Vision Called: {result.metadata.vision_tool_called}")
    print(f"  Processing Time: {result.metadata.processing_time_ms}ms")

    if result.metadata.issues_detected:
        print(f"\nIssues Detected:")
        for issue in result.metadata.issues_detected:
            print(f"  - {issue}")

    if result.metadata.missing_from_markdown:
        print(f"\nMissing from Markdown:")
        for missing in result.metadata.missing_from_markdown:
            print(f"  - {missing}")

    print(f"\n{'='*70}\n")


if __name__ == "__main__":
    asyncio.run(main())
