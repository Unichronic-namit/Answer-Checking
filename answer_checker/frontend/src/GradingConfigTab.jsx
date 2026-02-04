import { useState, useEffect } from 'react';
import { assignmentAPI } from './api';

export default function GradingConfigTab({ assignment }) {
  const [questionGroups, setQuestionGroups] = useState([]);
  const [isGrouped, setIsGrouped] = useState(false);
  const [gradingConfig, setGradingConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [expandedGroups, setExpandedGroups] = useState({});

  useEffect(() => {
    if (assignment) {
      loadQuestions();
    }
  }, [assignment]);

  const loadQuestions = async () => {
    try {
      setLoading(true);
      setError('');

      // Load grading config which now includes grouped questions
      const configResult = await assignmentAPI.getGradingConfig(assignment.assignment_id);

      if (configResult.success) {
        const { question_groups, is_grouped, grading_config } = configResult;

        setQuestionGroups(question_groups || []);
        setIsGrouped(is_grouped || false);

        // Initialize grading config with default values
        const defaultConfig = {};

        if (is_grouped && question_groups) {
          // Handle grouped structure
          question_groups.forEach(group => {
            group.sub_questions.forEach(sq => {
              const fullNum = sq.full_question_number;
              defaultConfig[fullNum] = {
                max_points: sq.max_points || 10,
                rubric: '',
                enable_partial_credit: true,
                partial_credit_levels: [
                  { percentage: 100, description: 'Complete and correct answer' },
                  { percentage: 75, description: 'Mostly correct with minor errors' },
                  { percentage: 50, description: 'Partially correct' },
                  { percentage: 25, description: 'Attempted but largely incorrect' },
                  { percentage: 0, description: 'No answer or completely incorrect' }
                ]
              };
            });

            // Expand all groups by default
            setExpandedGroups(prev => ({ ...prev, [group.parent_question]: true }));
          });
        } else if (question_groups) {
          // Handle old flat structure (fallback)
          question_groups.forEach(q => {
            defaultConfig[q.question_number] = {
              max_points: q.max_points || 10,
              rubric: '',
              enable_partial_credit: true,
              partial_credit_levels: [
                { percentage: 100, description: 'Complete and correct answer' },
                { percentage: 75, description: 'Mostly correct with minor errors' },
                { percentage: 50, description: 'Partially correct' },
                { percentage: 25, description: 'Attempted but largely incorrect' },
                { percentage: 0, description: 'No answer or completely incorrect' }
              ]
            };
          });
        }

        // Merge with existing configuration if available
        if (grading_config) {
          Object.keys(defaultConfig).forEach(questionNum => {
            if (grading_config[questionNum]) {
              defaultConfig[questionNum] = {
                ...defaultConfig[questionNum],
                ...grading_config[questionNum]
              };
            }
          });
        }

        setGradingConfig(defaultConfig);
      } else {
        setError('Failed to load questions');
      }
    } catch (err) {
      setError('Error loading questions: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleGroup = (parentQuestion) => {
    setExpandedGroups(prev => ({
      ...prev,
      [parentQuestion]: !prev[parentQuestion]
    }));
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
      setSuccess('');

      const result = await assignmentAPI.configureGrading(assignment.assignment_id, gradingConfig);

      if (result.success) {
        setSuccess('Grading configuration saved successfully!');
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(result.error || 'Failed to save grading configuration');
      }
    } catch (err) {
      setError('Error saving configuration');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-500">Loading grading configuration...</div>
      </div>
    );
  }

  // Render old flat structure (fallback)
  if (!isGrouped && questionGroups.length > 0) {
    return (
      <div className="space-y-6">
        {/* Messages */}
        {success && (
          <div className="p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
            {success}
          </div>
        )}
        {error && (
          <div className="p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2 bg-black text-white rounded-md hover:bg-gray-800 disabled:bg-gray-400 flex items-center gap-2"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>

        {/* Questions List */}
        <div className="space-y-6">
          {questionGroups.map((question) => (
            <QuestionConfigCard
              key={question.question_number}
              questionNumber={question.question_number}
              questionData={question}
              config={gradingConfig[question.question_number]}
              onUpdateConfig={updateQuestionConfig}
              onUpdatePartialCredit={updatePartialCreditLevel}
            />
          ))}
        </div>
      </div>
    );
  }

  // Render grouped structure
  return (
    <div className="space-y-6">
      {/* Success/Error Messages */}
      {success && (
        <div className="p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
          {success}
        </div>
      )}
      {error && (
        <div className="p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      {/* Save Button at Top */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="px-6 py-2 bg-black text-white rounded-md hover:bg-gray-800 disabled:bg-gray-400 flex items-center gap-2"
        >
          {saving ? (
            <>
              <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Saving...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              Save Configuration
            </>
          )}
        </button>
      </div>

      {/* Question Groups */}
      <div className="space-y-4">
        {questionGroups.map((group) => (
          <div key={group.parent_question} className="bg-white border-2 border-gray-300 rounded-lg shadow-md overflow-hidden">
            {/* Group Header */}
            <button
              onClick={() => toggleGroup(group.parent_question)}
              className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-150 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-600 text-white font-bold text-lg">
                  {group.parent_question}
                </div>
                <div className="text-left">
                  <h3 className="text-lg font-bold text-gray-900">
                    Question {group.parent_question}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {group.sub_questions.length} sub-question{group.sub_questions.length !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>
              <svg
                className={`w-6 h-6 text-gray-600 transition-transform ${
                  expandedGroups[group.parent_question] ? 'transform rotate-180' : ''
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Sub-questions */}
            {expandedGroups[group.parent_question] && (
              <div className="p-4 space-y-4 bg-gray-50">
                {group.sub_questions.map((sq) => (
                  <QuestionConfigCard
                    key={sq.full_question_number}
                    questionNumber={sq.full_question_number}
                    questionData={sq}
                    config={gradingConfig[sq.full_question_number]}
                    onUpdateConfig={updateQuestionConfig}
                    onUpdatePartialCredit={updatePartialCreditLevel}
                    isSubQuestion={true}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Save Button at Bottom */}
      <div className="flex justify-end pt-4 border-t border-gray-200">
        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="px-6 py-2 bg-black text-white rounded-md hover:bg-gray-800 disabled:bg-gray-400 flex items-center gap-2"
        >
          {saving ? (
            <>
              <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Saving...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              Save Configuration
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// Reusable Question Configuration Card Component
function QuestionConfigCard({ questionNumber, questionData, config, onUpdateConfig, onUpdatePartialCredit, isSubQuestion = false }) {
  return (
    <div className={`bg-white border ${isSubQuestion ? 'border-gray-200' : 'border-gray-300'} rounded-lg p-5 shadow-sm`}>
      <div className="flex items-start justify-between mb-4">
        <h4 className={`${isSubQuestion ? 'text-base' : 'text-lg'} font-semibold text-gray-900`}>
          {isSubQuestion ? (
            <span className="inline-flex items-center gap-2">
              <span className="text-blue-600">{questionNumber}</span>
            </span>
          ) : (
            `Question ${questionNumber}`
          )}
        </h4>
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Max Points:</label>
          <input
            type="number"
            min="1"
            value={config?.max_points || 10}
            onChange={(e) => onUpdateConfig(questionNumber, 'max_points', parseInt(e.target.value) || 10)}
            className="w-20 px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="mb-4 space-y-3">
        <div className="text-sm text-gray-700 bg-blue-50 p-3 rounded border border-blue-200">
          <strong className="text-blue-800">Question:</strong>
          <div className="mt-1">{questionData.question_text}</div>
        </div>
        {questionData.correct_answer && (
          <div className="text-sm text-gray-700 bg-green-50 p-3 rounded border border-green-200">
            <strong className="text-green-800">Model Solution:</strong>
            <div className="mt-1 text-gray-800 whitespace-pre-wrap">{questionData.correct_answer}</div>
          </div>
        )}
        {questionData.context && (
          <div className="text-xs text-gray-600 bg-gray-100 p-2 rounded border border-gray-300">
            <strong>Context:</strong> {questionData.context}
          </div>
        )}
      </div>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Grading Rubric (Optional)
        </label>
        <textarea
          value={config?.rubric || ''}
          onChange={(e) => onUpdateConfig(questionNumber, 'rubric', e.target.value)}
          placeholder="Enter specific criteria for grading this question..."
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="mb-4">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={config?.enable_partial_credit ?? true}
            onChange={(e) => onUpdateConfig(questionNumber, 'enable_partial_credit', e.target.checked)}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-sm font-medium text-gray-700">Enable Partial Credit Grading</span>
        </label>
      </div>

      {config?.enable_partial_credit && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Partial Credit Levels
          </label>
          <div className="space-y-2">
            {config?.partial_credit_levels?.map((level, idx) => (
              <div key={idx} className="flex items-center gap-2 bg-gray-50 p-2 rounded border border-gray-200">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={level.percentage}
                  onChange={(e) => onUpdatePartialCredit(questionNumber, idx, 'percentage', parseInt(e.target.value) || 0)}
                  className="w-16 px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-600">%</span>
                <input
                  type="text"
                  value={level.description}
                  onChange={(e) => onUpdatePartialCredit(questionNumber, idx, 'description', e.target.value)}
                  placeholder="Description"
                  className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
