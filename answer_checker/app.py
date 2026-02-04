"""
Simple Flask Backend - Process Student Answer Sheets
Just upload student answer + question format → get mapped answers
"""

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from flasgger import Swagger
from pathlib import Path
import os
import json
from datetime import datetime
from dotenv import load_dotenv
from openai import OpenAI

# Import pipeline
from pipeline_ui import AnswerSheetPipelineUI

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)  # Enable CORS

# Configure Swagger UI
swagger_config = {
    "headers": [],
    "specs": [
        {
            "endpoint": 'apispec',
            "route": '/apispec.json',
            "rule_filter": lambda rule: True,
            "model_filter": lambda tag: True,
        }
    ],
    "static_url_path": "/flasgger_static",
    "swagger_ui": True,
    "specs_route": "/docs"
}

swagger_template = {
    "swagger": "2.0",
    "info": {
        "title": "Answer Checker API",
        "description": "AI-powered student answer sheet processing with dual extraction validation",
        "version": "1.0.0"
    }
}

swagger = Swagger(app, config=swagger_config, template=swagger_template)

# Configuration
PROJECT_ROOT = Path(__file__).parent.parent
UPLOAD_FOLDER = PROJECT_ROOT / 'uploads'
UPLOAD_FOLDER.mkdir(exist_ok=True)
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB limit (for large answer sheets)

# Simple storage
processed_students = []


@app.route('/health', methods=['GET'])
def health():
    """
    Health Check
    ---
    tags:
      - System
    responses:
      200:
        description: API health status
        schema:
          type: object
          properties:
            status:
              type: string
              example: ok
            message:
              type: string
              example: API is running
            marker_api:
              type: string
              example: https://www.datalab.to/api/v1/marker
    """
    return jsonify({
        'status': 'ok',
        'message': 'API is running',
        'marker_api': os.getenv('MARKER_API_URL')
    })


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

        # Save file
        student_folder = UPLOAD_FOLDER / 'students'
        student_folder.mkdir(exist_ok=True)
        file_path = student_folder / file.filename
        file.save(file_path)

        print(f"\n{'='*60}")
        print(f"Processing: {file.filename}")
        print(f"Format: {question_format}")
        print(f"🎯 ACCURACY MODE: ON (zero-hallucination)")
        print(f"Expected Keys: {len(expected_keys)} keys")
        print(f"{'='*60}\n")

        # Process with pipeline (ACCURACY MODE - evidence-based extraction)
        pipeline = AnswerSheetPipelineUI(
            marker_api_url=os.getenv('MARKER_API_URL'),
            marker_api_key=os.getenv('MARKER_API_KEY'),
            openai_api_key=os.getenv('OPENAI_API_KEY')
        )

        result = pipeline.process(
            str(file_path),
            question_format,
            expected_keys,
            question_structure
        )

        # Store result
        processed_students.append({
            'filename': file.filename,
            'question_format': question_format,
            'result': result,
            'processed_at': datetime.now().isoformat()
        })

        print(f"\n{'='*60}")
        print(f"✓ Complete! Status: {result.get('status')}")
        print(f"{'='*60}\n")

        return jsonify({'success': True, 'result': result})

    except Exception as e:
        print(f"\n✗ Error: {str(e)}\n")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/outputs/<path:filename>', methods=['GET'])
def serve_output_file(filename):
    """Serve JSON files from outputs directory"""
    try:
        output_dir = Path(__file__).parent / 'outputs'
        file_path = output_dir / filename

        if not file_path.exists():
            return jsonify({'error': 'File not found'}), 404

        if not file_path.suffix == '.json':
            return jsonify({'error': 'Only JSON files can be served'}), 403

        import json
        with open(file_path, 'r', encoding='utf-8') as f:
            data = json.load(f)

        return jsonify(data)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/upload/<path:filename>', methods=['GET'])
def serve_upload_file(filename):
    """Serve PDF and JSON files from upload directory"""
    try:
        upload_dir = Path(__file__).parent / 'upload'
        file_path = upload_dir / filename

        if not file_path.exists():
            return jsonify({'error': 'File not found'}), 404

        # Handle PDF files
        if file_path.suffix == '.pdf':
            return send_file(
                file_path,
                mimetype='application/pdf',
                as_attachment=False
            )

        # Handle JSON files
        elif file_path.suffix == '.json':
            import json
            with open(file_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            return jsonify(data)

        else:
            return jsonify({'error': 'Only PDF and JSON files can be served'}), 403

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/list', methods=['GET'])
def list_processed():
    """
    List All Processed Students
    ---
    tags:
      - Answer Processing
    responses:
      200:
        description: List of all processed students
        schema:
          type: object
          properties:
            success:
              type: boolean
              example: true
            count:
              type: integer
              example: 5
            students:
              type: array
              items:
                type: object
    """
    return jsonify({
        'success': True,
        'count': len(processed_students),
        'students': processed_students
    })


@app.route('/gpt4-extract', methods=['POST'])
def gpt4_extract():
    """
    Extract Text from PDF using GPT-4 Only
    ---
    tags:
      - GPT-4 Processing
    consumes:
      - multipart/form-data
    parameters:
      - name: file
        in: formData
        type: file
        required: true
        description: PDF file to extract text from
      - name: prompt
        in: formData
        type: string
        required: false
        description: Custom extraction prompt (optional)
        example: "Extract all the answers from this student answer sheet"
    responses:
      200:
        description: Successfully extracted text
        schema:
          type: object
          properties:
            success:
              type: boolean
              example: true
            extracted_text:
              type: string
              example: "Q1 i) Answer for question 1 part i..."
            model:
              type: string
              example: gpt-4.1-mini
            tokens_used:
              type: integer
              example: 1234
      400:
        description: Bad request (no file provided)
      500:
        description: Extraction error
    """
    try:
        file = request.files.get('file')
        custom_prompt = request.form.get('prompt', '')

        if not file:
            return jsonify({'success': False, 'error': 'No file provided'}), 400

        # Save file temporarily
        temp_folder = UPLOAD_FOLDER / 'temp'
        temp_folder.mkdir(exist_ok=True)
        file_path = temp_folder / file.filename
        file.save(file_path)

        print(f"\n{'='*60}")
        print(f"GPT-4 Extraction: {file.filename}")
        print(f"{'='*60}\n")

        # Initialize OpenAI client
        client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))

        # Default prompt if not provided
        if not custom_prompt:
            custom_prompt = """Extract ALL text from this PDF document.

CRITICAL RULES:
1. Extract text EXACTLY as written
2. Preserve the document structure (question numbers, sub-parts, formatting)
3. DO NOT interpret or modify the text
4. DO NOT add explanations
5. Return ONLY the extracted text

Start extracting:"""

        # Check file extension
        extension = file_path.suffix.lower()

        if extension == '.pdf':
            # Upload PDF file
            with open(file_path, 'rb') as f:
                uploaded = client.files.create(
                    file=f,
                    purpose='assistants'
                )

            # Use Responses API (NOTE: input= ... NOT messages= ...)
            resp = client.responses.create(
                model="gpt-4.1-mini",
                input=[{
                    "role": "user",
                    "content": [
                        {"type": "input_text", "text": custom_prompt},
                        {"type": "input_file", "file_id": uploaded.id}
                    ]
                }]
            )

            # Clean up uploaded file
            try:
                client.files.delete(uploaded.id)
            except:
                pass

        else:
            return jsonify({
                'success': False,
                'error': 'Only PDF files are supported for this endpoint'
            }), 400

        extracted_text = resp.output_text
        tokens_used = resp.usage.total_tokens if hasattr(resp, 'usage') and hasattr(resp.usage, 'total_tokens') else 0

        # Clean up temp file
        try:
            file_path.unlink()
        except:
            pass

        print(f"✓ Extraction complete: {len(extracted_text)} chars, {tokens_used} tokens\n")

        return jsonify({
            'success': True,
            'extracted_text': extracted_text,
            'model': 'gpt-4.1-mini',
            'tokens_used': tokens_used,
            'filename': file.filename
        })

    except Exception as e:
        print(f"\n✗ Error: {str(e)}\n")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/process-model-answer', methods=['POST'])
def process_model_answer():
    """
    Create Answer Key from Question Paper and Model Answer Paper
    ---
    tags:
      - Answer Key Creation
    consumes:
      - multipart/form-data
    parameters:
      - name: question_paper
        in: formData
        type: file
        required: true
        description: Question paper PDF file
      - name: model_answer
        in: formData
        type: file
        required: true
        description: Model answer paper PDF file
    responses:
      200:
        description: Successfully created answer key
        schema:
          type: object
          properties:
            success:
              type: boolean
              example: true
            result:
              type: object
              properties:
                question_format:
                  type: string
                  example: "Q.1 i) ii) iii); Q.2 a) b) c)"
                answer_key:
                  type: object
                  example: {"Q1": {"question_text": "What is...?", "sub_questions": {"i": {"question_text": "Define...", "answer": "..."}}}}
            metadata:
              type: object
              properties:
                question_paper_file:
                  type: string
                model_answer_file:
                  type: string
                processed_at:
                  type: string
            saved_to:
              type: string
              example: "/path/to/outputs/answer_key_20260120_143522.json"
      400:
        description: Bad request (missing files)
      500:
        description: Processing error
    """
    try:
        question_paper = request.files.get('question_paper')
        model_answer = request.files.get('model_answer')

        if not question_paper or not model_answer:
            return jsonify({
                'success': False,
                'error': 'Both question_paper and model_answer files are required'
            }), 400

        # Save files temporarily
        temp_folder = UPLOAD_FOLDER / 'temp'
        temp_folder.mkdir(exist_ok=True)

        question_paper_path = temp_folder / question_paper.filename
        model_answer_path = temp_folder / model_answer.filename

        question_paper.save(question_paper_path)
        model_answer.save(model_answer_path)

        print(f"\n{'='*60}")
        print(f"CREATING ANSWER KEY")
        print(f"{'='*60}")
        print(f"  Question Paper: {question_paper.filename}")
        print(f"  Model Answer: {model_answer.filename}")
        print(f"{'='*60}\n")

        # Initialize pipeline with required parameters
        pipeline = AnswerSheetPipelineUI(
            marker_api_url=os.getenv('MARKER_API_URL'),
            marker_api_key=os.getenv('MARKER_API_KEY'),
            save_outputs=False  # We'll save manually with our own format
        )

        # Extract both PDFs using Marker API
        print("Step 1: Extracting question paper...")
        question_paper_content = pipeline.marker_client.convert_to_markdown(str(question_paper_path))
        print(f"  ✓ Extracted {len(question_paper_content)} characters from question paper")

        print("\nStep 2: Extracting model answer paper...")
        model_answer_content = pipeline.marker_client.convert_to_markdown(str(model_answer_path))
        print(f"  ✓ Extracted {len(model_answer_content)} characters from model answer paper")

        # Run model answer mapping crew
        print("\nStep 3: Running AI agent to create answer key...")
        from crew import AnswerCheckerCrew
        crew = AnswerCheckerCrew()
        crew_result = crew.run_model_answer_mapping(question_paper_content, model_answer_content)

        # Parse JSON from crew result
        raw_output = crew_result.raw if hasattr(crew_result, 'raw') else str(crew_result)

        print("\n" + "="*80)
        print("RAW CREW OUTPUT:")
        print("="*80)
        print(raw_output)
        print("="*80 + "\n")

        # Clean markdown code blocks
        import re
        import json
        cleaned = raw_output.strip()
        cleaned = re.sub(r'```json\s*', '', cleaned)
        cleaned = re.sub(r'```\s*', '', cleaned)

        # Parse JSON
        try:
            answer_key = json.loads(cleaned)
        except json.JSONDecodeError as e:
            print(f"\n✗ JSON Decode Error: {str(e)}")
            print(f"Cleaned output:\n{cleaned[:500]}...\n")

            # Try to extract JSON from text
            json_match = re.search(r'\{.*\}', cleaned, re.DOTALL)
            if json_match:
                try:
                    answer_key = json.loads(json_match.group())
                except json.JSONDecodeError as e2:
                    print(f"\n✗ Failed to parse extracted JSON: {str(e2)}")
                    raise ValueError(f"Could not parse JSON from crew output. Error: {str(e2)}")
            else:
                raise ValueError("Could not parse JSON from crew output - no JSON found in response")

        # Prepare result
        result = {
            'success': True,
            'result': answer_key,
            'metadata': {
                'question_paper_file': question_paper.filename,
                'model_answer_file': model_answer.filename,
                'processed_at': datetime.now().isoformat()
            }
        }

        # Save to JSON file
        output_dir = Path(__file__).parent / 'outputs'
        output_dir.mkdir(exist_ok=True)

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"answer_key_{timestamp}.json"
        output_path = output_dir / output_filename

        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=2, ensure_ascii=False)

        result['saved_to'] = str(output_path)

        print(f"\n{'='*60}")
        print(f"✓ ANSWER KEY CREATED SUCCESSFULLY")
        print(f"{'='*60}")
        print(f"  Saved to: {output_path}")
        print(f"  Question format: {answer_key.get('question_format', 'N/A')}")
        print(f"  Questions: {len(answer_key.get('answer_key', {}))}")
        print(f"{'='*60}\n")

        # Cleanup temp files
        question_paper_path.unlink(missing_ok=True)
        model_answer_path.unlink(missing_ok=True)

        return jsonify(result)

    except Exception as e:
        print(f"\n✗ Error: {str(e)}\n")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/grade-student-answer', methods=['POST'])
def grade_student_answer():
    """
    Grade student answers against model answer key

    Expects JSON body:
    {
        "answer_key_with_marks": {...},  # Model answer key with marks assigned
        "student_answers": {...},         # Student's answers (from answer_mapper)
        "student_name": "Student Name"
    }

    Returns grading results with marks, strengths, weaknesses, and improvements
    """
    try:
        data = request.get_json()

        if not data:
            return jsonify({
                'success': False,
                'error': 'No JSON data provided'
            }), 400

        answer_key_with_marks = data.get('answer_key_with_marks')
        student_answers = data.get('student_answers')
        student_name = data.get('student_name', 'Unknown Student')

        if not answer_key_with_marks or not student_answers:
            return jsonify({
                'success': False,
                'error': 'Both answer_key_with_marks and student_answers are required'
            }), 400

        print("\n" + "="*80)
        print(f"GRADING STUDENT ANSWERS: {student_name}")
        print("="*80)

        from crew import AnswerCheckerCrew
        crew = AnswerCheckerCrew()

        # Grade each main question separately
        grading_results = {}
        total_marks_obtained = 0
        total_marks_possible = 0

        # Get answer key structure
        answer_key = answer_key_with_marks.get('answer_key', {})

        for question_num in answer_key.keys():
            print(f"\nStep: Grading {question_num}...")

            # Get model answer and marks for this question
            model_question = answer_key[question_num]

            # Get student answers for this question
            student_question = student_answers.get(question_num, {})

            # Run grading for this question
            crew_result = crew.run_grading(
                question_number=question_num,
                model_answer_key=model_question,
                student_answers=student_question
            )

            # Parse JSON from crew result
            raw_output = crew_result.raw if hasattr(crew_result, 'raw') else str(crew_result)

            print(f"\nRaw grading output for {question_num}:")
            print(raw_output[:500] + "..." if len(raw_output) > 500 else raw_output)

            # Clean and parse JSON
            import re
            cleaned = raw_output.strip()
            cleaned = re.sub(r'```json\s*', '', cleaned)
            cleaned = re.sub(r'```\s*', '', cleaned)

            try:
                grading_result = json.loads(cleaned)
            except json.JSONDecodeError as e:
                print(f"\n✗ JSON Decode Error for {question_num}: {str(e)}")

                # Try to extract JSON from text
                json_match = re.search(r'\{.*\}', cleaned, re.DOTALL)
                if json_match:
                    try:
                        grading_result = json.loads(json_match.group())
                    except json.JSONDecodeError:
                        raise ValueError(f"Could not parse JSON from grading output for {question_num}")
                else:
                    raise ValueError(f"No JSON found in grading output for {question_num}")

            grading_results[question_num] = grading_result

            # Accumulate total marks
            total_marks_obtained += grading_result.get('total_marks_obtained', 0)
            total_marks_possible += grading_result.get('total_marks_possible', 0)

            print(f"✓ {question_num} graded: {grading_result.get('total_marks_obtained')}/{grading_result.get('total_marks_possible')}")

        # Calculate percentage
        percentage = (total_marks_obtained / total_marks_possible * 100) if total_marks_possible > 0 else 0

        # Prepare final result
        result = {
            'success': True,
            'student_name': student_name,
            'grading_results': grading_results,
            'summary': {
                'total_marks_obtained': total_marks_obtained,
                'total_marks_possible': total_marks_possible,
                'percentage': round(percentage, 2)
            },
            'graded_at': datetime.now().isoformat()
        }

        # Save to JSON file
        output_dir = Path(__file__).parent / 'outputs' / 'grading_results'
        output_dir.mkdir(parents=True, exist_ok=True)

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        safe_student_name = "".join(c for c in student_name if c.isalnum() or c in (' ', '-', '_')).strip()
        output_filename = f"grading_{safe_student_name}_{timestamp}.json"
        output_path = output_dir / output_filename

        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=2, ensure_ascii=False)

        result['saved_to'] = str(output_path)

        print(f"\n{'='*80}")
        print(f"✓ GRADING COMPLETED SUCCESSFULLY")
        print(f"{'='*80}")
        print(f"  Student: {student_name}")
        print(f"  Score: {total_marks_obtained}/{total_marks_possible} ({percentage:.2f}%)")
        print(f"  Saved to: {output_path}")
        print(f"{'='*80}\n")

        return jsonify(result)

    except Exception as e:
        print(f"\n✗ Grading Error: {str(e)}\n")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


if __name__ == '__main__':
    print("="*60)
    print(" ANSWER CHECKER - API with Swagger UI")
    print("="*60)
    print(f" → API: http://localhost:5000")
    print(f" → Swagger UI: http://localhost:5000/docs")
    print(f" → Uploads: {UPLOAD_FOLDER}")
    print(f" → Marker API: {os.getenv('MARKER_API_URL')}")
    print(f" → OpenAI (GPT-4o): {'Enabled' if os.getenv('OPENAI_API_KEY') else 'Disabled'}")
    print("="*60)
    print("\nFeatures:")
    print("  • Dual text extraction (Marker OCR + OpenAI Vision)")
    print("  • AI agent validates both extractions")
    print("  • Answer key creation from question + model answer papers")
    print("  • Auto-detect question format and extract question text")
    print("  • GPT-4o direct PDF extraction endpoint")
    print("  • Interactive Swagger API documentation")
    print("="*60)
    print("\nEndpoints:")
    print("  POST /process               - Dual extraction answer processing")
    print("  POST /process-model-answer  - Create answer key from question+model papers")
    print("  POST /gpt4-extract          - GPT-4 only PDF text extraction")
    print("  GET  /list                  - List all processed students")
    print("  GET  /health                - Health check")
    print("  GET  /docs                  - Swagger UI documentation")
    print("="*60)
    print("\n🚀 Ready! Open http://localhost:5000/docs for API docs\n")

    app.run(debug=True, port=5000)
