import { useState, useEffect } from 'react';
import { assignmentAPI } from './api';

export default function GradingConfigModal({ isOpen, assignment, onClose, onSuccess }) {
  const [questions, setQuestions] = useState([]);
  const [gradingConfig, setGradingConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && assignment) {
      loadQuestions();
    }
  }, [isOpen, assignment]);

  const loadQuestions = async () => {
    try {
      setLoading(true);

      // Load grading config which now includes questions with answers
      const configResult = await assignmentAPI.getGradingConfig(assignment.assignment_id);

      if (configResult.success && configResult.questions) {
        setQuestions(configResult.questions);

        // Initialize grading config with default values
        const defaultConfig = {};
        configResult.questions.forEach(q => {
          defaultConfig[q.question_number] = {
            max_points: q.max_points || 10,
            rubric: '',
            partial_credit_levels: [
              { percentage: 100, description: 'Complete and correct answer' },
              { percentage: 75, description: 'Mostly correct with minor errors' },
              { percentage: 50, description: 'Partially correct' },
              { percentage: 25, description: 'Attempted but largely incorrect' },
              { percentage: 0, description: 'No answer or completely incorrect' }
            ]
          };
        });

        // Merge with existing configuration if available
        if (configResult.success && configResult.grading_config) {
          const savedConfig = configResult.grading_config;

          // Merge saved config with defaults
          Object.keys(defaultConfig).forEach(questionNum => {
            if (savedConfig[questionNum]) {
              defaultConfig[questionNum] = {
                ...defaultConfig[questionNum],
                ...savedConfig[questionNum]
              };
            }
          });
        }

        setGradingConfig(defaultConfig);
      } else {
        setError('Failed to load questions');
      }
    } catch (err) {
      setError('Error loading questions');
    } finally {
      setLoading(false);
    }
  };

  const updateQuestionConfig = (questionNumber, field, value) => {
    setGradingConfig(prev => ({
      ...prev,
      [questionNumber]: {
        ...prev[questionNumber],
        [field]: value
      }
    }));
  };

  const updatePartialCreditLevel = (questionNumber, levelIndex, field, value) => {
    setGradingConfig(prev => ({
      ...prev,
      [questionNumber]: {
        ...prev[questionNumber],
        partial_credit_levels: prev[questionNumber].partial_credit_levels.map((level, idx) =>
          idx === levelIndex ? { ...level, [field]: value } : level
        )
      }
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');

      const result = await assignmentAPI.configureGrading(assignment.assignment_id, gradingConfig);

      if (result.success) {
        onSuccess();
        onClose();
      } else {
        setError(result.error || 'Failed to save grading configuration');
      }
    } catch (err) {
      setError('Error saving configuration');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">Configure Grading</h2>
            <p className="text-sm text-gray-600 mt-1">{assignment?.assignment_name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-2"
            disabled={saving}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="text-gray-500">Loading questions...</div>
            </div>
          ) : error ? (
            <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
              {error}
            </div>
          ) : (
            <div className="space-y-6">
              {questions.map((question) => (
                <div key={question.question_number} className="bg-gray-50 border border-gray-200 rounded-lg p-6">
                  <div className="flex items-start justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Question {question.question_number}
                    </h3>
                    <div className="flex items-center gap-2">
                      <label className="text-sm font-medium text-gray-700">Max Points:</label>
                      <input
                        type="number"
                        min="1"
                        value={gradingConfig[question.question_number]?.max_points || 10}
                        onChange={(e) => updateQuestionConfig(question.question_number, 'max_points', parseInt(e.target.value))}
                        className="w-20 px-2 py-1 border border-gray-300 rounded-md"
                      />
                    </div>
                  </div>

                  <div className="mb-4 space-y-3">
                    <div className="text-sm text-gray-700 bg-blue-50 p-3 rounded">
                      <strong>Question:</strong> {question.question_text}
                    </div>
                    {question.correct_answer && (
                      <div className="text-sm text-gray-700 bg-green-50 p-3 rounded border border-green-200">
                        <strong className="text-green-800">Model Solution:</strong>
                        <div className="mt-1 text-gray-800 whitespace-pre-wrap">{question.correct_answer}</div>
                      </div>
                    )}
                    {question.context && (
                      <div className="text-xs text-gray-600 bg-gray-100 p-2 rounded">
                        <strong>Context:</strong> {question.context}
                      </div>
                    )}
                  </div>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Grading Rubric (Optional)
                    </label>
                    <textarea
                      value={gradingConfig[question.question_number]?.rubric || ''}
                      onChange={(e) => updateQuestionConfig(question.question_number, 'rubric', e.target.value)}
                      placeholder="Enter specific criteria for grading this question..."
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Partial Credit Levels
                    </label>
                    <div className="space-y-2">
                      {gradingConfig[question.question_number]?.partial_credit_levels?.map((level, idx) => (
                        <div key={idx} className="flex items-center gap-2 bg-white p-2 rounded border border-gray-200">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={level.percentage}
                            onChange={(e) => updatePartialCreditLevel(question.question_number, idx, 'percentage', parseInt(e.target.value))}
                            className="w-16 px-2 py-1 border border-gray-300 rounded text-sm"
                          />
                          <span className="text-sm text-gray-600">%</span>
                          <input
                            type="text"
                            value={level.description}
                            onChange={(e) => updatePartialCreditLevel(question.question_number, idx, 'description', e.target.value)}
                            placeholder="Description"
                            className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-between items-center">
          <p className="text-sm text-gray-600">
            Configure grading criteria to help AI grade more accurately
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:bg-gray-200"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || loading}
              className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 disabled:bg-gray-400"
            >
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
