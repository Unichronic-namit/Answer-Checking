"""
Enhanced Pipeline with UI Progress Callbacks
Provides detailed progress tracking for the UI
"""

import re
import json
from typing import Dict, Any, Callable, Optional
from pathlib import Path
import time
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests

from services.marker_api import MarkerAPIClient
from crew import AnswerCheckerCrew


class AnswerSheetPipelineUI:
    """Pipeline with progress callbacks for UI integration"""

    def __init__(
        self,
        marker_api_url: str,
        marker_api_key: str = None,
        openai_api_key: str = None,
        progress_callback: Optional[Callable] = None,
        gpt4_extract_url: str = "http://localhost:5000/gpt4-extract",
        save_outputs: bool = True
    ):
        """
        Initialize the pipeline with UI support

        Args:
            marker_api_url: URL of the Marker API
            marker_api_key: Optional API key for Marker API
            openai_api_key: Optional (kept for backward compatibility, not used)
            progress_callback: Callback function(step_name, message, level)
            gpt4_extract_url: URL of the GPT-4 extract endpoint
            save_outputs: Whether to save output JSON files (default: True)
        """
        self.marker_client = MarkerAPIClient(marker_api_url, marker_api_key)
        self.gpt4_extract_url = gpt4_extract_url
        self.crew = AnswerCheckerCrew()
        self.progress_callback = progress_callback or self._default_callback
        self.save_outputs = save_outputs

        # Create outputs directory
        self.output_dir = Path(__file__).parent / 'outputs'
        if save_outputs:
            self.output_dir.mkdir(exist_ok=True)

    def _default_callback(self, step_name: str, message: str, level: str = "info"):
        """Default callback that just prints"""
        print(f"[{step_name}] {message}")

    def _report(self, step_name: str, message: str, level: str = "info"):
        """Report progress to callback"""
        try:
            self.progress_callback(step_name, message, level)
        except Exception as e:
            print(f"Callback error: {e}")

    def _save_output(self, result: Dict[str, Any], original_filename: str) -> str:
        """
        Save the processing result to a JSON file

        Args:
            result: The processing result dictionary
            original_filename: Original student answer sheet filename

        Returns:
            Path to the saved JSON file
        """
        if not self.save_outputs:
            return None

        try:
            # Generate filename with timestamp
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            base_name = Path(original_filename).stem
            output_filename = f"{base_name}_{timestamp}.json"
            output_path = self.output_dir / output_filename

            # Save to JSON file
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(result, f, indent=2, ensure_ascii=False)

            self._report("Save", f"✓ Saved output to: {output_filename}", "success")
            return str(output_path)

        except Exception as e:
            self._report("Save", f"⚠ Failed to save output: {str(e)}", "warning")
            return None

    def _call_gpt4_extract(self, file_path: str) -> str:
        """
        Call the /gpt4-extract endpoint to extract text from PDF

        Args:
            file_path: Path to the PDF file

        Returns:
            Extracted text content

        Raises:
            Exception: If extraction fails
        """
        try:
            with open(file_path, 'rb') as f:
                files = {'file': f}
                response = requests.post(self.gpt4_extract_url, files=files, timeout=120)

            if response.ok:
                result = response.json()
                return result['extracted_text']
            else:
                error_msg = response.json().get('error', 'Unknown error')
                raise Exception(f"GPT-4 extraction failed: {error_msg}")

        except Exception as e:
            raise Exception(f"Failed to call GPT-4 extract endpoint: {str(e)}")

    def _extract_incomplete_only(self, answers: dict) -> dict:
        """
        Extract only incomplete questions/sub-questions from results

        Args:
            answers: Dictionary of question answers with status tracking

        Returns:
            Dictionary containing only incomplete items
        """
        incomplete = {}

        for q_num, q_data in answers.items():
            # Check if main answer or any sub-question is incomplete
            incomplete_sub = {}

            # Check sub-questions
            for sub_key, sub_data in q_data.get('sub_questions', {}).items():
                if sub_data.get('status') == 'incomplete':
                    incomplete_sub[sub_key] = sub_data

            # Check main answer
            main_incomplete = q_data.get('main_answer', {}).get('status') == 'incomplete'

            # Include question if it has any incomplete items
            if incomplete_sub or main_incomplete or q_data.get('status') == 'incomplete':
                incomplete[q_num] = {
                    'status': q_data.get('status', 'incomplete'),
                    'main_answer': q_data.get('main_answer', {}),
                    'sub_questions': incomplete_sub,
                    'pages': q_data.get('pages', [])
                }

        return incomplete

    def _merge_answers(self, old_answers: dict, new_answers: dict) -> dict:
        """
        Merge new answers into old, replacing incomplete with merged text

        Args:
            old_answers: Existing answers (accumulated from previous passes)
            new_answers: New answers from current pass

        Returns:
            Merged dictionary with completed answers
        """
        merged = old_answers.copy()

        for q_num, q_data in new_answers.items():
            if q_num not in merged:
                # New question - add it directly
                merged[q_num] = q_data
            else:
                # Existing question - merge carefully
                # Update main answer if it was completed
                if 'main_answer' in q_data:
                    old_main = merged[q_num].get('main_answer', {})
                    new_main = q_data['main_answer']

                    if new_main.get('status') == 'completed' and old_main.get('status') == 'incomplete':
                        # Merge old incomplete text + new continuation
                        old_text = old_main.get('text', '')
                        new_text = new_main.get('text', '')
                        new_main['text'] = old_text + ' ' + new_text if old_text else new_text

                        # Merge evidence arrays (Task E)
                        old_evidence = old_main.get('evidence', [])
                        new_evidence = new_main.get('evidence', [])
                        new_main['evidence'] = self._merge_evidence(old_evidence, new_evidence)

                    merged[q_num]['main_answer'] = new_main

                # Merge sub-questions
                for sub_key, sub_data in q_data.get('sub_questions', {}).items():
                    old_sub = merged[q_num].get('sub_questions', {}).get(sub_key, {})

                    if sub_data.get('status') == 'completed' and old_sub.get('status') == 'incomplete':
                        # Merge old incomplete + new continuation
                        old_text = old_sub.get('answer', '')
                        new_text = sub_data.get('answer', '')
                        sub_data['answer'] = old_text + ' ' + new_text if old_text else new_text

                        # Merge page numbers
                        old_pages = old_sub.get('pages', [])
                        new_pages = sub_data.get('pages', [])
                        sub_data['pages'] = sorted(list(set(old_pages + new_pages)))

                        # Merge evidence arrays (Task E)
                        old_evidence = old_sub.get('evidence', [])
                        new_evidence = sub_data.get('evidence', [])
                        sub_data['evidence'] = self._merge_evidence(old_evidence, new_evidence)

                    merged[q_num].setdefault('sub_questions', {})[sub_key] = sub_data

                # Update question status
                merged[q_num]['status'] = q_data.get('status', 'incomplete')

                # Merge pages
                old_pages = merged[q_num].get('pages', [])
                new_pages = q_data.get('pages', [])
                merged[q_num]['pages'] = sorted(list(set(old_pages + new_pages)))

        return merged

    def _merge_evidence(self, old_evidence: list, new_evidence: list) -> list:
        """
        Merge evidence arrays from old and new answers, removing duplicates

        Args:
            old_evidence: Evidence from previous pass
            new_evidence: Evidence from current pass

        Returns:
            Merged and deduplicated evidence list

        Example:
            >>> old = [{"page": 0, "quote": "text A"}]
            >>> new = [{"page": 1, "quote": "text B"}, {"page": 0, "quote": "text A"}]
            >>> merged = _merge_evidence(old, new)
            >>> len(merged)  # Should be 2 (deduplicated)
            2
        """
        merged = []
        seen_quotes = set()

        # Add old evidence first
        for ev in old_evidence:
            quote = ev.get('quote', '').strip().lower()
            if quote and quote not in seen_quotes:
                merged.append(ev)
                seen_quotes.add(quote)

        # Add new evidence (skip duplicates)
        for ev in new_evidence:
            quote = ev.get('quote', '').strip().lower()
            if quote and quote not in seen_quotes:
                merged.append(ev)
                seen_quotes.add(quote)

        return merged

    def process(self, file_path: str, question_format: str,
               expected_keys: list, question_structure: dict) -> Dict[str, Any]:
        """
        Process an answer sheet with ACCURACY MODE (zero-hallucination extraction)

        Uses 5-page chunking with overlap, evidence-based extraction, and server-side verification.

        Args:
            file_path: Path to student answer sheet (image/PDF)
            question_format: Question format string (REQUIRED - e.g., "Q.1 i) ii); Q.2 a) b)")
            expected_keys: List of allowed keys (REQUIRED - e.g., ["Q1.i", "Q1.ii", "Q2.a"])
            question_structure: Structured question format (REQUIRED - e.g., {"Q1": ["i", "ii"], "Q2": ["a"]})

        Returns:
            Dictionary with mapped answers including status, evidence, and page numbers
        """
        try:
            # Step 1: Validate Input
            self._report("Step 1", "Validating input file...", "processing")

            if not Path(file_path).exists():
                raise FileNotFoundError(f"File not found: {file_path}")

            file_size = Path(file_path).stat().st_size / 1024  # KB
            self._report("Step 1", f"File size: {file_size:.2f} KB", "info")
            self._report("Step 1", f"🎯 ACCURACY MODE: ON", "info")
            self._report("Step 1", f"Question format: {question_format}", "info")
            self._report("Step 1", f"Expected keys: {len(expected_keys)} keys", "info")
            self._report("Step 1", "✓ Input validation complete", "success")

            time.sleep(0.3)

            # Step 2: Extract Full PDF with Marker API (get JSON)
            self._report("Step 2", "Extracting full PDF with Marker API...", "processing")
            start_time = time.time()

            marker_json = self.marker_client.convert_to_markdown(file_path, return_json=True)
            total_pages = len(marker_json.get('children', []))

            elapsed = time.time() - start_time
            self._report("Step 2", f"✓ Extraction complete! Total pages: {total_pages} in {elapsed:.2f}s", "success")

            time.sleep(0.3)

            # Step 3: Create 5-page chunks
            self._report("Step 3", "Creating 5-page chunks...", "processing")

            chunks = self._create_chunks(marker_json, chunk_size=5)
            self._report("Step 3", f"✓ Created {len(chunks)} chunks from {total_pages} pages", "success")

            for chunk in chunks:
                self._report("Step 3", f"  • Chunk {chunk['chunk_num']}: Pages {chunk['pages']} ({len(chunk['text'])} chars)", "info")

            time.sleep(0.3)

            # Step 4: Process chunks with status tracking and per-pass saving
            self._report("Step 4", "Processing chunks with AI agent...", "processing")

            accumulated_answers = {}  # All answers accumulated across passes
            incomplete_for_next = {}  # Incomplete items to pass to next chunk
            prev_last_page = None  # Track last page of previous chunk for overlap

            for i, chunk in enumerate(chunks):
                pass_num = i + 1

                # OVERLAP PAGE INJECTION (Task C from requirements)
                # If pass_num > 1, include last page from previous chunk
                chunk_with_overlap = chunk.copy()
                if pass_num > 1 and prev_last_page is not None:
                    # Prepend previous last page text to current chunk
                    # Get page number with fallback (same logic as _create_chunks)
                    overlap_page_num = prev_last_page.get('page', chunk['pages'][0] - 1 if chunk['pages'] else 0)
                    overlap_page_text = self._extract_text_from_pages([prev_last_page])

                    chunk_with_overlap['text'] = overlap_page_text + '\n\n' + chunk['text']
                    chunk_with_overlap['pages'] = [overlap_page_num] + chunk['pages']
                    chunk_with_overlap['raw_pages'] = [prev_last_page] + chunk['raw_pages']

                    self._report("Step 4", f"  📄 Including overlap page {overlap_page_num} for boundary merge stability", "info")

                # Process this chunk with ACCURACY MODE
                chunk_result = self._process_chunk_accuracy(
                    chunk_with_overlap, question_format, expected_keys,
                    incomplete_for_next, pass_num, len(chunks)
                )

                # Store last page for next chunk's overlap
                if chunk.get('raw_pages') and len(chunk['raw_pages']) > 0:
                    prev_last_page = chunk['raw_pages'][-1]

                # Merge new results with accumulated answers
                accumulated_answers = self._merge_answers(accumulated_answers, chunk_result)

                # Report what was found in this chunk
                for q_num, q_data in chunk_result.items():
                    status = q_data.get('status', 'unknown')

                    if status == 'completed':
                        self._report("Step 4", f"    ✅ {q_num} completed (pages {q_data.get('pages', [])})", "success")
                    elif status == 'incomplete':
                        self._report("Step 4", f"    ⚠️  {q_num} incomplete - waiting for continuation...", "warning")

                # Save JSON after this pass
                if self.save_outputs:
                    pass_filename = f"{Path(file_path).stem}_pass_{pass_num}.json"
                    pass_path = self.output_dir / pass_filename

                    pass_data = {
                        'pass_number': pass_num,
                        'pages_processed': chunk['pages'],
                        'total_questions': len(accumulated_answers),
                        'answers': accumulated_answers,
                        'timestamp': datetime.now().isoformat()
                    }

                    with open(pass_path, 'w', encoding='utf-8') as f:
                        json.dump(pass_data, f, indent=2, ensure_ascii=False)

                    self._report("Step 4", f"    💾 Saved pass_{pass_num}.json", "info")

                # Extract only incomplete items for next pass
                incomplete_for_next = self._extract_incomplete_only(accumulated_answers)

                if incomplete_for_next:
                    self._report("Step 4", f"    📝 {len(incomplete_for_next)} questions incomplete → passing to next chunk", "info")

            # Final summary
            complete_count = sum(1 for q in accumulated_answers.values() if q.get('status') == 'completed')
            incomplete_count = len(incomplete_for_next)

            self._report("Step 4", f"✓ All {len(chunks)} passes processed!", "success")
            self._report("Step 4", f"  Complete: {complete_count} questions", "success")

            if incomplete_count > 0:
                self._report("Step 4", f"  ⚠️  Incomplete: {incomplete_count} questions", "warning")

            time.sleep(0.3)

            # Step 5: Build final result
            self._report("Step 5", "Building final result...", "processing")

            # Separate completed and incomplete questions
            completed_questions = [q for q, data in accumulated_answers.items() if data.get('status') == 'completed']
            incomplete_questions = list(incomplete_for_next.keys())

            result = {
                'status': 'success',
                'total_questions': len(accumulated_answers),
                'completed_questions': completed_questions,
                'incomplete_questions': incomplete_questions,
                'mapped_answers': accumulated_answers,
                'metadata': {
                    'original_file': Path(file_path).name,
                    'question_format': question_format or 'AUTO-DETECT',
                    'total_pages': total_pages,
                    'total_passes': len(chunks),
                    'processed_at': datetime.now().isoformat()
                }
            }

            self._report("Step 5", f"✓ Final result ready: {len(completed_questions)} complete, {len(incomplete_questions)} incomplete", "success")

            # Save output to JSON file
            saved_path = self._save_output(result, Path(file_path).name)
            if saved_path:
                result['saved_to'] = saved_path

            return result

        except Exception as e:
            self._report("Error", f"Pipeline failed: {str(e)}", "error")
            return {
                "status": "error",
                "error": str(e),
                "mapped_answers": None
            }


    def _extract_text_from_pages(self, pages: list) -> str:
        """
        Extract plain text from Marker API page data

        Args:
            pages: List of page objects from Marker JSON

        Returns:
            Plain text extracted from pages
        """
        text_parts = []

        for page in pages:
            html_content = page.get('html', '')

            # Strip HTML tags to get plain text
            text = re.sub(r'<[^<]+?>', ' ', html_content)
            text = re.sub(r'\s+', ' ', text).strip()

            if text:
                text_parts.append(text)

        return '\n\n'.join(text_parts)

    def _create_chunks(self, marker_json: dict, chunk_size: int = 5) -> list:
        """
        Split Marker API JSON into chunks of pages

        Args:
            marker_json: Full JSON response from Marker API
            chunk_size: Number of pages per chunk

        Returns:
            List of chunk dictionaries
        """
        pages = marker_json.get('children', [])
        total_pages = len(pages)
        chunks = []

        for i in range(0, total_pages, chunk_size):
            end = min(i + chunk_size, total_pages)
            chunk_pages = pages[i:end]

            # Extract page numbers
            page_numbers = [p.get('page', i + idx) for idx, p in enumerate(chunk_pages)]

            # Extract text from these pages
            chunk_text = self._extract_text_from_pages(chunk_pages)

            chunks.append({
                'chunk_num': (i // chunk_size) + 1,
                'pages': page_numbers,
                'text': chunk_text,
                'raw_pages': chunk_pages
            })

        return chunks


    def _process_chunk_accuracy(
        self,
        chunk: dict,
        question_format: str,
        expected_keys: list,
        incomplete_answers: dict,
        current: int,
        total: int
    ) -> dict:
        """
        Process a single chunk with AI agent in ACCURACY MODE

        Args:
            chunk: Chunk data (with possible overlap page)
            question_format: Expected question format (REQUIRED)
            expected_keys: List of allowed keys (REQUIRED)
            incomplete_answers: Incomplete answers from previous chunks
            current: Current chunk number
            total: Total number of chunks

        Returns:
            Parsed answers from this chunk (with evidence)
        """
        self._report("Step 4", f"  🎯 ACCURACY MODE: Processing chunk {current}/{total} (pages {chunk['pages']})...", "processing")
        self._report("Step 4", f"    🔑 Allowed keys: {len(expected_keys)} keys", "info")

        if incomplete_answers:
            self._report("Step 4", f"    📝 Incomplete from previous: {len(incomplete_answers)} items", "info")

        # Call the accuracy mode crew method
        crew_result = self.crew.run_chunked_accuracy(
            chunk_text=chunk['text'],
            question_format=question_format,
            expected_keys=expected_keys,
            current_pages=chunk['pages'],
            incomplete_answers=incomplete_answers
        )

        # Parse the response
        raw_output = crew_result.raw if hasattr(crew_result, 'raw') else str(crew_result)

        # Clean markdown code blocks
        cleaned = raw_output.strip()
        cleaned = re.sub(r'```json\s*', '', cleaned)
        cleaned = re.sub(r'```\s*', '', cleaned)

        # Parse JSON
        try:
            result = json.loads(cleaned)
        except json.JSONDecodeError:
            # Extract JSON from text
            json_match = re.search(r'\{.*\}', cleaned, re.DOTALL)
            if json_match:
                result = json.loads(json_match.group())
            else:
                raise ValueError(f"Could not parse JSON from chunk {current} agent response in accuracy mode")

        # VERIFY EVIDENCE (Task D - server-side verification)
        from utils.verifier import verify_evidence
        verified_result = verify_evidence(chunk, result)

        return verified_result
