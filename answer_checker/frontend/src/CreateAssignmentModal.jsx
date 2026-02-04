import { useState } from 'react';
import { assignmentAPI } from './api';

export default function CreateAssignmentModal({ isOpen, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    assignment_name: '',
    class_section: '',
  });
  const [questionPaper, setQuestionPaper] = useState(null);
  const [solutionPaper, setSolutionPaper] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!questionPaper || !solutionPaper) {
      setError('Both question paper and solution paper are required');
      return;
    }

    setLoading(true);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('assignment_name', formData.assignment_name);
      formDataToSend.append('class_section', formData.class_section);
      formDataToSend.append('question_paper', questionPaper);
      formDataToSend.append('solution_paper', solutionPaper);

      const result = await assignmentAPI.createAssignment(formDataToSend);

      if (result.success) {
        onSuccess(result.assignment);
        onClose();
        setFormData({ assignment_name: '', class_section: '' });
        setQuestionPaper(null);
        setSolutionPaper(null);
      } else {
        setError(result.error || 'Failed to create assignment');
      }
    } catch (err) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Create Assignment</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Assignment Name
            </label>
            <input
              type="text"
              value={formData.assignment_name}
              onChange={(e) => setFormData({ ...formData, assignment_name: e.target.value })}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., Quiz -1"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Class/Section
            </label>
            <input
              type="text"
              value={formData.class_section}
              onChange={(e) => setFormData({ ...formData, class_section: e.target.value })}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., 10-A"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Question Paper (PDF)
            </label>
            <input
              type="file"
              onChange={(e) => setQuestionPaper(e.target.files[0])}
              accept=".pdf,.doc,.docx"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Solution Paper (PDF)
            </label>
            <input
              type="file"
              onChange={(e) => setSolutionPaper(e.target.files[0])}
              accept=".pdf,.doc,.docx"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 disabled:bg-gray-400"
            >
              {loading ? 'Creating...' : 'Create Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
