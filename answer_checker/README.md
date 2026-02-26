# Answer Checker

AI-powered system for grading student answer sheets. Uses CrewAI agents, Marker API for OCR, and a React + Flask stack.

## Quick Start

### 1. Environment Setup

Create a `.env` file in the project root (parent of `answer_checker`):

```env
OPENAI_API_KEY=your-openai-api-key
MARKER_API_KEY=your-marker-api-key
MARKER_API_URL=https://www.datalab.to/api/v1/marker
OPENAI_MODEL_NAME=gpt-4
```

### 2. Install & Run

```bash
# Backend
cd answer_checker
pip install -r requirements.txt
python app.py

# Frontend (separate terminal)
cd answer_checker/frontend
npm install
npm run dev
```

### 3. Use the App

1. Open http://localhost:5173
2. Create an exam: upload question paper + model answer PDF
3. Add students: upload student answer PDFs
4. View grading: PDF on left, evaluation on right

---

## Features

- **Create Answer Key** – Section-by-section extraction from question + model answer (avoids output token limits)
- **Process Student Answers** – Zero-hallucination extraction with evidence verification
- **Grade Answers** – AI grading with marks, strengths, weaknesses, and improvements
- **Notion-style UI** – Exam list, student list, PDF viewer, search/sort

---

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/process` | POST | Process student answer sheet (extract answers) |
| `/create-answer-key` | POST | Create answer key from question + model papers |
| `/grade-student-answer` | POST | Grade student answers against answer key |
| `/health` | GET | Health check |
| `/docs` | GET | Swagger API documentation |

---

## Create Answer Key (Section-by-Section)

The system creates answer keys by processing sections separately to avoid LLM output token limits:

1. **Structure detection** – Detects question format and sections (Q1, Q2, Q3, …)
2. **Section extraction** – Extracts each section separately
3. **Merge** – Combines all sections into one answer key

Optional: set `OPENAI_LLM_MAX_TOKENS=4096` in `.env` if individual sections are still truncated.

---

## Process Endpoint (Student Answer Extraction)

The `/process` endpoint is the core of the Answer Checker system. It processes student answer sheets using a sophisticated AI-powered pipeline with **zero-hallucination accuracy mode**. The system uses multiple AI agents working together to extract, validate, and organize answers from PDF documents.

## Endpoint Details

**URL:** `POST /process`

**Purpose:** Process student answer sheets with evidence-based extraction and validation

**Mode:** **ACCURACY MODE** (Always Enabled) - Zero-hallucination extraction with evidence verification

---

## Request Format

### Required Parameters

1. **`file`** (multipart/form-data)
   - Type: File upload (PDF or image)
   - Description: Student answer sheet to process
   - Max size: 100MB

2. **`question_format`** (form-data string)
   - Type: String
   - Required: Yes
   - Description: Question numbering format that defines the expected structure
   - Example: `"Q.1 i) ii) iii) iv) v) vi) vii) viii) ix) x); Q.2 a) b) c) d)"`
   - Format: Main questions separated by semicolons (`;`), sub-questions separated by spaces

### Example Request

```bash
curl -X POST http://localhost:5000/process \
  -F "file=@student_answer.pdf" \
  -F "question_format=Q.1 i) ii) iii); Q.2 a) b) c)"
```

---

## Complete Processing Pipeline

The `/process` endpoint follows a 5-step pipeline with multiple AI agents:

### Step 1: Input Validation

**What happens:**
- Validates that the file exists and is readable
- Parses and validates the `question_format` string
- Extracts expected question keys from the format
- Builds the question structure mapping

**Agent:** None (pre-processing)

**Output:**
- File metadata (size, name)
- Parsed question format
- Expected keys list (e.g., `["Q1.i", "Q1.ii", "Q1.iii", "Q2.a", "Q2.b"]`)
- Question structure (e.g., `{"Q1": ["i", "ii", "iii"], "Q2": ["a", "b"]}`)

**Code Reference:**
```92:192:answer_checker/app.py
@app.route('/process', methods=['POST'])
def process_answer():
    """
    Process Student Answer Sheet (ACCURACY MODE - Zero Hallucination)

    Uses evidence-based extraction with overlap page processing and server-side verification.
    ---
    tags:
      - Answer Processing
    consumes:
      - multipart/form-data
    parameters:
      - name: file
        in: formData
        type: file
        required: true
        description: Student answer sheet (PDF/image)
      - name: question_format
        in: formData
        type: string
        required: true
        description: Question format (REQUIRED). System uses accuracy mode with zero-hallucination extraction and evidence validation.
        example: "Q.1 i) ii) iii) iv) v) vi) vii) viii) ix) x)"
    responses:
      200:
        description: Successfully processed answer sheet with accuracy mode (evidence-based zero-hallucination extraction)
        schema:
          type: object
          properties:
            success:
              type: boolean
              example: true
            result:
              type: object
              properties:
                status:
                  type: string
                  example: success
                mapped_answers:
                  type: object
                  description: Mapped answers with source tracking
                  example:
                    Q1:
                      main_answer: ""
                      sub_questions:
                        i:
                          answer: "The process of photosynthesis"
                          source: "gpt4"
                        ii:
                          answer: "Carbon dioxide and water"
                          source: "marker"
                raw_extractions:
                  type: object
                  properties:
                    marker:
                      type: string
                      description: Raw text from Marker API (OCR)
                    gpt4:
                      type: string
                      description: Raw text from GPT-4 extraction
                    marker_length:
                      type: integer
                      description: Character count of Marker extraction
                    gpt4_length:
                      type: integer
                      description: Character count of GPT-4 extraction
      400:
        description: Bad request (missing file or question format)
      500:
        description: Processing error
    """
    try:
        file = request.files.get('file')
        question_format = request.form.get('question_format', '').strip()

        # Validate required parameters
        if not file:
            return jsonify({'success': False, 'error': 'No file provided'}), 400

        if not question_format:
            return jsonify({
                'success': False,
                'error': 'question_format is required',
                'hint': 'Provide question_format like: "Q.1 i) ii) iii); Q.2 a) b) c)"'
            }), 400

        # Validate and parse question_format (ALWAYS REQUIRED)
        from utils.question_parser import validate_question_format, parse_question_format
        try:
            validate_question_format(question_format)
            parsed = parse_question_format(question_format)
            expected_keys = parsed['expected_keys']
            question_structure = parsed['structure']
            print(f"\n🎯 ACCURACY MODE: ON (always enabled)")
            print(f"Expected Keys: {expected_keys}")
        except ValueError as e:
            return jsonify({
                'success': False,
                'error': f'Invalid question_format: {str(e)}'
            }), 400
```

---

### Step 2: PDF Extraction with Marker API

**What happens:**
- Sends the PDF to the Marker API for OCR-based text extraction
- Receives structured JSON response with page-by-page content
- Extracts total page count and page metadata

**Agent:** None (external API call)

**Technology:** Marker API (OCR-based PDF extraction)

**Output:**
- Full PDF content as structured JSON
- Page-by-page text extraction
- Total page count
- HTML-formatted content for each page

**Code Reference:**
```297:307:answer_checker/pipeline_ui.py
            # Step 2: Extract Full PDF with Marker API (get JSON)
            self._report("Step 2", "Extracting full PDF with Marker API...", "processing")
            start_time = time.time()

            marker_json = self.marker_client.convert_to_markdown(file_path, return_json=True)
            total_pages = len(marker_json.get('children', []))

            elapsed = time.time() - start_time
            self._report("Step 2", f"✓ Extraction complete! Total pages: {total_pages} in {elapsed:.2f}s", "success")
```

---

### Step 3: Chunking Strategy

**What happens:**
- Splits the PDF into 5-page chunks for processing
- Creates overlapping chunks to handle answers that span page boundaries
- Each chunk includes page numbers and extracted text

**Agent:** None (data processing)

**Strategy:**
- **Chunk Size:** 5 pages per chunk
- **Overlap:** Last page of previous chunk is included in next chunk
- **Purpose:** Ensures answers that span page boundaries are captured correctly

**Output:**
- List of chunk dictionaries, each containing:
  - Chunk number
  - Page numbers in chunk
  - Extracted text from those pages
  - Raw page data

**Code Reference:**
```309:318:answer_checker/pipeline_ui.py
            # Step 3: Create 5-page chunks
            self._report("Step 3", "Creating 5-page chunks...", "processing")

            chunks = self._create_chunks(marker_json, chunk_size=5)
            self._report("Step 3", f"✓ Created {len(chunks)} chunks from {total_pages} pages", "success")

            for chunk in chunks:
                self._report("Step 3", f"  • Chunk {chunk['chunk_num']}: Pages {chunk['pages']} ({len(chunk['text'])} chars)", "info")
```

---

### Step 4: AI Agent Processing (The Core Step)

This is where the AI agents work their magic. Each chunk is processed by the **Answer Mapper Agent** in **ACCURACY MODE**.

#### 4.1: Answer Mapper Agent

**Agent Role:** Expert Answer Sheet Analyzer

**Agent Configuration:**
```1:13:answer_checker/config/agents.yaml
answer_mapper:
  role: >
    Expert Answer Sheet Analyzer
  goal: >
    Accurately map and organize student answers from markdown content
    according to the specified question numbering format
  backstory: >
    You are a meticulous academic assistant with years of experience in
    organizing student assessments. You excel at identifying question
    numbers and their sub-parts from markdown text. You understand various
    numbering formats like Q.1 a), b), c) or Q.2 i), ii), iii) and can
    accurately extract and map content to the correct question structure.
```

**What the Agent Does:**

1. **Receives Input:**
   - Current chunk text (5 pages of extracted content)
   - Question format string
   - Expected keys list (only allowed question keys)
   - Incomplete answers from previous chunks (for continuation)
   - Current page numbers

2. **Extraction Process:**
   - Scans the chunk text for question numbers matching the expected format
   - Extracts answers ONLY for keys in the allowed list
   - **NEVER creates new questions** - only extracts what's in the allowed list
   - **NEVER hallucinates** - if text is unclear, marks as "unreadable"

3. **Evidence Collection:**
   - For each extracted answer, provides **evidence quotes**
   - Evidence quotes are exact snippets from the chunk text
   - Includes page numbers where evidence was found
   - Multiple evidence entries if answer spans multiple sections

4. **Status Tracking:**
   - Marks each answer as:
     - `"completed"` - Full answer extracted
     - `"incomplete"` - Answer cuts off mid-sentence (needs continuation)
     - `"unreadable"` - Text is garbled or unclear

5. **Output Format:**
   ```json
   {
     "Q1": {
       "sub_questions": {
         "i": {
           "answer": "Exact text copied from chunk",
           "status": "completed",
           "pages": [0, 1],
           "evidence": [
             {"page": 0, "quote": "Exact snippet from chunk_text"},
             {"page": 1, "quote": "Another snippet if answer spans pages"}
           ]
         }
       }
     }
   }
   ```

**Agent Task Configuration:**
```1:78:answer_checker/config/tasks.yaml
map_answers_chunked_accuracy:
  description: >
    ACCURACY MODE - ZERO HALLUCINATION EXTRACTION

    SYSTEM / ROLE:
    You are an Answer Mapper operating in ACCURACY MODE.
    You must NEVER invent text. If not found, mark as unreadable/incomplete.

    INPUTS:
    - Pages: {current_pages}
    - Expected Question Format: {question_format}
    - Allowed keys (ONLY these keys are valid): {expected_keys_json}

    CURRENT CHUNK TEXT (Marker extraction):
    {chunk_text}

    {incomplete_context}

    TASK (ACCURACY MODE):
    1. Extract answers ONLY for the allowed keys list above.
    2. DO NOT create new questions. DO NOT renumber. DO NOT infer "this is probably Q5".
    3. If you find continuation for an incomplete key from previous passes, append continuation and mark completed if full.
    4. For EACH extracted answer you MUST provide EVIDENCE:
       - Copy an exact snippet ("quote") from the chunk_text that supports the answer.
       - Include the page number where the quote appears.
       - Multiple quotes are allowed if answer spans multiple sections.
    5. If you cannot confidently extract from chunk_text:
       - status="unreadable" (if text is garbled/unclear)
       - status="incomplete" (if answer cuts off mid-sentence)
       - answer="" (empty string)
       - evidence=[] (empty array)

    CRITICAL RULES:
    - ONLY extract keys present in the allowed keys list
    - NEVER invent or infer question numbers
    - NEVER paraphrase - copy exact text from chunk
    - ALWAYS provide evidence quotes to prove answer exists
    - If you cannot find a key in this chunk, DO NOT include it in output
    - If evidence cannot be found, mark status as "unreadable"

    OUTPUT FORMAT (STRICT JSON ONLY):
    Return ONLY new/updated items for this pass.
    DO NOT resend fully completed items unless you found new evidence.

    {{
      "Q1": {{
        "sub_questions": {{
          "i": {{
            "answer": "Exact text copied from chunk",
            "status": "completed|incomplete|unreadable",
            "pages": [0, 1],
            "evidence": [
              {{"page": 0, "quote": "Exact snippet from chunk_text"}},
              {{"page": 1, "quote": "Another snippet if answer spans pages"}}
            ]
          }},
          "ii": {{
            "answer": "",
            "status": "unreadable",
            "pages": [],
            "evidence": []
          }}
        }}
      }}
    }}

    EVIDENCE REQUIREMENTS:
    - Each evidence quote must be verbatim from chunk_text
    - Quote must clearly support the answer you extracted
    - If answer is from multiple parts, provide multiple evidence entries
    - Evidence is HOW WE VERIFY your extraction - be precise

  expected_output: >
    Valid JSON object with answers ONLY from allowed keys list.
    Return ONLY the JSON starting with {{ and ending with }}.
    No explanatory text before or after.
    Each answer must include evidence array proving it exists in source.
```

**Code Reference:**
```502:563:answer_checker/pipeline_ui.py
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
```

#### 4.2: Evidence Verifier (Server-Side Verification)

**What happens:**
- After the agent extracts answers, the **Evidence Verifier** validates each evidence quote
- Checks that every evidence quote actually exists in the source chunk text
- Marks answers as "unverified" if evidence cannot be found
- This is the **zero-hallucination enforcement mechanism**

**Verification Process:**
1. For each answer's evidence array, checks each quote
2. Searches for the quote in the chunk text (fuzzy matching for OCR variations)
3. If quote is found → marks evidence as `verified: true`
4. If quote is NOT found → marks as `verified: false` and changes answer status to `"unverified"`

**Code Reference:**
```7:68:answer_checker/utils/verifier.py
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
```

#### 4.3: Answer Merging and Continuation

**What happens:**
- After processing each chunk, results are merged with previous chunks
- Incomplete answers from previous chunks are passed to the next chunk
- If an incomplete answer continues in the next chunk, it's merged together
- Page numbers and evidence are combined

**Merging Logic:**
1. **New Questions:** Added directly to accumulated results
2. **Existing Questions:**
   - If previous answer was incomplete and new answer is completed → merge text
   - Combine page numbers
   - Merge evidence arrays (deduplicated)
   - Update status to "completed" if now full

**Code Reference:**
```159:226:answer_checker/pipeline_ui.py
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
```

#### 4.4: Per-Pass Saving

**What happens:**
- After each chunk is processed, intermediate results are saved to JSON
- Files are named: `{filename}_pass_{pass_number}.json`
- This allows tracking progress and debugging

**Saved Data:**
- Pass number
- Pages processed in this pass
- Total questions found so far
- All accumulated answers
- Timestamp

**Code Reference:**
```367:383:answer_checker/pipeline_ui.py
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
```

---

### Step 5: Final Result Assembly

**What happens:**
- Combines all accumulated answers from all chunks
- Separates completed vs incomplete questions
- Builds final result dictionary with metadata
- Saves final output to JSON file

**Output Structure:**
```json
{
  "status": "success",
  "total_questions": 2,
  "completed_questions": ["Q1", "Q2"],
  "incomplete_questions": [],
  "mapped_answers": {
    "Q1": {
      "status": "completed",
      "pages": [0, 1],
      "sub_questions": {
        "i": {
          "answer": "Full answer text...",
          "status": "completed",
          "pages": [0, 1],
          "evidence": [
            {"page": 0, "quote": "exact snippet", "verified": true}
          ]
        }
      }
    }
  },
  "metadata": {
    "original_file": "student_answer.pdf",
    "question_format": "Q.1 i) ii) iii); Q.2 a) b)",
    "total_pages": 10,
    "total_passes": 2,
    "processed_at": "2024-01-20T14:35:22"
  }
}
```

**Code Reference:**
```403:432:answer_checker/pipeline_ui.py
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
```

---

## Agent Workflow Summary

### Complete Agent Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    PROCESS ENDPOINT                          │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  STEP 1: Input Validation                                   │
│  - Parse question_format                                     │
│  - Build expected_keys list                                  │
│  - Validate file                                             │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  STEP 2: PDF Extraction (Marker API)                        │
│  - Extract full PDF as JSON                                  │
│  - Get page-by-page content                                  │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  STEP 3: Chunking                                            │
│  - Split into 5-page chunks                                 │
│  - Add overlap pages                                         │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  STEP 4: AI Agent Processing (Per Chunk)                     │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ 4.1: Answer Mapper Agent                               │ │
│  │  - Extract answers for allowed keys only               │ │
│  │  - Provide evidence quotes                             │ │
│  │  - Mark status (completed/incomplete/unreadable)      │ │
│  └───────────────────────────────────────────────────────┘ │
│                            │                                 │
│                            ▼                                 │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ 4.2: Evidence Verifier                                 │ │
│  │  - Verify evidence quotes exist in source              │ │
│  │  - Mark unverified items                               │ │
│  └───────────────────────────────────────────────────────┘ │
│                            │                                 │
│                            ▼                                 │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ 4.3: Answer Merger                                     │ │
│  │  - Merge with previous chunks                          │ │
│  │  - Continue incomplete answers                         │ │
│  │  - Combine evidence                                    │ │
│  └───────────────────────────────────────────────────────┘ │
│                            │                                 │
│                            ▼                                 │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ 4.4: Save Intermediate Results                        │ │
│  │  - Save pass_{n}.json files                            │ │
│  └───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  STEP 5: Final Result Assembly                               │
│  - Combine all answers                                       │
│  - Separate completed/incomplete                             │
│  - Save final JSON                                           │
└─────────────────────────────────────────────────────────────┘
```

---

## Key Features

### 1. Zero-Hallucination Mode

- **Always Enabled:** The system always operates in accuracy mode
- **Evidence Required:** Every answer must have evidence quotes
- **Server Verification:** Evidence is verified server-side
- **No Inference:** Agent never creates answers that don't exist in source

### 2. Chunking with Overlap

- **5-Page Chunks:** Processes PDF in manageable chunks
- **Overlap Pages:** Last page of previous chunk included in next chunk
- **Boundary Handling:** Ensures answers spanning pages are captured

### 3. Continuation Support

- **Incomplete Tracking:** Tracks incomplete answers across chunks
- **Automatic Merging:** Combines incomplete answers when continuation found
- **Status Updates:** Updates status from "incomplete" to "completed"

### 4. Evidence Verification

- **Quote Validation:** Verifies every evidence quote exists in source
- **Fuzzy Matching:** Handles OCR variations and minor text differences
- **Unverified Marking:** Marks answers as "unverified" if evidence not found

### 5. Progress Tracking

- **Per-Pass Saving:** Saves intermediate results after each chunk
- **Detailed Logging:** Reports progress for each step
- **Status Reporting:** Shows completed vs incomplete questions

---

## Response Format

### Success Response (200)

```json
{
  "success": true,
  "result": {
    "status": "success",
    "total_questions": 2,
    "completed_questions": ["Q1", "Q2"],
    "incomplete_questions": [],
    "mapped_answers": {
      "Q1": {
        "status": "completed",
        "pages": [0, 1],
        "main_answer": {
          "text": "",
          "pages": [],
          "status": "completed"
        },
        "sub_questions": {
          "i": {
            "answer": "The variation in altitude results in wide range of climates.",
            "status": "completed",
            "pages": [0, 1],
            "evidence": [
              {
                "page": 0,
                "quote": "variation in altitude results in wide range of climates",
                "verified": true
              }
            ]
          },
          "ii": {
            "answer": "Answer for sub-question ii",
            "status": "completed",
            "pages": [1],
            "evidence": [
              {
                "page": 1,
                "quote": "Answer for sub-question ii",
                "verified": true
              }
            ]
          }
        }
      }
    },
    "metadata": {
      "original_file": "student_answer.pdf",
      "question_format": "Q.1 i) ii) iii); Q.2 a) b)",
      "total_pages": 10,
      "total_passes": 2,
      "processed_at": "2024-01-20T14:35:22"
    },
    "saved_to": "/path/to/outputs/student_answer_20240120_143522.json"
  }
}
```

### Error Response (400/500)

```json
{
  "success": false,
  "error": "Error message describing what went wrong"
}
```

---

## Example Usage

### Python Example

```python
import requests

# Prepare files
files = {
    'file': open('student_answer.pdf', 'rb')
}
data = {
    'question_format': 'Q.1 i) ii) iii) iv) v) vi) vii) viii) ix) x); Q.2 a) b) c) d)'
}

# Make request
response = requests.post('http://localhost:5000/process', files=files, data=data)
result = response.json()

# Check result
if result['success']:
    answers = result['result']['mapped_answers']
    print(f"Processed {result['result']['total_questions']} questions")
    print(f"Completed: {result['result']['completed_questions']}")
    print(f"Incomplete: {result['result']['incomplete_questions']}")
else:
    print(f"Error: {result['error']}")
```

### cURL Example

```bash
curl -X POST http://localhost:5000/process \
  -F "file=@student_answer.pdf" \
  -F "question_format=Q.1 i) ii) iii) iv) v) vi) vii) viii) ix) x); Q.2 a) b) c) d)" \
  | jq '.'
```

---

## Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | OpenAI API key for CrewAI agents |
| `MARKER_API_URL` | Yes | Marker API endpoint (e.g. `https://www.datalab.to/api/v1/marker`) |
| `MARKER_API_KEY` | Yes | Marker API key for PDF extraction |
| `OPENAI_MODEL_NAME` | No | Model name (default: gpt-4) |
| `OPENAI_LLM_MAX_TOKENS` | No | Max output tokens (e.g. 4096) if sections are truncated |

### Agent Configuration

Agents are configured in `config/agents.yaml`:
- **answer_mapper** – Extracts student answers from PDFs
- **model_answer_mapper** – Creates answer keys from question + model papers
- **answer_grader** – Grades student answers with feedback

Tasks are configured in `config/tasks.yaml`:
- Task descriptions, expected outputs, prompt templates

---

## Troubleshooting

### Common Issues

1. **"Invalid question_format"**
   - Ensure format follows pattern: `"Q.1 i) ii); Q.2 a) b)"`
   - Use semicolons to separate main questions
   - Use spaces to separate sub-questions

2. **"No evidence provided"**
   - Agent couldn't find the answer in the source text
   - Check if PDF quality is good
   - Verify question format matches actual document

3. **"Evidence not found"**
   - Evidence verifier couldn't find the quote in source
   - May be due to OCR errors or text variations
   - Answer marked as "unverified"

4. **Incomplete Answers**
   - Answer spans multiple chunks
   - System will attempt to merge in next chunk
   - Check final result for merged answers

5. **"No JSON found in grading output"**
   - Student answers may be empty – ensure process completed successfully
   - Backend normalizes flat (`Q1.i`) to nested format automatically

6. **Incomplete answer key (missing Q3, Q4, etc.)**
   - Section-by-section extraction should fix this
   - If still truncated, add `OPENAI_LLM_MAX_TOKENS=4096` to `.env`

7. **Marker API 403 Forbidden**
   - Verify `MARKER_API_KEY` and `MARKER_API_URL` in `.env`
   - Ensure `.env` is in project root (parent of `answer_checker`)

---

## Performance Considerations

- **Chunking:** 5-page chunks balance processing speed and accuracy
- **Parallel Processing:** Currently sequential (can be parallelized)
- **API Calls:** One Marker API call per PDF
- **Agent Calls:** One agent call per chunk
- **Verification:** Fast server-side verification (no API calls)

---

## Related Endpoints

- `POST /create-answer-key` – Create answer key from question + model papers (section-by-section)
- `POST /process` – Extract student answers from PDF
- `POST /grade-student-answer` – Grade student answers against answer key
- `GET /health` – Health check
- `GET /students/<filename>` – Serve student PDF files
- `GET /docs` – Swagger API documentation

---

## Additional Resources

- **CrewAI Documentation:** [https://docs.crewai.com](https://docs.crewai.com)
- **Marker API:** [https://www.datalab.to](https://www.datalab.to)
- **OpenAI API:** [https://platform.openai.com](https://platform.openai.com)

---

## License

[Your License Here]

---

**Last Updated:** 2025-02
