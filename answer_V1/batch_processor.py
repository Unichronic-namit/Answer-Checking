import os
import json
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from grade_answers import grade_all_answers, extract_student_answers
from threading import Lock

# Global progress tracking
progress_data = {
    'total': 0,
    'completed': 0,
    'current': [],
    'results': [],
    'errors': []
}
progress_lock = Lock()


def update_progress(student_name, status, result=None, error=None):
    """Thread-safe progress update"""
    with progress_lock:
        if status == 'processing':
            progress_data['current'].append(student_name)
        elif status == 'completed':
            progress_data['completed'] += 1
            if student_name in progress_data['current']:
                progress_data['current'].remove(student_name)
            if result:
                progress_data['results'].append(result)
        elif status == 'error':
            progress_data['completed'] += 1
            if student_name in progress_data['current']:
                progress_data['current'].remove(student_name)
            progress_data['errors'].append({
                'student': student_name,
                'error': str(error)
            })


def get_progress():
    """Get current progress (thread-safe)"""
    with progress_lock:
        return {
            'total': progress_data['total'],
            'completed': progress_data['completed'],
            'percentage': round((progress_data['completed'] / progress_data['total'] * 100), 2) if progress_data['total'] > 0 else 0,
            'current': progress_data['current'].copy(),
            'errors': progress_data['errors'].copy()
        }


def reset_progress(total):
    """Reset progress tracking"""
    with progress_lock:
        progress_data['total'] = total
        progress_data['completed'] = 0
        progress_data['current'] = []
        progress_data['results'] = []
        progress_data['errors'] = []


def parse_name_from_filename(filename):
    """Parse first and last name from filename (e.g., 'John_Doe.pdf' -> 'John', 'Doe')"""
    # Remove extension
    name_part = os.path.splitext(filename)[0]

    # Replace underscores and hyphens with spaces
    name_part = name_part.replace('_', ' ').replace('-', ' ')

    # Split into parts
    parts = name_part.strip().split()

    if len(parts) >= 2:
        # Assume first part is first name, last part is last name
        first_name = parts[0]
        last_name = parts[-1]
        full_name = ' '.join(parts)
    elif len(parts) == 1:
        # Only one name provided
        first_name = parts[0]
        last_name = ""
        full_name = parts[0]
    else:
        # No name found
        first_name = ""
        last_name = ""
        full_name = filename

    return full_name, first_name, last_name


def grade_single_student(student_file, student_name, questions_with_answers, extract_pdf_to_markdown_func, grading_config=None, save_markdown_callback=None):
    """Grade a single student's answers"""
    try:
        update_progress(student_name, 'processing')

        # Extract student markdown
        print(f"Processing {student_name}...")
        student_markdown = extract_pdf_to_markdown_func(student_file)

        # Save student markdown if callback provided
        if save_markdown_callback:
            save_markdown_callback(student_name, student_markdown)

        # Grade the answers (this will extract name from document)
        grading_report = grade_all_answers(questions_with_answers, student_markdown, grading_config)

        if not grading_report:
            raise Exception("Failed to grade answers")

        # Get student info from AI extraction
        extracted_info = grading_report.get('student_info', {})
        extracted_name = extracted_info.get('student_name')
        extracted_first = extracted_info.get('first_name')
        extracted_last = extracted_info.get('last_name')

        # Fall back to filename if AI couldn't extract name
        if not extracted_name or not extracted_first or not extracted_last:
            print(f"  → Name not found in document, using filename: {student_name}")
            filename_full, filename_first, filename_last = parse_name_from_filename(student_name)

            final_name = extracted_name or filename_full
            final_first = extracted_first or filename_first
            final_last = extracted_last or filename_last
        else:
            print(f"  → Name extracted from document: {extracted_first} {extracted_last}")
            final_name = extracted_name
            final_first = extracted_first
            final_last = extracted_last

        # Add student info to result
        result = {
            'student_name': final_name,
            'first_name': final_first,
            'last_name': final_last,
            'grading_report': grading_report,
            'student_markdown': student_markdown  # Include markdown in result
        }

        update_progress(student_name, 'completed', result)
        print(f"✓ Completed {final_first} {final_last}: {grading_report['summary']['percentage']}%")

        return result

    except Exception as e:
        print(f"✗ Error grading {student_name}: {e}")
        update_progress(student_name, 'error', error=e)
        import traceback
        traceback.print_exc()
        return {
            'student_name': student_name,
            'error': str(e)
        }


def grade_students_parallel(student_files, questions_with_answers, extract_pdf_to_markdown_func, max_workers=10, grading_config=None, save_markdown_callback=None):
    """
    Grade multiple students in parallel.

    Args:
        student_files (list): List of tuples (file_path, student_name)
        questions_with_answers (list): Questions with correct answers
        extract_pdf_to_markdown_func: Function to extract markdown from PDF
        max_workers (int): Number of parallel workers (default: 10)
        grading_config (dict): Optional grading configuration with rubrics and partial credit
        save_markdown_callback (callable): Optional callback to save student markdown

    Returns:
        list: List of grading results
    """
    # Reset progress
    reset_progress(len(student_files))

    results = []

    # Use ThreadPoolExecutor for parallel processing
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all tasks
        future_to_student = {
            executor.submit(
                grade_single_student,
                student_file,
                student_name,
                questions_with_answers,
                extract_pdf_to_markdown_func,
                grading_config,
                save_markdown_callback
            ): student_name
            for student_file, student_name in student_files
        }

        # Process results as they complete
        for future in as_completed(future_to_student):
            student_name = future_to_student[future]
            try:
                result = future.result()
                results.append(result)
            except Exception as e:
                print(f"Exception for {student_name}: {e}")
                results.append({
                    'student_name': student_name,
                    'error': str(e)
                })

    return results


def calculate_class_statistics(grading_results):
    """Calculate class-wide statistics from grading results"""

    valid_results = [r for r in grading_results if 'error' not in r]

    if not valid_results:
        return {
            'total_students': len(grading_results),
            'graded_students': 0,
            'failed_students': len(grading_results),
            'average_percentage': 0,
            'median_percentage': 0,
            'highest_score': None,
            'lowest_score': None,
            'grade_distribution': {}
        }

    percentages = [r['grading_report']['summary']['percentage'] for r in valid_results]
    grades = [r['grading_report']['summary']['grade'] for r in valid_results]

    # Sort percentages for median
    sorted_percentages = sorted(percentages)
    median_idx = len(sorted_percentages) // 2
    median = sorted_percentages[median_idx] if sorted_percentages else 0

    # Find highest and lowest
    highest_idx = percentages.index(max(percentages)) if percentages else 0
    lowest_idx = percentages.index(min(percentages)) if percentages else 0

    # Grade distribution
    grade_dist = {}
    for grade in ['A', 'B', 'C', 'D', 'F']:
        grade_dist[grade] = grades.count(grade)

    return {
        'total_students': len(grading_results),
        'graded_students': len(valid_results),
        'failed_students': len(grading_results) - len(valid_results),
        'average_percentage': round(sum(percentages) / len(percentages), 2) if percentages else 0,
        'median_percentage': round(median, 2),
        'highest_score': {
            'student': valid_results[highest_idx]['student_name'],
            'percentage': percentages[highest_idx]
        } if valid_results else None,
        'lowest_score': {
            'student': valid_results[lowest_idx]['student_name'],
            'percentage': percentages[lowest_idx]
        } if valid_results else None,
        'grade_distribution': grade_dist
    }
