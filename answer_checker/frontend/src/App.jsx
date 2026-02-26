import { useState, useEffect } from 'react';
import ExamList from './components/ExamList';
import CreateExamModal from './components/CreateExamModal';
import ExamDetail from './components/ExamDetail';

const STORAGE_KEY = 'answer_checker_exams';

function loadExams() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveExams(exams) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
}

function App() {
  const [exams, setExams] = useState([]);
  const [view, setView] = useState('list'); // list | create | detail
  const [selectedExam, setSelectedExam] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  useEffect(() => {
    setExams(loadExams());
  }, []);

  const handleSaveExams = (newExams) => {
    setExams(newExams);
    saveExams(newExams);
  };

  const handleCreateExam = (exam) => {
    const newExam = { ...exam, id: Date.now().toString(), createdAt: new Date().toISOString() };
    const newExams = [newExam, ...exams];
    handleSaveExams(newExams);
    setIsCreateOpen(false);
    setView('list');
  };

  const handleSelectExam = (exam) => {
    setSelectedExam(exam);
    setView('detail');
  };

  const handleBackToList = () => {
    setSelectedExam(null);
    setView('list');
  };

  const handleUpdateExam = (updated) => {
    const newExams = exams.map((e) => (e.id === updated.id ? updated : e));
    handleSaveExams(newExams);
    setSelectedExam(updated);
  };

  return (
    <div className="flex h-screen bg-[#fafafa]">
      {/* Sidebar */}
      <aside className="w-14 flex flex-col bg-white border-r border-gray-200/80 shrink-0">
        <div className="p-3 flex items-center justify-center border-b border-gray-200/80">
          <span className="text-xl font-bold text-indigo-600">A</span>
        </div>
        <nav className="flex-1 p-2">
          <button
            onClick={() => { setView('list'); setSelectedExam(null); setIsCreateOpen(false); }}
            className="w-full flex flex-col items-center gap-1 py-3 px-2 rounded-lg hover:bg-indigo-50 text-gray-600 hover:text-indigo-700 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="text-xs font-medium">Exam</span>
          </button>
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        {view === 'list' && (
          <ExamList
            exams={exams}
            onSelectExam={handleSelectExam}
            onCreateNew={() => setIsCreateOpen(true)}
          />
        )}
        {view === 'detail' && selectedExam && (
          <ExamDetail
            exam={selectedExam}
            exams={exams}
            onBack={handleBackToList}
            onUpdateExam={handleUpdateExam}
          />
        )}
      </main>

      {isCreateOpen && (
        <CreateExamModal
          onClose={() => setIsCreateOpen(false)}
          onCreate={handleCreateExam}
        />
      )}
    </div>
  );
}

export default App;
