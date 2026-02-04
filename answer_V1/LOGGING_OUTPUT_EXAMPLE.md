# Detailed Logging Output Example

This document shows the complete step-by-step output you'll see when calling `/test_agent_extraction`.

## Complete Console Output

```
======================================================================
🚀 TEST AGENT EXTRACTION - START
======================================================================
📄 Input File: student_answer_sheet.pdf
   File path: uploads/test_agent_student_answer_sheet.pdf
   File size: 245.67 KB

📋 Expected Questions (4):
   1. Q.1 i)
   2. Q.1 ii)
   3. Q.2 a)
   4. Q.2 b)
======================================================================

======================================================================
[STEP 1/2] MARKER API EXTRACTION (OCR)
======================================================================
📡 Uploading PDF to Marker API...
   API: https://www.datalab.to/api/v1/marker
   Mode: balanced
   Output: markdown

✅ Marker API extraction complete (2341ms)
   Markdown length: 1456 characters
   Lines: 42
   💾 Saved to: uploads/test_agent_student_answer_sheet_markdown.md

📄 Markdown Preview (first 300 chars):
----------------------------------------------------------------------
Name: John Doe

Q.1 Fill in the blanks:
i) Paris
ii) 4

Q.2 Short answer questions:
a) Python is a programming language used for web development,
   data science, and automation. It has simple syntax and
   large ecosystem of libraries.
b) [no answer]
...
----------------------------------------------------------------------

======================================================================
[STEP 2/2] INTELLIGENT AGENT PROCESSING
======================================================================
🤖 Initializing extraction agent...
   Agent: Student Answer Extraction Agent
   SDK: OpenAI Agent SDK
   Model: gpt-5.2
   Tools: [extract_with_vision]
   Quality threshold: < 75 → trigger vision

============================================================
🤖 Running Intelligent Extraction Agent
============================================================
PDF: uploads/test_agent_student_answer_sheet.pdf
Expected questions: 4
  Questions: Q.1 i), Q.1 ii), Q.2 a), Q.2 b)
Markdown length: 1456 chars

📄 Markdown Preview (first 500 chars):
------------------------------------------------------------
Name: John Doe

Q.1 Fill in the blanks:
i) Paris
ii) 4

Q.2 Short answer questions:
a) Python is a programming language used for web development,
   data science, and automation. It has simple syntax and
   large ecosystem of libraries.
b) [no answer]
------------------------------------------------------------

⏳ Starting agent execution...

🔄 Agent is analyzing markdown...
   Model: gpt-5.2
   Task: Extract student answers + evaluate quality
   Decision threshold: quality < 75 → use vision

============================================================
🔍 QUALITY EVALUATION
============================================================

[Check 1/4] Question Coverage (40 points)
   ⚠️  Found 3/4 questions: +30.0 points
   Missing: ['Q.2 b)']

[Check 2/4] Student Name Present (20 points)
   ✅ Student name found: +20 points

[Check 3/4] Text Quality (20 points)
   ✅ Text quality good (5.2% garbled): +20 points

[Check 4/4] Answer Completeness (20 points)
   ⚠️  1 empty answers: +15.0 points

============================================================
📊 FINAL QUALITY SCORE: 85.0/100
============================================================
✅ Quality is GOOD (≥75) - Will use markdown extraction

Issues detected: 2
  1. Missing 1 questions: ['Q.2 b)']
  2. 1 empty/missing answers
============================================================

✅ Agent execution complete

============================================================
📊 EXTRACTION RESULTS
============================================================

👤 Student Information:
   Full Name: John Doe
   First: John
   Last: Doe

📝 Answers Extracted: 4/4
   Q.1 i): Paris
   Q.1 ii): 4
   Q.2 a): Python is a programming language used for web develop...
   Q.2 b): No answer provided

🔍 Extraction Metadata:
   Method Used: MARKDOWN
   Quality Score: 85.0/100
   Vision Tool Called: NO ✗
   Processing Time: 1847ms

⚠️  Missing from Markdown (1):
      - Q.2 b)

⚠️  Issues Detected (2):
      - Missing 1 questions: ['Q.2 b)']
      - 1 empty/missing answers

============================================================

======================================================================
✅ EXTRACTION COMPLETE - SUCCESS
======================================================================
⏱️  Timing Summary:
   Step 1 (Marker API): 2341ms
   Step 2 (Agent): 1847ms
   Total: 4188ms
======================================================================
```

---

## Example with Vision Tool Triggered

When quality score is < 75, the vision tool gets called:

```
============================================================
🔍 QUALITY EVALUATION
============================================================

[Check 1/4] Question Coverage (40 points)
   ⚠️  Found 2/4 questions: +20.0 points
   Missing: ['Q.2 a)', 'Q.2 b)']

[Check 2/4] Student Name Present (20 points)
   ⚠️  Student name NOT found: +0 points

[Check 3/4] Text Quality (20 points)
   ⚠️  Garbled text detected (23.4%): +15.3 points

[Check 4/4] Answer Completeness (20 points)
   ⚠️  2 empty answers: +10.0 points

============================================================
📊 FINAL QUALITY SCORE: 45.3/100
============================================================
⚠️  Quality is LOW (<75) - Will trigger vision tool

Issues detected: 4
  1. Missing 2 questions: ['Q.2 a)', 'Q.2 b)']
  2. Student name not found in markdown
  3. Garbled text detected (23.4% of content)
  4. 2 empty/missing answers
============================================================

============================================================
🔍 VISION TOOL ACTIVATED
============================================================
PDF: uploads/test_agent_student_answer_sheet.pdf
Expected questions: 4
  Questions: Q.1 i), Q.1 ii), Q.2 a), Q.2 b)
Priority focus: 2 missing questions
  Missing: Q.2 a), Q.2 b)
============================================================

📄 Converting PDF to base64...
   PDF size: 0.24 MB
   ✅ Base64 encoding complete

🌐 Calling GPT-5 Responses API...
   Model: gpt-5
   Endpoint: https://api.openai.com/v1/responses
   Input: PDF file (0.24 MB) + prompt
   Timeout: 60 seconds

   ✅ API call successful (3456ms)
   📦 Response received, parsing JSON...

📊 Parsing API response...
   Using 'output' field from response
   Parsing JSON string...

✅ Vision Extraction Complete
============================================================
📊 VISION TOOL RESULTS:
   Student: John Doe
   Answers extracted: 4

   Extracted answers:
      Q.1 i): Paris
      Q.1 ii): 4
      Q.2 a): Python is a high-level programming language
      Q.2 b): JavaScript is used for web development
============================================================

✅ Agent execution complete

============================================================
📊 EXTRACTION RESULTS
============================================================

👤 Student Information:
   Full Name: John Doe
   First: John
   Last: Doe

📝 Answers Extracted: 4/4
   Q.1 i): Paris
   Q.1 ii): 4
   Q.2 a): Python is a high-level programming language
   Q.2 b): JavaScript is used for web development

🔍 Extraction Metadata:
   Method Used: VISION
   Quality Score: 45.3/100
   Vision Tool Called: YES ✓
   Processing Time: 5303ms

⚠️  Missing from Markdown (2):
      - Q.2 a)
      - Q.2 b)

⚠️  Issues Detected (4):
      - Missing 2 questions: ['Q.2 a)', 'Q.2 b)']
      - Student name not found in markdown
      - Garbled text detected (23.4% of content)
      - 2 empty/missing answers

============================================================
```

---

## Logging Breakdown

### Step 1: API Endpoint Initialization
- ✅ File upload details
- ✅ Expected questions list
- ✅ File size and path

### Step 2: Marker API Extraction
- ✅ API endpoint and configuration
- ✅ Processing time
- ✅ Markdown length and preview
- ✅ Debug file saved location

### Step 3: Agent Initialization
- ✅ Agent configuration
- ✅ Model and tools
- ✅ Quality threshold

### Step 4: Quality Evaluation
- ✅ Each check (1-4) with scoring
- ✅ Final quality score calculation
- ✅ Decision (use markdown vs vision)
- ✅ Issues detected

### Step 5: Vision Tool (if triggered)
- ✅ PDF conversion details
- ✅ API call information
- ✅ Response parsing
- ✅ Extracted results preview

### Step 6: Final Results
- ✅ Student information
- ✅ All extracted answers
- ✅ Metadata (method, quality, timing)
- ✅ Issues and missing items
- ✅ Complete timing breakdown

---

## Benefits of Detailed Logging

1. **Debugging**: See exactly where failures occur
2. **Transparency**: Understand agent decision-making
3. **Performance**: Track timing for each step
4. **Quality Assurance**: See quality scores and issues
5. **Audit Trail**: Complete record of extraction process
