import { useState, useEffect } from 'react';
import { assignmentAPI } from './api';
import StudentDetail from './StudentDetail';
import UploadStudentAnswersModal from './UploadStudentAnswersModal';
import GradingConfigTab from './GradingConfigTab';

export default function AssignmentDetail({ assignment, onClose }) {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  useEffect(() => {
    loadResults();
  }, [assignment.assignment_id]);

  const loadResults = async () => {
    try {
      setLoading(true);
      const result = await assignmentAPI.getAssignmentResults(assignment.assignment_id);
      if (result.success) {
        setResults(result.results);
      } else {
        setError('No grading results found');
      }
    } catch (err) {
      setError('Failed to load results');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // If a student is selected, show student detail page
  if (selectedStudent) {
    return (
      <StudentDetail
        assignmentId={assignment.assignment_id}
        studentName={selectedStudent}
        onClose={() => setSelectedStudent(null)}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-2 hover:bg-gray-100 rounded"
            title="Back to assignments"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">{assignment.assignment_name}</h2>
            <p className="text-sm text-gray-600 mt-1">Class {assignment.class_section} • Created {formatDate(assignment.created_at)}</p>
          </div>
        </div>
        <div>
          <button
            onClick={() => setShowUploadModal(true)}
            className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Upload Student Answers
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 px-8">
        <div className="flex gap-4">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-3 px-4 border-b-2 font-medium text-sm ${
                activeTab === 'overview'
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('grading')}
              className={`py-3 px-4 border-b-2 font-medium text-sm ${
                activeTab === 'grading'
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Grading Configuration
            </button>
            <button
              onClick={() => setActiveTab('students')}
              className={`py-3 px-4 border-b-2 font-medium text-sm ${
                activeTab === 'students'
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Student Results
            </button>
          </div>
        </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-8">
          {/* Grading Configuration Tab - loads independently */}
          {activeTab === 'grading' && (
            <GradingConfigTab assignment={assignment} />
          )}

          {/* Overview and Student Results tabs - need grading results */}
          {activeTab !== 'grading' && (
            <>
              {loading ? (
                <div className="text-center py-12">
                  <div className="text-gray-500">Loading results...</div>
                </div>
              ) : error ? (
                <div className="text-center py-12">
                  <div className="text-red-500">{error}</div>
                  <p className="text-sm text-gray-500 mt-2">Upload student answers to see grading results</p>
                </div>
              ) : (
                <>
                  {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Stats Cards */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <div className="text-sm text-blue-600 font-medium">Total Questions</div>
                      <div className="text-2xl font-bold text-blue-900 mt-1">{assignment.num_questions}</div>
                    </div>
                    <div className="bg-green-50 p-4 rounded-lg">
                      <div className="text-sm text-green-600 font-medium">Students Graded</div>
                      <div className="text-2xl font-bold text-green-900 mt-1">{assignment.students_graded}</div>
                    </div>
                    <div className="bg-purple-50 p-4 rounded-lg">
                      <div className="text-sm text-purple-600 font-medium">Class Average</div>
                      <div className="text-2xl font-bold text-purple-900 mt-1">
                        {assignment.class_average ? `${assignment.class_average.toFixed(1)}%` : 'N/A'}
                      </div>
                    </div>
                    <div className="bg-orange-50 p-4 rounded-lg">
                      <div className="text-sm text-orange-600 font-medium">Status</div>
                      <div className="text-xl font-bold text-orange-900 mt-1 capitalize">{assignment.status}</div>
                    </div>
                  </div>

                  {/* Class Statistics */}
                  {results?.class_statistics && (
                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">Class Statistics</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <div className="text-sm text-gray-600">Total Students</div>
                          <div className="text-xl font-semibold text-gray-900">{results.class_statistics.total_students || 0}</div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Successfully Graded</div>
                          <div className="text-xl font-semibold text-gray-900">{results.class_statistics.graded_students || 0}</div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Average Score</div>
                          <div className="text-xl font-semibold text-gray-900">
                            {typeof results.class_statistics.average_score === 'number' ? results.class_statistics.average_score.toFixed(1) : '0'} / {results.class_statistics.total_marks || 0}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Average Percentage</div>
                          <div className="text-xl font-semibold text-gray-900">
                            {typeof results.class_statistics.average_percentage === 'number' ? results.class_statistics.average_percentage.toFixed(1) : '0'}%
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Highest Score</div>
                          <div className="text-xl font-semibold text-green-600">
                            {typeof results.class_statistics.highest_score === 'number' ? results.class_statistics.highest_score : '0'} / {results.class_statistics.total_marks || 0}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Lowest Score</div>
                          <div className="text-xl font-semibold text-red-600">
                            {typeof results.class_statistics.lowest_score === 'number' ? results.class_statistics.lowest_score : '0'} / {results.class_statistics.total_marks || 0}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'students' && (
                <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          First Name
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Last Name
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Score
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Percentage
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {results?.student_results?.map((student, index) => (
                        <tr
                          key={index}
                          onClick={() => !student.error && setSelectedStudent(student.student_name)}
                          className="hover:bg-gray-50 cursor-pointer"
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="font-medium text-gray-900">
                              {student.first_name || '-'}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="font-medium text-gray-900 flex items-center gap-2">
                              {student.last_name || '-'}
                              {!student.error && (
                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {student.error ? (
                              <span className="text-red-600">Error</span>
                            ) : (
                              <span className="text-gray-900">
                                {student.grading_report?.summary?.total_score || 0} / {student.grading_report?.summary?.total_marks || 0}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {student.error ? (
                              <span className="text-red-600">-</span>
                            ) : (
                              <div className="flex items-center">
                                <div className="text-gray-900 font-medium">
                                  {typeof student.grading_report?.summary?.percentage === 'number'
                                    ? student.grading_report.summary.percentage.toFixed(1)
                                    : '0'}%
                                </div>
                                <div className="ml-2 w-24 bg-gray-200 rounded-full h-2">
                                  <div
                                    className="bg-blue-600 h-2 rounded-full"
                                    style={{ width: `${typeof student.grading_report?.summary?.percentage === 'number' ? student.grading_report.summary.percentage : 0}%` }}
                                  ></div>
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {student.error ? (
                              <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                                Failed
                              </span>
                            ) : (
                              <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                                Graded
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
                </>
              )}
            </>
          )}
      </div>

      {/* Upload Student Answers Modal */}
      <UploadStudentAnswersModal
        isOpen={showUploadModal}
        assignment={assignment}
        onClose={() => setShowUploadModal(false)}
        onSuccess={() => {
          setShowUploadModal(false);
          loadResults(); // Reload results after successful upload
        }}
      />
    </div>
  );
}
