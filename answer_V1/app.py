import os
import json
import time
import requests
import uuid
from datetime import datetime
from flask import Flask, request, jsonify, send_file, Response
from flask_cors import CORS
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
from parse_questions import extract_questions
from match_answers import match_answers
from grade_answers import grade_all_answers
from batch_processor import grade_students_parallel, get_progress, calculate_class_statistics
from excel_export import export_to_excel, export_simple_csv

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['ASSIGNMENTS_FOLDER'] = 'assignments'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# Create folders if they don't exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(app.config['ASSIGNMENTS_FOLDER'], exist_ok=True)

# Marker API configuration
MARKER_API_KEY = os.getenv("MARKER_API_KEY")
MARKER_API_URL = "https://www.datalab.to/api/v1/marker"


def extract_pdf_to_markdown(file_path):
    """
    Upload PDF/DOCX to Marker API and get Markdown output.

    Args:
        file_path (str): Path to the PDF/DOCX file

    Returns:
        str: Markdown text from Marker API
    """
    headers = {"X-API-Key": MARKER_API_KEY}

    # Detect file type
    file_extension = os.path.splitext(file_path)[1].lower()
    mime_types = {
        '.pdf': 'application/pdf',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        '.doc': 'application/msword'
    }
    mime_type = mime_types.get(file_extension, 'application/pdf')

    # Upload file
    with open(file_path, "rb") as f:
        files = {"file": (os.path.basename(file_path), f, mime_type)}
        data = {
            "mode": "balanced",
            "output_format": "markdown"
        }
        response = requests.post(MARKER_API_URL, headers=headers, files=files, data=data)

    result = response.json()

    if not result.get("success"):
        raise Exception(f"Marker API error: {result.get('error')}")

    # Poll for results
    check_url = result.get("request_check_url")
    while True:
        status_response = requests.get(check_url, headers=headers)
        status_data = status_response.json()

        if status_data.get("status") == "complete":
            return status_data.get("markdown")
        elif status_data.get("status") == "error":
            raise Exception(f"Processing error: {status_data.get('error')}")

        time.sleep(2)


# Helper functions for assignment management
def get_assignment_path(assignment_id):
    """Get the directory path for an assignment"""
    return os.path.join(app.config['ASSIGNMENTS_FOLDER'], assignment_id)


def flatten_question_groups(question_groups):
    """
    Flatten grouped question structure to flat array for frontend compatibility.

    Args:
        question_groups (list): Grouped structure with parent_question and sub_questions

    Returns:
        list: Flat array of questions with full question numbers (e.g., "1i)", "1ii)")
    """
    flattened = []

    for group in question_groups:
        parent = group.get('parent_question')
        for sq in group.get('sub_questions', []):
            sub_num = sq.get('question_number')
            full_num = f"{parent}{sub_num}"

            # Create flattened question with full question number
            flattened_question = {
                'question_number': full_num,
                'question_text': sq.get('question_text'),
                'context': sq.get('context'),
                'correct_answer': sq.get('correct_answer', '')
            }

            # Copy any additional fields
            for key in sq:
                if key not in ['question_number', 'question_text', 'context', 'correct_answer']:
                    flattened_question[key] = sq[key]

            flattened.append(flattened_question)

    return flattened


def save_assignment_metadata(assignment_id, metadata):
    """Save assignment metadata to JSON"""
    assignment_path = get_assignment_path(assignment_id)
    os.makedirs(assignment_path, exist_ok=True)

    metadata_path = os.path.join(assignment_path, 'metadata.json')
    with open(metadata_path, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)


def load_assignment_metadata(assignment_id):
    """Load assignment metadata from JSON"""
    metadata_path = os.path.join(get_assignment_path(assignment_id), 'metadata.json')
    if os.path.exists(metadata_path):
        with open(metadata_path, 'r', encoding='utf-8') as f:
            return json.load(f)
    return None


def list_all_assignments():
    """List all assignments"""
    assignments = []
    if os.path.exists(app.config['ASSIGNMENTS_FOLDER']):
        for assignment_id in os.listdir(app.config['ASSIGNMENTS_FOLDER']):
            metadata = load_assignment_metadata(assignment_id)
            if metadata:
                assignments.append(metadata)
    # Sort by created_at descending
    assignments.sort(key=lambda x: x.get('created_at', ''), reverse=True)
    return assignments


@app.route('/')
def index():
    """API health check endpoint"""
    return jsonify({
        'status': 'running',
        'message': 'Answer Checking Backend API',
        'version': '1.0.0',
        'endpoints': {
            'assignments': '/assignments',
            'create_assignment': '/create_assignment',
            'batch_upload': '/batch_upload/<assignment_id>',
            'assignment_results': '/assignment_results/<assignment_id>',
            'export_excel': '/export_excel/<assignment_id>'
        }
    })


@app.route('/assignments', methods=['GET'])
def get_assignments():
    """Get list of all assignments"""
    try:
        assignments = list_all_assignments()
        return jsonify({'success': True, 'assignments': assignments})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/create_assignment', methods=['POST'])
def create_assignment():
    """Create a new assignment with question and solution papers"""
    try:
        # Check if files were uploaded
        if 'question_paper' not in request.files or 'solution_paper' not in request.files:
            return jsonify({'error': 'Both question paper and solution paper are required'}), 400

        question_file = request.files['question_paper']
        solution_file = request.files['solution_paper']
        assignment_name = request.form.get('assignment_name', 'Untitled Assignment')
        class_section = request.form.get('class_section', '')

        if question_file.filename == '' or solution_file.filename == '':
            return jsonify({'error': 'Both files must be selected'}), 400

        # Generate assignment ID
        assignment_id = str(uuid.uuid4())
        assignment_path = get_assignment_path(assignment_id)
        os.makedirs(assignment_path, exist_ok=True)

        # Save uploaded files
        question_filename = secure_filename(question_file.filename)
        solution_filename = secure_filename(solution_file.filename)

        question_path = os.path.join(assignment_path, f'question_{question_filename}')
        solution_path = os.path.join(assignment_path, f'solution_{solution_filename}')

        question_file.save(question_path)
        solution_file.save(solution_path)

        # Extract and process question paper
        print(f"Extracting question paper for assignment {assignment_id}...")
        question_markdown = extract_pdf_to_markdown(question_path)

        question_md_path = os.path.join(assignment_path, 'question_extracted.md')
        with open(question_md_path, 'w', encoding='utf-8') as f:
            f.write(question_markdown)

        # Extract and process solution paper
        print(f"Extracting solution paper for assignment {assignment_id}...")
        solution_markdown = extract_pdf_to_markdown(solution_path)

        solution_md_path = os.path.join(assignment_path, 'solution_extracted.md')
        with open(solution_md_path, 'w', encoding='utf-8') as f:
            f.write(solution_markdown)

        # Parse questions (now returns grouped structure)
        print("Parsing questions...")
        question_groups = extract_questions(question_markdown)

        if not question_groups:
            return jsonify({'error': 'No questions found in the question paper'}), 400

        # Match questions with answers (handles grouped structure)
        print("Matching answers...")
        question_groups_with_answers = match_answers(question_groups, solution_markdown)

        if not question_groups_with_answers:
            return jsonify({'error': 'Failed to match questions with answers'}), 400

        # Count total questions
        total_questions = sum(len(g.get('sub_questions', [])) for g in question_groups_with_answers)

        # Save questions with answers (grouped structure)
        questions_path = os.path.join(assignment_path, 'questions_with_answers.json')
        with open(questions_path, 'w', encoding='utf-8') as f:
            json.dump(question_groups_with_answers, f, indent=2, ensure_ascii=False)

        # Create assignment metadata
        metadata = {
            'assignment_id': assignment_id,
            'assignment_name': assignment_name,
            'class_section': class_section,
            'created_at': datetime.now().isoformat(),
            'num_questions': total_questions,
            'num_question_groups': len(question_groups_with_answers),
            'students_submitted': 0,
            'students_graded': 0,
            'status': 'active'
        }

        save_assignment_metadata(assignment_id, metadata)

        return jsonify({
            'success': True,
            'message': f'Assignment created successfully with {total_questions} questions in {len(question_groups_with_answers)} groups',
            'assignment': metadata
        })

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/batch_upload/<assignment_id>', methods=['POST'])
def batch_upload_students(assignment_id):
    """Upload multiple student answer sheets for batch grading"""
    try:
        # Check if assignment exists
        metadata = load_assignment_metadata(assignment_id)
        if not metadata:
            return jsonify({'error': 'Assignment not found'}), 404

        # Get uploaded files
        files = request.files.getlist('student_files')
        if not files or len(files) == 0:
            return jsonify({'error': 'No student files uploaded'}), 400

        # Load questions with answers
        assignment_path = get_assignment_path(assignment_id)
        questions_path = os.path.join(assignment_path, 'questions_with_answers.json')

        with open(questions_path, 'r', encoding='utf-8') as f:
            questions_with_answers = json.load(f)

        # Create students folder
        students_folder = os.path.join(assignment_path, 'students')
        os.makedirs(students_folder, exist_ok=True)

        # Save student files
        student_files = []
        for file in files:
            if file.filename != '':
                # Use filename as student name (without extension)
                student_name = os.path.splitext(secure_filename(file.filename))[0]
                student_file_path = os.path.join(students_folder, secure_filename(file.filename))
                file.save(student_file_path)
                student_files.append((student_file_path, student_name))

        # Load grading configuration if it exists
        grading_config = None
        grading_config_path = os.path.join(assignment_path, 'grading_config.json')
        if os.path.exists(grading_config_path):
            with open(grading_config_path, 'r', encoding='utf-8') as f:
                grading_config = json.load(f)
            print(f"Using custom grading configuration")

        # Create callback to save student markdown
        def save_student_markdown(student_name, markdown_content):
            student_md_path = os.path.join(students_folder, f'{student_name}_extracted.md')
            with open(student_md_path, 'w', encoding='utf-8') as f:
                f.write(markdown_content)

        print(f"Starting batch grading for {len(student_files)} students...")

        # Grade all students in parallel (10 workers)
        results = grade_students_parallel(
            student_files,
            questions_with_answers,
            extract_pdf_to_markdown,
            max_workers=10,
            grading_config=grading_config,
            save_markdown_callback=save_student_markdown
        )

        # Calculate class statistics
        class_stats = calculate_class_statistics(results)

        # Save results
        results_path = os.path.join(assignment_path, 'grading_results.json')
        full_results = {
            'assignment_id': assignment_id,
            'graded_at': datetime.now().isoformat(),
            'class_statistics': class_stats,
            'student_results': results
        }

        with open(results_path, 'w', encoding='utf-8') as f:
            json.dump(full_results, f, indent=2, ensure_ascii=False)

        # Update metadata
        metadata['students_submitted'] = len(student_files)
        metadata['students_graded'] = class_stats['graded_students']
        metadata['last_graded'] = datetime.now().isoformat()
        metadata['class_average'] = class_stats['average_percentage']
        save_assignment_metadata(assignment_id, metadata)

        return jsonify({
            'success': True,
            'message': f'Successfully graded {class_stats["graded_students"]} out of {len(student_files)} students',
            'class_stats': class_stats,
            'results': results
        })

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/progress', methods=['GET'])
def get_grading_progress():
    """Get current grading progress (for real-time updates)"""
    try:
        progress = get_progress()
        return jsonify({'success': True, 'progress': progress})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/assignment_results/<assignment_id>', methods=['GET'])
def get_assignment_results(assignment_id):
    """Get results for a specific assignment"""
    try:
        # Load metadata
        metadata = load_assignment_metadata(assignment_id)
        if not metadata:
            return jsonify({'error': 'Assignment not found'}), 404

        # Load results
        results_path = os.path.join(get_assignment_path(assignment_id), 'grading_results.json')

        if not os.path.exists(results_path):
            return jsonify({'error': 'No grading results found for this assignment'}), 404

        with open(results_path, 'r', encoding='utf-8') as f:
            results = json.load(f)

        return jsonify({
            'success': True,
            'assignment': metadata,
            'results': results
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/assignments/<assignment_id>/questions', methods=['GET'])
def get_assignment_questions(assignment_id):
    """Get questions for an assignment"""
    try:
        # Load questions with answers
        questions_path = os.path.join(get_assignment_path(assignment_id), 'questions_with_answers.json')

        if not os.path.exists(questions_path):
            return jsonify({'error': 'Questions not found for this assignment'}), 404

        with open(questions_path, 'r', encoding='utf-8') as f:
            questions = json.load(f)

        return jsonify({
            'success': True,
            'questions': questions
        })

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/configure_grading/<assignment_id>', methods=['GET', 'POST'])
def configure_grading(assignment_id):
    """Get or save grading configuration (rubrics and partial credit) for an assignment"""
    try:
        # Load existing metadata
        metadata = load_assignment_metadata(assignment_id)
        if not metadata:
            return jsonify({'error': 'Assignment not found'}), 404

        # GET request - return existing configuration along with questions
        if request.method == 'GET':
            grading_config_path = os.path.join(get_assignment_path(assignment_id), 'grading_config.json')
            questions_path = os.path.join(get_assignment_path(assignment_id), 'questions_with_answers.json')

            # Load grading config
            grading_config = {}
            if os.path.exists(grading_config_path):
                with open(grading_config_path, 'r', encoding='utf-8') as f:
                    grading_config = json.load(f)

            # Load questions with model solutions (grouped structure)
            question_groups = []
            if os.path.exists(questions_path):
                with open(questions_path, 'r', encoding='utf-8') as f:
                    question_groups = json.load(f)

            # Send grouped structure to frontend
            questions_data = []
            is_grouped = False

            if question_groups:
                # Check if it's already in grouped format
                if isinstance(question_groups, list) and len(question_groups) > 0:
                    if 'parent_question' in question_groups[0]:
                        # New grouped format - send it as-is with full question numbers added
                        questions_data = []
                        for group in question_groups:
                            parent = group.get('parent_question')
                            sub_questions_with_full_nums = []

                            for sq in group.get('sub_questions', []):
                                sub_num = sq.get('question_number')
                                full_num = f"{parent}{sub_num}"

                                sq_with_full_num = {
                                    'full_question_number': full_num,  # For grading config keys
                                    **sq  # Keep all original fields
                                }
                                sub_questions_with_full_nums.append(sq_with_full_num)

                            questions_data.append({
                                'parent_question': parent,
                                'sub_questions': sub_questions_with_full_nums
                            })
                        is_grouped = True
                    else:
                        # Old flat format - use as-is
                        questions_data = question_groups
                        is_grouped = False

            return jsonify({
                'success': True,
                'grading_config': grading_config,
                'question_groups': questions_data,  # Grouped structure
                'is_grouped': is_grouped  # Flag to indicate structure type
            })

        # POST request - save configuration
        # Get grading configuration from request
        grading_config = request.json.get('grading_config')

        # Validate - grading_config should be a dict with question numbers as keys
        if grading_config is None or not isinstance(grading_config, dict):
            return jsonify({'error': 'Invalid grading configuration format'}), 400

        # Add grading config to metadata
        metadata['grading_config'] = grading_config
        metadata['grading_configured_at'] = datetime.now().isoformat()

        # Save updated metadata
        save_assignment_metadata(assignment_id, metadata)

        # Also save grading config separately for easy access
        grading_config_path = os.path.join(get_assignment_path(assignment_id), 'grading_config.json')
        with open(grading_config_path, 'w', encoding='utf-8') as f:
            json.dump(grading_config, f, indent=2, ensure_ascii=False)

        print(f"✓ Saved grading configuration for assignment {assignment_id}")
        print(f"  Questions configured: {len(grading_config)}")

        return jsonify({
            'success': True,
            'message': 'Grading configuration saved successfully'
        })

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/export_excel/<assignment_id>', methods=['GET'])
def export_assignment_excel(assignment_id):
    """Export assignment results to Excel"""
    try:
        # Load results
        results_path = os.path.join(get_assignment_path(assignment_id), 'grading_results.json')

        if not os.path.exists(results_path):
            return jsonify({'error': 'No grading results found'}), 404

        with open(results_path, 'r', encoding='utf-8') as f:
            results_data = json.load(f)

        metadata = load_assignment_metadata(assignment_id)
        assignment_name = metadata.get('assignment_name', 'Assignment')

        # Create Excel file
        excel_path = os.path.join(get_assignment_path(assignment_id), f'{assignment_name}_results.xlsx')

        export_to_excel(
            results_data['student_results'],
            results_data['class_statistics'],
            assignment_name,
            excel_path
        )

        return send_file(
            excel_path,
            as_attachment=True,
            download_name=f'{assignment_name}_results.xlsx',
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/student_detail/<assignment_id>/<student_name>', methods=['GET'])
def get_student_detail(assignment_id, student_name):
    """Get detailed view for a specific student"""
    try:
        # Load grading results
        results_path = os.path.join(get_assignment_path(assignment_id), 'grading_results.json')

        if not os.path.exists(results_path):
            return jsonify({'error': 'Results not found'}), 404

        with open(results_path, 'r', encoding='utf-8') as f:
            results_data = json.load(f)

        # Find student's result
        student_result = None
        for result in results_data['student_results']:
            if result['student_name'] == student_name:
                student_result = result
                break

        if not student_result:
            return jsonify({'error': 'Student not found'}), 404

        # Load student's markdown if available
        student_md_path = os.path.join(
            get_assignment_path(assignment_id),
            'students',
            f'{student_name}_extracted.md'
        )

        student_markdown = None
        if os.path.exists(student_md_path):
            with open(student_md_path, 'r', encoding='utf-8') as f:
                student_markdown = f.read()

        # If markdown not in file, check if it's in the result
        if not student_markdown and 'student_markdown' in student_result:
            student_markdown = student_result['student_markdown']

        return jsonify({
            'success': True,
            'student_name': student_name,
            'grading_report': student_result.get('grading_report'),
            'student_markdown': student_markdown,
            'error': student_result.get('error')
        })

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/process', methods=['POST'])
def process_files():
    try:
        # Check if files were uploaded
        if 'question_paper' not in request.files or 'solution_paper' not in request.files:
            return jsonify({'error': 'Both question paper and solution paper are required'}), 400

        question_file = request.files['question_paper']
        solution_file = request.files['solution_paper']

        if question_file.filename == '' or solution_file.filename == '':
            return jsonify({'error': 'Both files must be selected'}), 400

        # Save uploaded files
        question_filename = secure_filename(question_file.filename)
        solution_filename = secure_filename(solution_file.filename)

        question_path = os.path.join(app.config['UPLOAD_FOLDER'], question_filename)
        solution_path = os.path.join(app.config['UPLOAD_FOLDER'], solution_filename)

        question_file.save(question_path)
        solution_file.save(solution_path)

        # Step 1: Extract question paper to Markdown
        print("Extracting question paper...")
        question_markdown = extract_pdf_to_markdown(question_path)

        # Step 2: Extract solution paper to Markdown
        print("Extracting solution paper...")
        solution_markdown = extract_pdf_to_markdown(solution_path)

        # Save intermediate markdown files
        question_md_path = os.path.join(app.config['UPLOAD_FOLDER'], 'question_extracted.md')
        solution_md_path = os.path.join(app.config['UPLOAD_FOLDER'], 'solution_extracted.md')

        with open(question_md_path, 'w', encoding='utf-8') as f:
            f.write(question_markdown)

        with open(solution_md_path, 'w', encoding='utf-8') as f:
            f.write(solution_markdown)

        # Step 3: Parse questions from question paper
        print("Parsing questions...")
        questions_list = extract_questions(question_markdown)

        if not questions_list:
            return jsonify({'error': 'No questions found in the question paper'}), 400

        # Step 4: Match questions with answers from solution
        print("Matching answers...")
        final_output = match_answers(questions_list, solution_markdown)

        if not final_output:
            return jsonify({'error': 'Failed to match questions with answers'}), 400

        # Save final output
        final_output_path = os.path.join(app.config['UPLOAD_FOLDER'], 'final_output.json')
        with open(final_output_path, 'w', encoding='utf-8') as f:
            json.dump(final_output, f, indent=2, ensure_ascii=False)

        # Return results
        return jsonify({
            'success': True,
            'message': f'Successfully processed {len(final_output)} questions',
            'data': final_output
        })

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/grade', methods=['POST'])
def grade_student_answers():
    try:
        # Check if files were uploaded
        if 'student_answers' not in request.files:
            return jsonify({'error': 'Student answer sheet is required'}), 400

        student_file = request.files['student_answers']

        if student_file.filename == '':
            return jsonify({'error': 'Student answer sheet must be selected'}), 400

        # Get final_output.json path (should already exist from /process)
        final_output_path = os.path.join(app.config['UPLOAD_FOLDER'], 'final_output.json')
        if not os.path.exists(final_output_path):
            return jsonify({'error': 'Please process question and solution papers first'}), 400

        # Save uploaded student file
        student_filename = secure_filename(student_file.filename)
        student_path = os.path.join(app.config['UPLOAD_FOLDER'], student_filename)
        student_file.save(student_path)

        # Extract student answers to Markdown
        print("Extracting student answers...")
        student_markdown = extract_pdf_to_markdown(student_path)

        # Save student markdown
        student_md_path = os.path.join(app.config['UPLOAD_FOLDER'], 'student_extracted.md')
        with open(student_md_path, 'w', encoding='utf-8') as f:
            f.write(student_markdown)

        # Load questions with correct answers
        with open(final_output_path, 'r', encoding='utf-8') as f:
            questions_with_answers = json.load(f)

        # Grade the answers
        print("Grading student answers...")
        grading_report = grade_all_answers(questions_with_answers, student_markdown)

        if not grading_report:
            return jsonify({'error': 'Failed to grade student answers'}), 400

        # Save grading report
        grading_report_path = os.path.join(app.config['UPLOAD_FOLDER'], 'grading_report.json')
        with open(grading_report_path, 'w', encoding='utf-8') as f:
            json.dump(grading_report, f, indent=2, ensure_ascii=False)

        # Return results
        return jsonify({
            'success': True,
            'message': f"Graded {grading_report['summary']['total_questions']} questions",
            'data': grading_report
        })

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/test_agent_extraction', methods=['POST'])
def test_agent_extraction():
    """
    Test endpoint for intelligent agent-based extraction.

    This endpoint uses the OpenAI Agent SDK with GPT-5 vision to extract
    student answers with maximum accuracy. The agent evaluates OCR quality
    and automatically falls back to vision extraction when needed.

    Request:
        - student_file: PDF file (multipart/form-data)
        - expected_questions: JSON array of question numbers
          Example: ["Q.1 i)", "Q.1 ii)", "Q.2 a)", "Q.2 b)"]

    Response:
        {
          "success": true,
          "extraction_result": {
            "student_name": "John Doe",
            "first_name": "John",
            "last_name": "Doe",
            "answers": {
              "Q.1 i)": "Paris",
              "Q.1 ii)": "4"
            },
            "metadata": {
              "extraction_method": "vision",
              "markdown_quality_score": 65,
              "missing_from_markdown": ["Q.2 a)"],
              "vision_tool_called": true,
              "processing_time_ms": 4200,
              "issues_detected": ["Question Q.2 a) not found in markdown"]
            }
          }
        }
    """
    try:
        # Validate input
        if 'student_file' not in request.files:
            return jsonify({'error': 'student_file is required'}), 400

        student_file = request.files['student_file']

        if student_file.filename == '':
            return jsonify({'error': 'No file selected'}), 400

        # Get expected questions from form data
        expected_questions_str = request.form.get('expected_questions')
        if not expected_questions_str:
            return jsonify({'error': 'expected_questions is required (JSON array)'}), 400

        try:
            expected_questions = json.loads(expected_questions_str)
            if not isinstance(expected_questions, list):
                return jsonify({'error': 'expected_questions must be a JSON array'}), 400
        except json.JSONDecodeError:
            return jsonify({'error': 'expected_questions must be valid JSON'}), 400

        # Save uploaded file
        filename = secure_filename(student_file.filename)
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], f'test_agent_{filename}')
        student_file.save(file_path)

        print(f"\n{'='*70}")
        print(f"🚀 TEST AGENT EXTRACTION - START")
        print(f"{'='*70}")
        print(f"📄 Input File: {filename}")
        print(f"   File path: {file_path}")
        print(f"   File size: {os.path.getsize(file_path) / 1024:.2f} KB")
        print(f"\n📋 Expected Questions ({len(expected_questions)}):")
        for i, q in enumerate(expected_questions, 1):
            print(f"   {i}. {q}")
        print(f"{'='*70}\n")

        # Step 1: Extract with Marker API (OCR)
        print(f"{'='*70}")
        print(f"[STEP 1/2] MARKER API EXTRACTION (OCR)")
        print(f"{'='*70}")
        print(f"📡 Uploading PDF to Marker API...")
        print(f"   API: https://www.datalab.to/api/v1/marker")
        print(f"   Mode: balanced")
        print(f"   Output: markdown\n")

        import time
        step1_start = time.time()

        student_markdown = extract_pdf_to_markdown(file_path)

        step1_time = int((time.time() - step1_start) * 1000)

        print(f"\n✅ Marker API extraction complete ({step1_time}ms)")
        print(f"   Markdown length: {len(student_markdown)} characters")
        print(f"   Lines: {len(student_markdown.splitlines())}")

        # Save markdown for debugging
        markdown_path = os.path.join(app.config['UPLOAD_FOLDER'], f'test_agent_{filename}_markdown.md')
        with open(markdown_path, 'w', encoding='utf-8') as f:
            f.write(student_markdown)
        print(f"   💾 Saved to: {markdown_path}")

        print(f"\n📄 Markdown Preview (first 300 chars):")
        print(f"{'-'*70}")
        preview = student_markdown[:300] + "..." if len(student_markdown) > 300 else student_markdown
        print(preview)
        print(f"{'-'*70}\n")

        # Step 2: Run intelligent agent
        print(f"{'='*70}")
        print(f"[STEP 2/2] INTELLIGENT AGENT PROCESSING")
        print(f"{'='*70}")
        print(f"🤖 Initializing extraction agent...")
        print(f"   Agent: Student Answer Extraction Agent")
        print(f"   SDK: OpenAI Agent SDK")
        print(f"   Model: gpt-5.2")
        print(f"   Tools: [extract_with_vision]")
        print(f"   Quality threshold: < 75 → trigger vision\n")

        from Agent.extraction_agent import extract_student_answers_with_agent_sync

        step2_start = time.time()

        extraction_result = extract_student_answers_with_agent_sync(
            pdf_path=file_path,
            markdown=student_markdown,
            expected_questions=expected_questions
        )

        step2_time = int((time.time() - step2_start) * 1000)
        total_time = step1_time + step2_time

        print(f"{'='*70}")
        print(f"✅ EXTRACTION COMPLETE - SUCCESS")
        print(f"{'='*70}")
        print(f"⏱️  Timing Summary:")
        print(f"   Step 1 (Marker API): {step1_time}ms")
        print(f"   Step 2 (Agent): {step2_time}ms")
        print(f"   Total: {total_time}ms")
        print(f"{'='*70}\n")

        # Return result
        return jsonify({
            'success': True,
            'extraction_result': extraction_result.model_dump(),
            'debug_files': {
                'pdf': file_path,
                'markdown': markdown_path
            }
        })

    except Exception as e:
        print(f"\n❌ Error in test_agent_extraction: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(debug=True, port=5000)