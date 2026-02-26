import { useState } from 'react';
import { answerAPI } from '../api';

function CreateExamModal({ onClose, onCreate }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [questionPaper, setQuestionPaper] = useState(null);
  const [modelAnswer, setModelAnswer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [answerKey, setAnswerKey] = useState(null);
  const [editingKey, setEditingKey] = useState(null);

  const handleCreateAnswerKey = async () => {
    if (!name.trim()) {
      setError('Please enter exam name');
      return;
    }
    if (!questionPaper || !modelAnswer) {
      setError('Please upload both question paper and model answer');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await answerAPI.createAnswerKey(questionPaper, modelAnswer);
      if (res.success && res.result) {
        const key = res.result.question_format ? res.result : { answer_key: res.result };
        setAnswerKey(key);
        setEditingKey(JSON.parse(JSON.stringify(key)));
        setStep(3);
      } else {
        setError(res.error || 'Failed to create answer key');
      }
    } catch (err) {
      setError(err.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEditAnswer = (qNum, subKey, field, value) => {
    setEditingKey((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const key = next.answer_key || next;
      if (!key[qNum]) return prev;
      if (subKey) {
        if (!key[qNum].sub_questions) key[qNum].sub_questions = {};
        if (!key[qNum].sub_questions[subKey]) key[qNum].sub_questions[subKey] = {};
        key[qNum].sub_questions[subKey][field] = value;
      } else {
        key[qNum][field] = value;
      }
      return next;
    });
  };

  const handleDone = () => {
    const keyToSave = editingKey || answerKey;
    if (!keyToSave) return;
    onCreate({
      name: name.trim(),
      answerKey: keyToSave,
      students: [],
    });
  };

  const keyData = (editingKey || answerKey)?.answer_key || (editingKey || answerKey);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Create Exam</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 overflow-auto flex-1">
          {/* Step indicator */}
          <div className="flex gap-2 mb-6">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1 flex-1 rounded-full ${step >= s ? 'bg-indigo-600' : 'bg-gray-200'}`}
              />
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-700">Exam name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pre-Board English - 2"
                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-gray-900 focus:border-gray-900"
              />
              <button
                onClick={() => setStep(2)}
                disabled={!name.trim()}
                className="w-full py-2 bg-indigo-600 text-white rounded-lg font-medium disabled:opacity-50 hover:bg-indigo-700"
              >
                Next
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Question paper (PDF)</label>
                <label className="block border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-gray-400 transition-colors">
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) => setQuestionPaper(e.target.files[0])}
                  />
                  {questionPaper ? (
                    <p className="text-gray-700 font-medium">{questionPaper.name}</p>
                  ) : (
                    <p className="text-gray-500">Drop or click to upload</p>
                  )}
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Model answer paper (PDF)</label>
                <label className="block border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-gray-400 transition-colors">
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) => setModelAnswer(e.target.files[0])}
                  />
                  {modelAnswer ? (
                    <p className="text-gray-700 font-medium">{modelAnswer.name}</p>
                  ) : (
                    <p className="text-gray-500">Drop or click to upload</p>
                  )}
                </label>
              </div>
              {error && <p className="text-red-600 text-sm">{error}</p>}
              <div className="flex gap-2">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-2 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50"
                >
                  Back
                </button>
                <button
                  onClick={handleCreateAnswerKey}
                  disabled={loading || !questionPaper || !modelAnswer}
                  className="flex-1 py-2 bg-indigo-600 text-white rounded-lg font-medium disabled:opacity-50 hover:bg-indigo-700"
                >
                  {loading ? 'Creating...' : 'Create Exam'}
                </button>
              </div>
            </div>
          )}

          {step === 3 && keyData && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">Review and edit extracted questions and answers:</p>
              <div className="max-h-80 overflow-auto space-y-4 border border-gray-200 rounded-lg p-4">
                {Object.entries(keyData).map(([qNum, q]) => (
                  <div key={qNum} className="border-b border-gray-100 pb-4 last:border-0">
                    <p className="font-semibold text-gray-800 mb-2">{qNum}</p>
                    {q.sub_questions && Object.entries(q.sub_questions).map(([sub, data]) => (
                      <div key={sub} className="ml-4 mb-3">
                        <p className="text-xs text-gray-500 mb-1">{sub}) Question</p>
                        <input
                          value={data.question_text || ''}
                          onChange={(e) => handleEditAnswer(qNum, sub, 'question_text', e.target.value)}
                          className="w-full px-2 py-1 text-sm border border-gray-200 rounded mb-1"
                          placeholder="Question text"
                        />
                        <p className="text-xs text-gray-500 mb-1">Model answer</p>
                        <textarea
                          value={data.answer || ''}
                          onChange={(e) => handleEditAnswer(qNum, sub, 'answer', e.target.value)}
                          className="w-full px-2 py-1 text-sm border border-gray-200 rounded"
                          rows={2}
                          placeholder="Model answer"
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <button
                onClick={handleDone}
                className="w-full py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CreateExamModal;
