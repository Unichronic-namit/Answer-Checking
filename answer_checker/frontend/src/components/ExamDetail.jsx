import { useState, useRef, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { answerAPI } from '../api';

pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

const API_BASE = 'http://localhost:5000';
const DEFAULT_MARKS = 2;

function addDefaultMarks(answerKey) {
  const result = JSON.parse(JSON.stringify(answerKey));
  const key = result.answer_key || result;
  Object.keys(key).forEach((qNum) => {
    const q = key[qNum];
    if (q.sub_questions) {
      Object.keys(q.sub_questions).forEach((sub) => {
        q.sub_questions[sub].marks = q.sub_questions[sub].marks ?? DEFAULT_MARKS;
        q.sub_questions[sub].total_marks = q.sub_questions[sub].total_marks ?? DEFAULT_MARKS;
      });
    }
  });
  return result;
}

function buildQuestionFormat(answerKey) {
  let format = answerKey.question_format;
  if (!format && answerKey.answer_key) {
    format = Object.entries(answerKey.answer_key)
      .map(([qNum, q]) => {
        const subs = q.sub_questions ? Object.keys(q.sub_questions).map((s) => s + ')').join(' ') : '';
        return `Q.${qNum.slice(1)} ${subs}`.trim();
      })
      .join('; ');
  }
  return format || '';
}

function decodeHtmlEntities(text) {
  if (!text || typeof text !== 'string') return text || '';
  const el = document.createElement('textarea');
  el.innerHTML = text;
  return el.value;
}

/** Get student answer - handles both flat (Q1.i) and nested (Q1.sub_questions.i) formats */
function getStudentAnswer(mappedAnswers, qNum, sub) {
  if (!mappedAnswers) return null;
  const nested = mappedAnswers[qNum]?.sub_questions?.[sub];
  if (nested) return nested;
  const flat = mappedAnswers[`${qNum}.${sub}`];
  return flat || null;
}

function MarksBadge({ obtained, total }) {
  const pct = total > 0 ? (obtained / total) * 100 : 0;
  const variant = pct >= 100 ? 'full' : pct > 0 ? 'partial' : 'zero';
  const styles = {
    full: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    partial: 'bg-amber-100 text-amber-800 border-amber-200',
    zero: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${styles[variant]}`}>
      {obtained}/{total}
    </span>
  );
}

function CollapsibleFeedback({ label, content, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  if (!content?.trim()) return null;
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 text-left text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 transition-colors"
      >
        {label}
        <svg className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && <div className="px-3 py-2 text-sm text-gray-600 bg-white">{content}</div>}
    </div>
  );
}

function Toast({ message, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className="fixed bottom-6 right-6 z-[60] px-4 py-3 bg-emerald-600 text-white rounded-lg shadow-lg flex items-center gap-2">
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
      {message}
    </div>
  );
}

function ExamDetail({ exam, onBack, onUpdateExam }) {
  const [students, setStudents] = useState(exam.students || []);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isGradingOpen, setIsGradingOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [studentName, setStudentName] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [sortBy, setSortBy] = useState('name'); // name | score
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfNumPages, setPdfNumPages] = useState(null);
  const [pdfScale, setPdfScale] = useState(1);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (isGradingOpen && !processing) setIsGradingOpen(false);
        if (toast) setToast(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isGradingOpen, processing, toast]);

  const answerKey = exam.answerKey;
  const keyData = answerKey?.answer_key || answerKey;

  const filteredStudents = students
    .filter((s) => !studentSearch || s.name.toLowerCase().includes(studentSearch.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === 'score') {
        const aPct = a.gradingResult?.summary?.percentage ?? -1;
        const bPct = b.gradingResult?.summary?.percentage ?? -1;
        return bPct - aPct;
      }
      return (a.name || '').localeCompare(b.name || '');
    });

  const classStats = students.length > 0 && students.every((s) => s.gradingResult?.summary)
    ? (() => {
        const scores = students.map((s) => s.gradingResult.summary.percentage);
        return {
          avg: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
          max: Math.max(...scores),
          min: Math.min(...scores),
        };
      })()
    : null;

  const handleGradeStudent = async () => {
    if (!uploadFile || !studentName.trim()) {
      setError('Please enter student name and select a file');
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const format = buildQuestionFormat(answerKey);
      const safeName = studentName.trim().replace(/[^a-zA-Z0-9-_]/g, '_');
      const uniqueFilename = `${safeName}_${Date.now()}_${uploadFile.name}`;
      const processRes = await answerAPI.processAnswer(uploadFile, format, uniqueFilename);
      if (!processRes.success || !processRes.result?.mapped_answers) {
        throw new Error(processRes.error || 'Failed to process student answer');
      }
      const mappedAnswers = processRes.result.mapped_answers;
      const keyWithMarks = addDefaultMarks(answerKey);
      const gradeRes = await answerAPI.gradeStudentAnswer(keyWithMarks, mappedAnswers, studentName.trim());
      if (!gradeRes.success) {
        throw new Error(gradeRes.error || 'Grading failed');
      }
      const newStudent = {
        id: Date.now().toString(),
        name: studentName.trim(),
        fileName: uniqueFilename,
        mappedAnswers,
        gradingResult: gradeRes,
      };
      const updated = { ...exam, students: [...students, newStudent] };
      setStudents(updated.students);
      onUpdateExam(updated);
      setSelectedStudent(newStudent);
      setIsGradingOpen(false);
      setUploadFile(null);
      setStudentName('');
      setToast(`Graded ${studentName.trim()} — ${gradeRes.summary?.total_marks_obtained}/${gradeRes.summary?.total_marks_possible} (${gradeRes.summary?.percentage}%)`);
    } catch (err) {
      setError(err.message || 'Request failed');
    } finally {
      setProcessing(false);
    }
  };

  const pdfUrl = selectedStudent?.fileName
    ? `${API_BASE}/students/${encodeURIComponent(selectedStudent.fileName)}`
    : null;

  const summary = selectedStudent?.gradingResult?.summary;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-gray-200 bg-white shrink-0 shadow-sm">
        <div className="flex items-center justify-between">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors rounded-lg px-2 py-1 -ml-2 hover:bg-gray-100"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <h1 className="text-xl font-semibold text-gray-900">{exam.name}</h1>
          <button
            onClick={() => setIsGradingOpen(true)}
            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
          >
            Start Grading
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* Left: Student list OR PDF viewer (when student selected) */}
        <div className="w-[400px] border-r border-gray-200 bg-white flex flex-col shrink-0">
          {selectedStudent ? (
            /* PDF view - full height when student selected */
            <>
              <div className="p-2 border-b border-gray-200 flex items-center justify-between shrink-0">
                <p className="text-sm font-medium text-gray-700 truncate">{selectedStudent.name}</p>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="flex items-center gap-1.5 px-2 py-1.5 text-sm text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                  Change student
                </button>
              </div>
              <div className="flex-1 flex flex-col min-h-0 p-3 bg-gray-50">
                <div className="flex items-center justify-between gap-2 mb-2 flex-wrap shrink-0">
                  <p className="text-xs font-medium text-gray-600">Student PDF</p>
                <div className="flex items-center gap-2">
                  {pdfNumPages != null && pdfNumPages > 1 && (
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                        disabled={pdfPage <= 1}
                        className="p-1 rounded hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>
                      <span className="text-xs text-gray-500 min-w-[2.5rem] text-center">
                        {pdfPage}/{pdfNumPages}
                      </span>
                      <button
                        onClick={() => setPdfPage((p) => Math.min(pdfNumPages, p + 1))}
                        disabled={pdfPage >= pdfNumPages}
                        className="p-1 rounded hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-0.5 border-l border-gray-200 pl-2">
                    <button
                      onClick={() => setPdfScale((z) => Math.max(0.5, z - 0.2))}
                      className="p-1 rounded hover:bg-gray-200 text-xs font-medium"
                    >
                      −
                    </button>
                    <span className="text-xs text-gray-500 w-8 text-center">{Math.round(pdfScale * 100)}%</span>
                    <button
                      onClick={() => setPdfScale((z) => Math.min(1.5, z + 0.2))}
                      className="p-1 rounded hover:bg-gray-200 text-xs font-medium"
                    >
                      +
                    </button>
                  </div>
                </div>
                </div>
                <div className="flex-1 min-h-0 overflow-auto bg-white rounded-lg border border-gray-200">
                  {pdfUrl && (
                    <Document
                      file={pdfUrl}
                      loading={
                        <div className="flex items-center justify-center h-full">
                          <div className="animate-pulse flex flex-col gap-2">
                            <div className="h-4 w-32 bg-gray-200 rounded" />
                            <div className="h-4 w-24 bg-gray-200 rounded" />
                          </div>
                        </div>
                      }
                      error={<div className="p-4 text-gray-500 text-sm">PDF not available</div>}
                      onLoadSuccess={({ numPages }) => setPdfNumPages(numPages)}
                    >
                      <Page pageNumber={pdfPage} width={360 * pdfScale} renderTextLayer={false} />
                    </Document>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* Student list view */
            <>
              <div className="p-4 border-b border-gray-100 shrink-0">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-gray-700">Students</p>
                  {students.length > 0 && (
                    <span className="text-xs text-gray-500">{students.length} graded</span>
                  )}
                </div>
                {students.length > 1 && (
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="Search..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="flex-1 px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="name">Name</option>
                      <option value="score">Score</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-auto p-2">
                {students.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-14 h-14 rounded-full bg-indigo-50 flex items-center justify-center mb-4">
                      <svg className="w-7 h-7 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                    </div>
                    <p className="text-gray-600 font-medium mb-1">No students graded yet</p>
                    <p className="text-gray-500 text-sm mb-4">Click Start Grading to add a student</p>
                    <button
                      onClick={() => setIsGradingOpen(true)}
                      className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
                    >
                      Start Grading
                    </button>
                  </div>
                ) : (
                  filteredStudents.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedStudent(s); setPdfPage(1); }}
                      className="w-full text-left p-3 rounded-lg mb-1 transition-all duration-200 hover:bg-gray-50 border border-transparent"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-gray-900 truncate">{s.name}</p>
                        {s.gradingResult?.summary && (
                          <MarksBadge
                            obtained={s.gradingResult.summary.total_marks_obtained}
                            total={s.gradingResult.summary.total_marks_possible}
                          />
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {s.gradingResult?.summary
                          ? `${s.gradingResult.summary.total_marks_obtained}/${s.gradingResult.summary.total_marks_possible} (${s.gradingResult.summary.percentage}%)`
                          : '—'}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        {/* Right: Score card + Question comparison */}
        <div className="flex-1 overflow-auto bg-[#f8fafc]">
          {!selectedStudent ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                </svg>
              </div>
              <p className="font-medium text-gray-600">Select a student to view grading</p>
              <p className="text-sm mt-1">Choose from the list on the left</p>
            </div>
          ) : (
            <div className="p-6 max-w-3xl mx-auto">
              {/* Score card + class summary */}
              <div className="mb-6 flex flex-col sm:flex-row gap-4">
                <div className="flex-1 bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <p className="text-sm font-medium text-gray-500 mb-1">{selectedStudent.name}</p>
                  {summary ? (
                    <>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-bold text-gray-900">
                          {summary.total_marks_obtained}/{summary.total_marks_possible}
                        </span>
                        <span className="text-lg font-medium text-indigo-600">{summary.percentage}%</span>
                      </div>
                      <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                          style={{ width: `${summary.percentage}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <p className="text-gray-500">—</p>
                  )}
                </div>
                {classStats && students.length > 1 && (
                  <div className="flex gap-3 sm:flex-1">
                    <div className="flex-1 bg-white rounded-xl border border-gray-200 p-3 shadow-sm text-center">
                      <p className="text-xs text-gray-500">Class avg</p>
                      <p className="text-lg font-semibold text-gray-900">{classStats.avg}%</p>
                    </div>
                    <div className="flex-1 bg-white rounded-xl border border-gray-200 p-3 shadow-sm text-center">
                      <p className="text-xs text-gray-500">Highest</p>
                      <p className="text-lg font-semibold text-emerald-600">{classStats.max}%</p>
                    </div>
                    <div className="flex-1 bg-white rounded-xl border border-gray-200 p-3 shadow-sm text-center">
                      <p className="text-xs text-gray-500">Lowest</p>
                      <p className="text-lg font-semibold text-amber-600">{classStats.min}%</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Questions */}
              <div className="space-y-6">
                {keyData && Object.entries(keyData).map(([qNum, q]) => (
                  <div key={qNum} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                      <p className="font-semibold text-gray-900">{qNum}</p>
                    </div>
                    <div className="p-4 space-y-4">
                      {q.sub_questions && Object.entries(q.sub_questions).map(([sub, data]) => {
                        const studentAns = getStudentAnswer(selectedStudent.mappedAnswers, qNum, sub);
                        const grading = selectedStudent.gradingResult?.grading_results?.[qNum]?.sub_questions?.[sub];
                        return (
                          <div key={sub} className="pl-4 border-l-2 border-indigo-200 bg-indigo-50/30 rounded-r-lg p-3">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <p className="text-sm font-medium text-gray-700">{sub}) {data.question_text || '—'}</p>
                              {grading && <MarksBadge obtained={grading.marks_obtained} total={grading.total_marks} />}
                            </div>
                            <div className="grid gap-2 text-sm">
                              <div>
                                <p className="text-xs font-medium text-gray-500 mb-1">Model answer</p>
                                <p className="text-gray-700 bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-100">
                                  {decodeHtmlEntities(data.answer || '—')}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs font-medium text-gray-500 mb-1">Student answer</p>
                                <p className="text-gray-700 bg-blue-50/80 p-2.5 rounded-lg border border-blue-100">
                                  {decodeHtmlEntities(studentAns?.answer || '—')}
                                </p>
                              </div>
                            </div>
                            {grading && (
                              <div className="mt-3 space-y-2">
                                <CollapsibleFeedback label="Strength" content={grading.strength} defaultOpen={false} />
                                <CollapsibleFeedback label="Weakness" content={grading.weakness} defaultOpen={false} />
                                <CollapsibleFeedback label="Improvement" content={grading.improvement} defaultOpen={true} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Student modal */}
      {isGradingOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => !processing && setIsGradingOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Add Student</h3>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Student name"
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 mb-4"
            />
            <label className="block border-2 border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors mb-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => setUploadFile(e.target.files[0])}
              />
              {uploadFile ? (
                <p className="text-sm font-medium text-indigo-600">{uploadFile.name}</p>
              ) : (
                <>
                  <svg className="w-10 h-10 mx-auto text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="text-sm text-gray-600">Select student answer PDF</p>
                </>
              )}
            </label>
            {error && (
              <div className="mb-4 px-3 py-2 bg-red-50 text-red-700 text-sm rounded-lg border border-red-100">
                {error}
              </div>
            )}
            {processing && (
              <div className="mb-4 flex items-center gap-2 text-indigo-600">
                <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <span className="text-sm font-medium">Processing & grading...</span>
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => setIsGradingOpen(false)}
                disabled={processing}
                className="flex-1 py-2.5 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleGradeStudent}
                disabled={processing || !studentName.trim() || !uploadFile}
                className="flex-1 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {processing ? 'Grading...' : 'Grade'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

export default ExamDetail;
