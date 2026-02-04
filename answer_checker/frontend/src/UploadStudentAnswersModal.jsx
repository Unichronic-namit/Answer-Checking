import { useState } from 'react';
import { assignmentAPI } from './api';

export default function UploadStudentAnswersModal({ isOpen, assignment, onClose, onSuccess }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setProgress('');

    if (files.length === 0) {
      setError('Please select at least one student answer file');
      return;
    }

    setLoading(true);
    setProgress(`Uploading ${files.length} student answer sheets...`);

    try {
      const result = await assignmentAPI.uploadStudentAnswers(assignment.assignment_id, files);

      if (result.success) {
        setProgress(`Successfully graded ${result.class_stats.graded_students} out of ${files.length} students!`);
        setTimeout(() => {
          onSuccess();
          onClose();
          setFiles([]);
          setProgress('');
        }, 2000);
      } else {
        setError(result.error || 'Failed to upload and grade student answers');
      }
    } catch (err) {
      setError(err.message || 'An error occurred while grading');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Upload Student Answers</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
            disabled={loading}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="text-sm text-gray-600 mb-4">
          Upload student answer sheets for <strong>{assignment?.assignment_name}</strong>.
          Each file should be named with the student's name (e.g., "John_Doe.pdf").
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
            {error}
          </div>
        )}

        {progress && (
          <div className="mb-4 p-4 bg-blue-100 border border-blue-400 text-blue-700 rounded">
            <div className="flex items-center gap-3">
              {loading && (
                <div className="flex-shrink-0">
                  <svg className="w-12 h-12 animate-bounce" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                    {/* Paper */}
                    <rect x="12" y="8" width="36" height="48" rx="2" fill="white" stroke="#2563eb" strokeWidth="2"/>
                    {/* Lines on paper */}
                    <line x1="18" y1="18" x2="42" y2="18" stroke="#93c5fd" strokeWidth="1.5"/>
                    <line x1="18" y1="24" x2="42" y2="24" stroke="#93c5fd" strokeWidth="1.5"/>
                    <line x1="18" y1="30" x2="38" y2="30" stroke="#93c5fd" strokeWidth="1.5"/>
                    {/* A+ Grade */}
                    <text x="24" y="46" fill="#16a34a" fontSize="14" fontWeight="bold" fontFamily="Arial">A+</text>
                    {/* Pencil */}
                    <g className="origin-center animate-pulse">
                      <line x1="44" y1="14" x2="52" y2="6" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round"/>
                      <polygon points="52,6 54,4 56,6 54,8" fill="#374151"/>
                      <line x1="44" y1="14" x2="46" y2="12" stroke="#fbbf24" strokeWidth="1.5"/>
                    </g>
                  </svg>
                </div>
              )}
              <div className="flex-1">
                {progress}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Student Answer Sheets (PDF/DOCX)
            </label>
            <input
              type="file"
              onChange={handleFileChange}
              accept=".pdf,.doc,.docx"
              multiple
              required
              disabled={loading}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {files.length > 0 && (
              <p className="text-sm text-gray-500 mt-2">
                {files.length} file{files.length !== 1 ? 's' : ''} selected
              </p>
            )}
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:bg-gray-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 disabled:bg-gray-400"
            >
              {loading ? 'Grading...' : 'Upload & Grade'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
