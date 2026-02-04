import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import os


def export_to_excel(grading_results, class_stats, assignment_name, output_path):
    """
    Export grading results to Excel with multiple sheets.

    Args:
        grading_results (list): List of student grading results
        class_stats (dict): Class statistics
        assignment_name (str): Name of the assignment
        output_path (str): Path to save Excel file

    Returns:
        str: Path to the created Excel file
    """

    # Create workbook
    wb = Workbook()

    # Remove default sheet
    wb.remove(wb.active)

    # Sheet 1: Class Summary
    create_summary_sheet(wb, class_stats, assignment_name)

    # Sheet 2: Student Scores
    create_scores_sheet(wb, grading_results)

    # Sheet 3: Detailed Results
    create_detailed_sheet(wb, grading_results)

    # Save workbook
    wb.save(output_path)
    return output_path


def create_summary_sheet(wb, class_stats, assignment_name):
    """Create class summary sheet"""
    ws = wb.create_sheet("Class Summary", 0)

    # Title
    ws['A1'] = assignment_name
    ws['A1'].font = Font(size=16, bold=True)
    ws['A1'].fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    ws['A1'].font = Font(size=16, bold=True, color="FFFFFF")
    ws.merge_cells('A1:B1')

    # Statistics
    row = 3
    stats_data = [
        ('Total Students', class_stats.get('total_students', 0)),
        ('Successfully Graded', class_stats.get('graded_students', 0)),
        ('Failed to Grade', class_stats.get('failed_students', 0)),
        ('', ''),
        ('Class Average', f"{class_stats.get('average_percentage', 0)}%"),
        ('Median Score', f"{class_stats.get('median_percentage', 0)}%"),
        ('', ''),
    ]

    if class_stats.get('highest_score'):
        stats_data.append(('Highest Score', f"{class_stats['highest_score']['student']} - {class_stats['highest_score']['percentage']}%"))

    if class_stats.get('lowest_score'):
        stats_data.append(('Lowest Score', f"{class_stats['lowest_score']['student']} - {class_stats['lowest_score']['percentage']}%"))

    for label, value in stats_data:
        ws[f'A{row}'] = label
        ws[f'B{row}'] = value
        ws[f'A{row}'].font = Font(bold=True)
        row += 1

    # Grade Distribution
    row += 2
    ws[f'A{row}'] = 'Grade Distribution'
    ws[f'A{row}'].font = Font(size=14, bold=True)
    row += 1

    ws[f'A{row}'] = 'Grade'
    ws[f'B{row}'] = 'Count'
    ws[f'A{row}'].font = Font(bold=True)
    ws[f'B{row}'].font = Font(bold=True)
    row += 1

    grade_dist = class_stats.get('grade_distribution', {})
    for grade in ['A', 'B', 'C', 'D', 'F']:
        ws[f'A{row}'] = grade
        ws[f'B{row}'] = grade_dist.get(grade, 0)
        row += 1

    # Column widths
    ws.column_dimensions['A'].width = 25
    ws.column_dimensions['B'].width = 30


def create_scores_sheet(wb, grading_results):
    """Create student scores sheet"""
    ws = wb.create_sheet("Student Scores", 1)

    # Headers
    headers = ['Student Name', 'Total Score', 'Max Score', 'Percentage', 'Grade']
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
        cell.alignment = Alignment(horizontal="center")

    # Data rows
    row = 2
    for result in grading_results:
        if 'error' in result:
            ws.cell(row=row, column=1, value=result['student_name'])
            ws.cell(row=row, column=2, value='ERROR')
            ws.cell(row=row, column=3, value=result.get('error', 'Unknown error'))
            # Highlight error row
            for col in range(1, 6):
                ws.cell(row=row, column=col).fill = PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")
        else:
            summary = result['grading_report']['summary']
            ws.cell(row=row, column=1, value=result['student_name'])
            ws.cell(row=row, column=2, value=summary['total_score'])
            ws.cell(row=row, column=3, value=summary['max_score'])
            ws.cell(row=row, column=4, value=f"{summary['percentage']}%")
            ws.cell(row=row, column=5, value=summary['grade'])

            # Color code by grade
            grade = summary['grade']
            color = {
                'A': 'C6EFCE',  # Green
                'B': 'D9EAD3',  # Light green
                'C': 'FFF2CC',  # Yellow
                'D': 'FFE699',  # Orange
                'F': 'FFC7CE'   # Red
            }.get(grade, 'FFFFFF')

            for col in range(1, 6):
                ws.cell(row=row, column=col).fill = PatternFill(start_color=color, end_color=color, fill_type="solid")

        row += 1

    # Auto-fit columns
    for col in range(1, 6):
        ws.column_dimensions[get_column_letter(col)].width = 20

    # Sort by percentage (descending)
    # Note: This would require reading back and re-writing, skipping for simplicity


def create_detailed_sheet(wb, grading_results):
    """Create detailed results sheet with question-by-question breakdown"""
    ws = wb.create_sheet("Detailed Results", 2)

    # Headers
    headers = ['Student Name', 'Question', 'Score', 'Percentage', 'Partial Credit Level', 'Feedback']
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")

    # Data rows
    row = 2
    for result in grading_results:
        if 'error' not in result:
            student_name = result['student_name']
            graded_questions = result['grading_report']['graded_questions']

            for question in graded_questions:
                ws.cell(row=row, column=1, value=student_name)
                ws.cell(row=row, column=2, value=f"Q{question['question_number']}")

                # Score with max points
                max_points = question.get('max_points', 10)
                ws.cell(row=row, column=3, value=f"{question['score']}/{max_points}")
                ws.cell(row=row, column=4, value=f"{question['percentage']}%")

                # Partial credit level if available
                partial_credit_level = question.get('partial_credit_level', '')
                ws.cell(row=row, column=5, value=partial_credit_level)

                ws.cell(row=row, column=6, value=question.get('feedback', ''))

                # Color code by percentage
                percentage = question['percentage']
                if percentage >= 90:
                    color = 'C6EFCE'  # Green
                elif percentage >= 70:
                    color = 'FFF2CC'  # Yellow
                else:
                    color = 'FFC7CE'  # Red

                for col in range(1, 7):
                    ws.cell(row=row, column=col).fill = PatternFill(start_color=color, end_color=color, fill_type="solid")

                row += 1

                # Add rubric breakdown if available
                if question.get('rubric_breakdown'):
                    for criterion in question['rubric_breakdown']:
                        ws.cell(row=row, column=2, value=f"  └─ {criterion['criterion']}")
                        ws.cell(row=row, column=3, value=f"{criterion['points_earned']}/{criterion['points_possible']}")
                        ws.cell(row=row, column=6, value=criterion.get('notes', ''))

                        # Light gray background for rubric details
                        for col in range(1, 7):
                            ws.cell(row=row, column=col).fill = PatternFill(start_color="F2F2F2", end_color="F2F2F2", fill_type="solid")
                            ws.cell(row=row, column=col).font = Font(italic=True, size=9)

                        row += 1

    # Auto-fit columns
    ws.column_dimensions['A'].width = 20
    ws.column_dimensions['B'].width = 25
    ws.column_dimensions['C'].width = 15
    ws.column_dimensions['D'].width = 15
    ws.column_dimensions['E'].width = 20
    ws.column_dimensions['F'].width = 60


def export_simple_csv(grading_results, output_path):
    """
    Simple CSV export as alternative.

    Args:
        grading_results (list): List of student grading results
        output_path (str): Path to save CSV file
    """
    data = []
    for result in grading_results:
        if 'error' not in result:
            summary = result['grading_report']['summary']
            data.append({
                'Student Name': result['student_name'],
                'Total Score': summary['total_score'],
                'Max Score': summary['max_score'],
                'Percentage': summary['percentage'],
                'Grade': summary['grade']
            })
        else:
            data.append({
                'Student Name': result['student_name'],
                'Total Score': 'ERROR',
                'Max Score': '',
                'Percentage': '',
                'Grade': result.get('error', 'Unknown error')
            })

    df = pd.DataFrame(data)
    df.to_csv(output_path, index=False)
    return output_path
