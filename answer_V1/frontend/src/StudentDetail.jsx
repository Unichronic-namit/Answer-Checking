import { useState, useEffect } from 'react';
import { assignmentAPI } from './api';

export default function StudentDetail({ assignmentId, studentName, onClose }) {
  const [studentData, setStudentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadStudentDetail();
  }, [assignmentId, studentName]);

  const loadStudentDetail = async () => {
    try {
      setLoading(true);
      const response = await fetch(`http://localhost:5000/student_detail/${assignmentId}/${studentName}`);
      const data = await response.json();

      if (data.success) {
        setStudentData(data);
      } else {
        setError(data.error || 'Failed to load student details');
      }
    } catch (err) {
      setError('Error loading student details');
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score, maxScore) => {
    const percentage = (score / maxScore) * 100;
    if (percentage >= 80) return 'text-green-600';
    if (percentage >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="flex-1 flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-2 hover:bg-gray-100 rounded"
            title="Back to student list"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">
              {studentData?.first_name && studentData?.last_name
                ? `${studentData.first_name} ${studentData.last_name}`
                : studentName}
            </h2>
            {studentData?.grading_report && (
              <p className="text-sm text-gray-600 mt-1">
                Score: {studentData.grading_report.summary.total_score} / {studentData.grading_report.summary.total_marks}
                ({studentData.grading_report.summary.percentage.toFixed(1)}%)
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-8">
          {loading ? (
            <div className="text-center py-12">
              <div className="text-gray-500">Loading student details...</div>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <div className="text-red-500">{error}</div>
            </div>
          ) : studentData?.error ? (
            <div className="text-center py-12">
              <div className="text-red-500">Error: {studentData.error}</div>
            </div>
          ) : studentData?.grading_report ? (
            <div className="space-y-6">
              {(studentData?.grading_report?.graded_questions || [])?.map((question, index) => (
                <div key={index} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  {/* Question Header */}
                  <div className="flex items-start justify-between px-6 py-4 bg-gray-50 border-b border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Question {question.question_number}
                    </h3>
                    <div className={`text-lg font-bold ${getScoreColor(question.score, question.max_points)}`}>
                      {question.score} / {question.max_points}
                    </div>
                  </div>

                  {/* Split Layout: Left = Q&A, Right = Analysis */}
                  <div className="grid grid-cols-2 gap-6 p-6">
                    {/* Left Column: Question, Model Answer, Student Answer */}
                    <div className="space-y-4">
                      {/* Question Text */}
                      <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">Question:</div>
                        <div className="bg-blue-50 p-4 rounded-lg text-gray-900 whitespace-pre-wrap">
                          {question.question_text}
                        </div>
                      </div>

                      {/* Model Answer */}
                      <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">Model Answer:</div>
                        <div className="bg-green-50 p-4 rounded-lg text-gray-900 whitespace-pre-wrap">
                          {question.correct_answer}
                        </div>
                      </div>

                      {/* Student Answer */}
                      <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">Student's Answer:</div>
                        <div className="bg-gray-50 p-4 rounded-lg text-gray-900 whitespace-pre-wrap">
                          {question.student_answer || 'No answer provided'}
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Analysis & Feedback */}
                    <div className="space-y-4">
                      {/* Analysis/Feedback */}
                      <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">Analysis & Feedback:</div>
                        <div className="bg-yellow-50 p-4 rounded-lg">
                          <p className="text-gray-900 whitespace-pre-wrap">{question.feedback}</p>
                        </div>
                      </div>

                      {/* Strengths */}
                      {question.strengths && question.strengths.length > 0 && (
                        <div>
                          <div className="text-sm font-medium text-green-700 mb-2">Strengths:</div>
                          <ul className="list-disc list-inside text-sm text-gray-700 space-y-1 bg-green-50 p-4 rounded-lg">
                            {question.strengths.map((strength, i) => (
                              <li key={i}>{strength}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Areas for Improvement */}
                      {question.improvements && question.improvements.length > 0 && (
                        <div>
                          <div className="text-sm font-medium text-orange-700 mb-2">Areas for Improvement:</div>
                          <ul className="list-disc list-inside text-sm text-gray-700 space-y-1 bg-orange-50 p-4 rounded-lg">
                            {question.improvements.map((improvement, i) => (
                              <li key={i}>{improvement}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {/* Summary */}
              {studentData?.grading_report?.summary && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Summary</h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <div className="text-sm text-gray-600">Total Questions</div>
                      <div className="text-2xl font-bold text-gray-900">
                        {studentData.grading_report.summary.total_questions}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Total Score</div>
                      <div className="text-2xl font-bold text-gray-900">
                        {studentData.grading_report.summary.total_score} / {studentData.grading_report.summary.total_marks}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Percentage</div>
                      <div className={`text-2xl font-bold ${getScoreColor(
                        studentData.grading_report.summary.total_score,
                        studentData.grading_report.summary.total_marks
                      )}`}>
                        {studentData.grading_report.summary.percentage.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="text-gray-500">No grading data available for this student</div>
              <pre className="text-xs mt-4 text-left bg-gray-50 p-4 rounded overflow-auto">
                {JSON.stringify(studentData, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
  );
}
