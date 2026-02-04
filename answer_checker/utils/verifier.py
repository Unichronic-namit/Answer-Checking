"""Evidence Verifier - Validates that agent evidence quotes exist in source text"""

import re
from typing import Dict, Any


def verify_evidence(chunk: dict, agent_result: dict) -> dict:
    """
    Verify that all evidence quotes from agent exist in chunk text

    This is the ZERO HALLUCINATION enforcement mechanism.
    If evidence cannot be verified, mark item as "unverified".

    Args:
        chunk: Chunk data with 'text', 'pages', 'raw_pages'
        agent_result: Agent output with answers and evidence arrays

    Returns:
        Verified result with unverified items marked

    Example:
        >>> chunk = {"text": "Q1.i) The answer is 42.", "pages": [0]}
        >>> result = {
        ...     "Q1": {
        ...         "sub_questions": {
        ...             "i": {
        ...                 "answer": "The answer is 42",
        ...                 "evidence": [{"page": 0, "quote": "answer is 42"}]
        ...             }
        ...         }
        ...     }
        ... }
        >>> verified = verify_evidence(chunk, result)
        >>> verified["Q1"]["sub_questions"]["i"]["status"]  # Should be "completed"
    """
    verified_result = {}

    # Build page text map for faster lookup
    page_text_map = _build_page_text_map(chunk)
    full_chunk_text = chunk.get('text', '')

    for q_num, q_data in agent_result.items():
        verified_q = q_data.copy()

        # Verify main_answer if present
        if 'main_answer' in q_data and isinstance(q_data['main_answer'], dict):
            verified_q['main_answer'] = _verify_answer_item(
                q_data['main_answer'],
                page_text_map,
                full_chunk_text,
                f"{q_num}.main"
            )

        # Verify sub-questions
        if 'sub_questions' in q_data:
            verified_sub = {}
            for sub_key, sub_data in q_data['sub_questions'].items():
                verified_sub[sub_key] = _verify_answer_item(
                    sub_data,
                    page_text_map,
                    full_chunk_text,
                    f"{q_num}.{sub_key}"
                )
            verified_q['sub_questions'] = verified_sub

        verified_result[q_num] = verified_q

    return verified_result


def _build_page_text_map(chunk: dict) -> Dict[int, str]:
    """
    Build map of page_number -> page_text from chunk

    Args:
        chunk: Chunk data with 'raw_pages' or 'pages' and 'text'

    Returns:
        {page_num: text, ...}
    """
    page_text_map = {}

    # Try to extract from raw_pages if available
    if 'raw_pages' in chunk:
        for page_data in chunk['raw_pages']:
            page_num = page_data.get('page', -1)
            html_content = page_data.get('html', '')

            # Strip HTML tags to get plain text
            text = re.sub(r'<[^<]+?>', ' ', html_content)
            text = re.sub(r'\s+', ' ', text).strip()

            if page_num >= 0:
                page_text_map[page_num] = text

    return page_text_map


def _verify_answer_item(item: dict, page_text_map: Dict[int, str],
                       full_chunk_text: str, item_label: str) -> dict:
    """
    Verify a single answer item's evidence

    Args:
        item: Answer item with 'evidence' array
        page_text_map: Map of page_num -> text
        full_chunk_text: Full text of entire chunk
        item_label: Label for logging (e.g., "Q1.i")

    Returns:
        Verified item (possibly with status changed to "unverified")
    """
    verified_item = item.copy()

    # Skip if already marked as incomplete/unreadable
    status = item.get('status', '')
    if status in ['incomplete', 'unreadable']:
        return verified_item

    # Check if evidence exists
    evidence = item.get('evidence', [])

    if not evidence:
        # No evidence provided - mark as unverified
        print(f"  ⚠️  {item_label}: No evidence provided - marking as unverified")
        verified_item['status'] = 'unverified'
        verified_item['verification_error'] = 'No evidence provided'
        return verified_item

    # Verify each evidence quote
    verified_evidence = []
    all_verified = True

    for idx, ev in enumerate(evidence):
        quote = ev.get('quote', '').strip()
        page = ev.get('page', -1)

        if not quote:
            print(f"  ⚠️  {item_label}: Evidence {idx+1} has empty quote")
            all_verified = False
            continue

        # Check if quote exists in page text or full chunk text
        quote_found = False

        # Try page-specific text first
        if page in page_text_map:
            if _quote_exists_in_text(quote, page_text_map[page]):
                quote_found = True
                verified_evidence.append({**ev, 'verified': True})

        # Fallback to full chunk text
        if not quote_found and _quote_exists_in_text(quote, full_chunk_text):
            quote_found = True
            verified_evidence.append({**ev, 'verified': True})

        if not quote_found:
            print(f"  ❌ {item_label}: Evidence quote not found: '{quote[:50]}...'")
            verified_evidence.append({**ev, 'verified': False})
            all_verified = False

    # Update status if any evidence failed verification
    if not all_verified:
        verified_item['status'] = 'unverified'
        verified_item['verification_error'] = 'One or more evidence quotes not found in source'
        print(f"  🚫 {item_label}: Marked as UNVERIFIED (evidence not found)")
    else:
        print(f"  ✅ {item_label}: Evidence verified ({len(verified_evidence)} quotes)")

    verified_item['evidence'] = verified_evidence
    return verified_item


def _quote_exists_in_text(quote: str, text: str) -> bool:
    """
    Check if quote exists in text (fuzzy matching for OCR variations)

    Args:
        quote: Evidence quote to find
        text: Text to search in

    Returns:
        True if quote found (allowing minor variations)
    """
    # Normalize both for comparison
    quote_normalized = _normalize_text(quote)
    text_normalized = _normalize_text(text)

    # Exact match
    if quote_normalized in text_normalized:
        return True

    # Fuzzy match - allow for minor OCR variations
    # Break quote into words and check if most words appear in order
    quote_words = quote_normalized.split()
    if len(quote_words) <= 2:
        # For short quotes, require exact match
        return quote_normalized in text_normalized

    # For longer quotes, allow some flexibility
    # Check if at least 80% of words appear in the text in similar order
    words_found = 0
    last_pos = -1

    for word in quote_words:
        if len(word) <= 2:  # Skip very short words (and, or, etc.)
            continue

        pos = text_normalized.find(word, last_pos + 1)
        if pos > last_pos:
            words_found += 1
            last_pos = pos

    significant_words = sum(1 for w in quote_words if len(w) > 2)
    if significant_words == 0:
        return False

    match_ratio = words_found / significant_words
    return match_ratio >= 0.8  # 80% threshold


def _normalize_text(text: str) -> str:
    """
    Normalize text for comparison

    Args:
        text: Text to normalize

    Returns:
        Normalized text
    """
    # Convert to lowercase
    normalized = text.lower()

    # Remove extra whitespace
    normalized = re.sub(r'\s+', ' ', normalized)

    # Remove common punctuation variations
    normalized = normalized.replace('&amp;', '&')
    normalized = normalized.replace('  ', ' ')

    return normalized.strip()


# Example usage and testing
if __name__ == "__main__":
    # Test case 1: Valid evidence
    chunk1 = {
        "text": "Q.1 i) The variation in altitude results in wide range of climates.",
        "pages": [0],
        "raw_pages": [
            {
                "page": 0,
                "html": "<p>Q.1 i) The variation in altitude results in wide range of climates.</p>"
            }
        ]
    }

    result1 = {
        "Q1": {
            "sub_questions": {
                "i": {
                    "answer": "The variation in altitude results in wide range of climates.",
                    "status": "completed",
                    "evidence": [
                        {"page": 0, "quote": "variation in altitude results in wide range of climates"}
                    ]
                }
            }
        }
    }

    print("Test 1: Valid evidence")
    verified1 = verify_evidence(chunk1, result1)
    print(f"Status: {verified1['Q1']['sub_questions']['i']['status']}\n")

    # Test case 2: Missing evidence (hallucination)
    result2 = {
        "Q1": {
            "sub_questions": {
                "i": {
                    "answer": "This is hallucinated text not in source",
                    "status": "completed",
                    "evidence": [
                        {"page": 0, "quote": "hallucinated text not in source"}
                    ]
                }
            }
        }
    }

    print("Test 2: Hallucinated evidence")
    verified2 = verify_evidence(chunk1, result2)
    print(f"Status: {verified2['Q1']['sub_questions']['i']['status']}")
    print(f"Error: {verified2['Q1']['sub_questions']['i'].get('verification_error')}\n")
