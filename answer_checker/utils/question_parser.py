"""Question Format Parser - Builds expected_keys from question_format string"""

import re
from typing import List, Dict


def parse_question_format(question_format: str) -> Dict[str, any]:
    """
    Parse question_format string into structured expected_keys list

    Args:
        question_format: String like "Q.1 i) ii) iii); Q.2 a) b) c)"

    Returns:
        {
            "expected_keys": ["Q1.i", "Q1.ii", "Q1.iii", "Q2.a", "Q2.b", "Q2.c"],
            "structure": {
                "Q1": ["i", "ii", "iii"],
                "Q2": ["a", "b", "c"]
            }
        }

    Examples:
        >>> parse_question_format("Q.1 i) ii) iii); Q.2 a) b)")
        {
            "expected_keys": ["Q1.i", "Q1.ii", "Q1.iii", "Q2.a", "Q2.b"],
            "structure": {"Q1": ["i", "ii", "iii"], "Q2": ["a", "b"]}
        }

        >>> parse_question_format("Q.1 a) b) c) d); Q.2 i) ii); Q.3")
        {
            "expected_keys": ["Q1.a", "Q1.b", "Q1.c", "Q1.d", "Q2.i", "Q2.ii", "Q3"],
            "structure": {"Q1": ["a", "b", "c", "d"], "Q2": ["i", "ii"], "Q3": []}
        }
    """
    expected_keys = []
    structure = {}

    # Split by semicolon to get each main question
    main_questions = [q.strip() for q in question_format.split(';') if q.strip()]

    for main_q in main_questions:
        # Extract main question number (e.g., "Q.1" or "Q1" or "Question 1")
        main_match = re.search(r'Q\.?\s*(\d+)', main_q, re.IGNORECASE)
        if not main_match:
            continue

        q_num = main_match.group(1)
        normalized_q = f"Q{q_num}"

        # Extract sub-questions (e.g., "i)", "ii)", "a)", "b)", "1)", "2)")
        # Match patterns like: i), ii), iii), a), b), 1), 2), etc.
        sub_pattern = r'([ivxlcdm]+|[a-z]|\d+)\)'
        sub_matches = re.findall(sub_pattern, main_q, re.IGNORECASE)

        if sub_matches:
            # Has sub-questions
            structure[normalized_q] = sub_matches
            for sub in sub_matches:
                expected_keys.append(f"{normalized_q}.{sub}")
        else:
            # No sub-questions - main question only
            structure[normalized_q] = []
            expected_keys.append(normalized_q)

    return {
        "expected_keys": expected_keys,
        "structure": structure
    }


def validate_question_format(question_format: str) -> bool:
    """
    Validate that question_format is parseable

    Args:
        question_format: String to validate

    Returns:
        True if valid, False otherwise

    Raises:
        ValueError: If format is invalid with explanation
    """
    if not question_format or not isinstance(question_format, str):
        raise ValueError("question_format must be a non-empty string")

    parsed = parse_question_format(question_format)

    if not parsed["expected_keys"]:
        raise ValueError(
            f"Could not parse any questions from format: '{question_format}'. "
            "Expected format like: 'Q.1 i) ii) iii); Q.2 a) b) c)'"
        )

    return True


def build_expected_keys_json(question_format: str) -> str:
    """
    Build JSON representation of expected keys for agent prompt

    Args:
        question_format: String like "Q.1 i) ii); Q.2 a) b)"

    Returns:
        JSON string for embedding in prompt

    Example:
        >>> build_expected_keys_json("Q.1 i) ii); Q.2 a)")
        '["Q1.i", "Q1.ii", "Q2.a"]'
    """
    import json
    parsed = parse_question_format(question_format)
    return json.dumps(parsed["expected_keys"])


def get_question_structure(question_format: str) -> Dict[str, List[str]]:
    """
    Get structured representation of questions

    Args:
        question_format: String like "Q.1 i) ii); Q.2 a) b)"

    Returns:
        {
            "Q1": ["i", "ii"],
            "Q2": ["a"]
        }
    """
    parsed = parse_question_format(question_format)
    return parsed["structure"]


# Example usage and testing
if __name__ == "__main__":
    # Test cases
    test_formats = [
        "Q.1 i) ii) iii); Q.2 a) b) c)",
        "Q.1 a) b) c) d); Q.2 i) ii); Q.3",
        "Q1 i) ii) iii) iv) v) vi) vii) viii) ix) x); Q2 i) ii) iii) iv) v) vi) vii) viii)",
        "Question 1 a) b) c); Question 2 i) ii)"
    ]

    for fmt in test_formats:
        print(f"\nFormat: {fmt}")
        result = parse_question_format(fmt)
        print(f"Expected Keys: {result['expected_keys']}")
        print(f"Structure: {result['structure']}")
