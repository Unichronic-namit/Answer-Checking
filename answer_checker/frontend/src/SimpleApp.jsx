import { useState } from 'react';
import { answerAPI } from './api';

const DEFAULT_MARKS_PER_QUESTION = 2;

// Add default marks to answer key for grading
function addDefaultMarks(answerKey, marksPerQuestion = DEFAULT_MARKS_PER_QUESTION) {
  const result = JSON.parse(JSON.stringify(answerKey));
  const key = result.answer_key || result;

  Object.keys(key).forEach((qNum) => {
    const q = key[qNum];
    if (q.sub_questions) {
      Object.keys(q.sub_questions).forEach((subKey) => {
        q.sub_questions[subKey].marks = q.sub_questions[subKey].marks ?? marksPerQuestion;
        q.sub_questions[subKey].total_marks = q.sub_questions[subKey].total_marks ?? marksPerQuestion;
      });
    }
  });

  return result;
}

function SimpleApp() {
  // Step 1 & 2: Question paper + model solution
  const [questionPaper, setQuestionPaper] = useState(null);
  const [modelSolution, setModelSolution] = useState(null);
  const [creatingKey, setCreatingKey] = useState(false);
  const [answerKey, setAnswerKey] = useState(null);
  const [answerKeyError, setAnswerKeyError] = useState(null);

  // Step 3: Student answer
  const [studentFile, setStudentFile] = useState(null);
  const [processingStudent, setProcessingStudent] = useState(false);
  const [studentAnswers, setStudentAnswers] = useState(null);
  const [studentName, setStudentName] = useState('Student');
  const [studentError, setStudentError] = useState(null);

  // Step 4: Grading
  const [grading, setGrading] = useState(false);
  const [gradingResult, setGradingResult] = useState(null);
  const [gradingError, setGradingError] = useState(null);

  const handleCreateAnswerKey = async () => {
    if (!questionPaper || !modelSolution) {
      alert('Please upload both question paper and model solution');
      return;
    }

    setCreatingKey(true);
    setAnswerKeyError(null);
    setAnswerKey(null);

    try {
      const res = await answerAPI.createAnswerKey(questionPaper, modelSolution);
      if (res.success && res.result) {
        const key = res.result.question_format ? res.result : { answer_key: res.result };
        setAnswerKey(key);
      } else {
        setAnswerKeyError(res.error || 'Failed to create answer key');
      }
    } catch (err) {
      setAnswerKeyError(err.message || 'Request failed');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleProcessStudent = async () => {
    if (!studentFile || !answerKey) {
      alert('Please upload student answer and create answer key first');
      return;
    }

    // Build question format from answer key if not present
    let format = answerKey.question_format;
    if (!format && answerKey.answer_key) {
      format = Object.entries(answerKey.answer_key)
        .map(([qNum, q]) => {
          const subs = q.sub_questions ? Object.keys(q.sub_questions).map((s) => s + ')').join(' ') : '';
          return `Q.${qNum.slice(1)} ${subs}`.trim();
        })
        .join('; ');
    }
    if (!format) {
      alert('Could not determine question format from answer key');
      return;
    }

    setProcessingStudent(true);
    setStudentError(null);
    setStudentAnswers(null);

    try {
      const res = await answerAPI.processAnswer(studentFile, format);
      if (res.success && res.result?.mapped_answers) {
        setStudentAnswers(res.result.mapped_answers);
      } else {
        setStudentError(res.error || 'Failed to process student answer');
      }
    } catch (err) {
      setStudentError(err.message || 'Request failed');
    } finally {
      setProcessingStudent(false);
    }
  };

  const handleGrade = async () => {
    if (!answerKey || !studentAnswers) {
      alert('Please create answer key and process student answer first');
      return;
    }

    setGrading(true);
    setGradingError(null);
    setGradingResult(null);

    const answerKeyWithMarks = addDefaultMarks(answerKey);

    try {
      const res = await answerAPI.gradeStudentAnswer(
        answerKeyWithMarks,
        studentAnswers,
        studentName
      );
      if (res.success) {
        setGradingResult(res);
      } else {
        setGradingError(res.error || 'Grading failed');
      }
    } catch (err) {
      setGradingError(err.message || 'Request failed');
    } finally {
      setGrading(false);
    }
  };

  const handleReset = () => {
    setQuestionPaper(null);
    setModelSolution(null);
    setAnswerKey(null);
    setAnswerKeyError(null);
    setStudentFile(null);
    setStudentAnswers(null);
    setStudentError(null);
    setGradingResult(null);
    setGradingError(null);
  };

  const keyData = answerKey?.answer_key || answerKey;

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="max-w-3xl mx-auto px-4">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-800">Answer Checker</h1>
          <p className="text-slate-600 mt-1">Upload question paper, model solution, and student answer to grade.</p>
        </div>

        {/* Step 1 & 2: Question paper + model solution */}
        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">1. Question Paper & Model Solution</h2>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Question Paper (PDF)</label>
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => setQuestionPaper(e.target.files[0])}
                className="block w-full text-sm text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700"
              />
              {questionPaper && <p className="mt-1 text-xs text-slate-500">{questionPaper.name}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Model Solution (PDF)</label>
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => setModelSolution(e.target.files[0])}
                className="block w-full text-sm text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700"
              />
              {modelSolution && <p className="mt-1 text-xs text-slate-500">{modelSolution.name}</p>}
            </div>
          </div>
          <button
            onClick={handleCreateAnswerKey}
            disabled={creatingKey || !questionPaper || !modelSolution}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {creatingKey ? 'Creating Answer Key...' : 'Create Answer Key'}
          </button>
          {answerKeyError && <p className="mt-2 text-sm text-red-600">{answerKeyError}</p>}

          {keyData && (
            <div className="mt-6 p-4 bg-slate-50 rounded-lg border border-slate-200 max-h-64 overflow-y-auto">
              <h3 className="font-medium text-slate-700 mb-2">Answer Key</h3>
              {Object.entries(keyData).map(([qNum, q]) => (
                <div key={qNum} className="mb-3">
                  <span className="font-semibold text-blue-600">{qNum}</span>
                  {q.sub_questions && (
                    <div className="ml-3 mt-1 space-y-1">
                      {Object.entries(q.sub_questions).map(([sub, data]) => (
                        <div key={sub} className="text-sm">
                          <span className="text-slate-600 font-medium">{sub})</span>{' '}
                          <span className="text-slate-700">{data.answer?.slice(0, 80)}{data.answer?.length > 80 ? '...' : ''}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Step 3: Student answer */}
        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">2. Student Answer Sheet</h2>
          {!answerKey && <p className="text-sm text-amber-600 mb-2">Create answer key first.</p>}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Student Name</label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Student Name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Student Answer (PDF)</label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setStudentFile(e.target.files[0])}
                className="block w-full text-sm text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700"
              />
              {studentFile && <p className="mt-1 text-xs text-slate-500">{studentFile.name}</p>}
            </div>
          </div>
          <button
            onClick={handleProcessStudent}
            disabled={processingStudent || !studentFile || !answerKey}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {processingStudent ? 'Processing...' : 'Process Student Answer'}
          </button>
          {studentError && <p className="mt-2 text-sm text-red-600">{studentError}</p>}

          {studentAnswers && (
            <div className="mt-6 p-4 bg-slate-50 rounded-lg border border-slate-200 max-h-64 overflow-y-auto">
              <h3 className="font-medium text-slate-700 mb-2">Extracted Student Answers</h3>
              {Object.entries(studentAnswers).map(([qNum, q]) => (
                <div key={qNum} className="mb-3">
                  <span className="font-semibold text-green-600">{qNum}</span>
                  {q.sub_questions && (
                    <div className="ml-3 mt-1 space-y-1">
                      {Object.entries(q.sub_questions).map(([sub, data]) => (
                        <div key={sub} className="text-sm">
                          <span className="text-slate-600 font-medium">{sub})</span>{' '}
                          <span className="text-slate-700">{data.answer?.slice(0, 80)}{data.answer?.length > 80 ? '...' : ''}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Step 4: Grade */}
        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">3. Grade</h2>
          <button
            onClick={handleGrade}
            disabled={grading || !answerKey || !studentAnswers}
            className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {grading ? 'Grading...' : 'Grade Student'}
          </button>
          {gradingError && <p className="mt-2 text-sm text-red-600">{gradingError}</p>}

          {gradingResult?.summary && (
            <div className="mt-6 space-y-4">
              <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                <p className="font-semibold text-green-800">
                  Score: {gradingResult.summary.total_marks_obtained} / {gradingResult.summary.total_marks_possible}
                </p>
                <p className="text-green-700 text-lg font-bold">{gradingResult.summary.percentage}%</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 max-h-80 overflow-y-auto">
                <h3 className="font-medium text-slate-700 mb-2">Feedback by Question</h3>
                {Object.entries(gradingResult.grading_results || {}).map(([qNum, q]) => (
                  <div key={qNum} className="mb-4">
                    <p className="font-semibold text-slate-800">{qNum} — {q.total_marks_obtained}/{q.total_marks_possible}</p>
                    {q.sub_questions && (
                      <div className="ml-3 mt-2 space-y-2">
                        {Object.entries(q.sub_questions).map(([sub, s]) => (
                          <div key={sub} className="text-sm border-l-2 border-blue-200 pl-3">
                            <p className="text-slate-600"><strong>{sub})</strong> {s.marks_obtained}/{s.total_marks}</p>
                            {s.strength && <p className="text-green-700">✓ {s.strength}</p>}
                            {s.weakness && <p className="text-amber-700">⚠ {s.weakness}</p>}
                            {s.improvement && <p className="text-blue-700">→ {s.improvement}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <button
          onClick={handleReset}
          className="text-sm text-slate-500 hover:text-slate-700 underline"
        >
          Start Over
        </button>
      </div>
    </div>
  );
}

export default SimpleApp;
