"""Main Pipeline for Answer Sheet Processing"""

import json
import re
from typing import Dict, Any
from pathlib import Path

from answer_checker.services.marker_api import MarkerAPIClient
from answer_checker.crew import AnswerCheckerCrew


class AnswerSheetPipeline:
    """Simple pipeline for processing student answer sheets"""

    def __init__(self, marker_api_url: str, marker_api_key: str = None):
        """
        Initialize the pipeline

        Args:
            marker_api_url: URL of the Marker API
            marker_api_key: Optional API key for Marker API
        """
        self.marker_client = MarkerAPIClient(marker_api_url, marker_api_key)
        self.crew = AnswerCheckerCrew()

    def process(self, file_path: str, question_format: str) -> Dict[str, Any]:
        """
        Process an answer sheet through the complete pipeline

        Args:
            file_path: Path to student answer sheet (image/PDF)
            question_format: Question format string
                           Example: "Q.1 a), b), c); Q.2 i), ii), iii)"

        Returns:
            Dictionary with mapped answers

        Example:
            >>> pipeline = AnswerSheetPipeline("https://api.marker.com")
            >>> result = pipeline.process("answer.jpg", "Q.1 a), b); Q.2 i), ii)")
            >>> print(result['mapped_answers'])
        """
        print("\n" + "="*60)
        print("ANSWER SHEET PROCESSING PIPELINE")
        print("="*60)

        try:
            # Step 1: Convert to markdown
            print("\n[1/3] Converting image to markdown...")
            markdown_content = self.marker_client.convert_to_markdown(file_path)

            # Step 2: Map answers with AI
            print("\n[2/3] Mapping answers with AI agent...")
            crew_result = self.crew.run(markdown_content, question_format)

            # Step 3: Format output
            print("\n[3/3] Formatting output...")
            formatted_result = self._format_output(crew_result)

            print("\n" + "="*60)
            print("✓ PIPELINE COMPLETED SUCCESSFULLY")
            print("="*60 + "\n")

            return formatted_result

        except Exception as e:
            print(f"\n✗ Pipeline failed: {str(e)}\n")
            return {
                "status": "error",
                "error": str(e),
                "mapped_answers": None
            }

    def _format_output(self, crew_result) -> Dict[str, Any]:
        """
        Format the crew result into clean JSON

        Args:
            crew_result: Result from CrewAI

        Returns:
            Formatted dictionary
        """
        try:
            # Get raw output
            if hasattr(crew_result, 'raw'):
                raw_output = crew_result.raw
            else:
                raw_output = str(crew_result)

            print(f"  → Raw output length: {len(raw_output)} characters")

            # Clean potential markdown code blocks
            cleaned = raw_output.strip()
            cleaned = re.sub(r'```json\s*', '', cleaned)
            cleaned = re.sub(r'```\s*', '', cleaned)

            # Parse JSON
            try:
                mapped_data = json.loads(cleaned)
            except json.JSONDecodeError:
                # If JSON parsing fails, try to extract JSON from text
                json_match = re.search(r'\{.*\}', cleaned, re.DOTALL)
                if json_match:
                    mapped_data = json.loads(json_match.group())
                else:
                    raise ValueError("Could not extract valid JSON from output")

            print(f"  ✓ Successfully parsed {len(mapped_data)} questions")

            return {
                "status": "success",
                "mapped_answers": mapped_data
            }

        except Exception as e:
            print(f"  ✗ Formatting error: {str(e)}")
            return {
                "status": "partial_success",
                "error": f"Failed to parse output: {str(e)}",
                "raw_output": raw_output if 'raw_output' in locals() else str(crew_result),
                "mapped_answers": None
            }


def main():
    """Example usage of the pipeline"""

    # Configuration
    MARKER_API_URL = "https://your-marker-api.com/api"  # Replace with actual URL
    MARKER_API_KEY = None  # Replace with your API key if needed

    # Initialize pipeline
    pipeline = AnswerSheetPipeline(
        marker_api_url=MARKER_API_URL,
        marker_api_key=MARKER_API_KEY
    )

    # Process answer sheet
    result = pipeline.process(
        file_path="sample_answer_sheet.jpg",  # Path to your file
        question_format="Q.1 a), b), c); Q.2 i), ii), iii)"  # Your question format
    )

    # Display results
    print("\n" + "="*60)
    print("RESULTS")
    print("="*60)
    print(json.dumps(result, indent=2))

    # Save to file
    output_path = Path("output_mapped_answers.json")
    with open(output_path, 'w') as f:
        json.dump(result, f, indent=2)

    print(f"\n✓ Results saved to: {output_path}")


if __name__ == "__main__":
    main()
