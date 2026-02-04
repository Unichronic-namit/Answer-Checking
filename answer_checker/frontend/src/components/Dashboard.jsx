import { useState } from 'react';
import CreateExamModal from './CreateExamModal';

function Dashboard({ exams, onOpenExam, onExamCreated }) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleExamCreated = (newExam) => {
    onExamCreated(newExam);
    setIsModalOpen(false);
  };

  return (
    <div className="flex h-screen bg-gray-50 font-sans">
      {/* Sidebar */}
      <div className="w-56 bg-white border-r border-gray-200 flex flex-col">
        {/* User Profile */}
        <div className="p-4 bg-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded flex items-center justify-center text-white font-semibold">
              GD
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">Gopal Dose</p>
              <p className="text-xs text-gray-600">School Admin</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4">
          <div className="px-3 mb-4">
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors">
              <span className="text-sm">🏠</span>
              <span className="text-sm">Home</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-400 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">🔍</span>
              <div className="flex-1 flex items-center justify-between">
                <span className="text-sm">Search</span>
                <span className="text-xs text-gray-400">Coming soon</span>
              </div>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-400 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">✨</span>
              <div className="flex-1 flex items-center justify-between">
                <span className="text-sm">Notion AI</span>
                <span className="text-xs text-gray-400">Coming soon</span>
              </div>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-400 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">📥</span>
              <div className="flex-1 flex items-center justify-between">
                <span className="text-sm">Inbox</span>
                <span className="text-xs text-gray-400">Coming soon</span>
              </div>
            </button>
          </div>

          <div className="px-3">
            <p className="text-xs font-semibold text-gray-500 mb-2 px-3">Teamspaces</p>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors">
              <span className="text-sm">ℹ️</span>
              <span className="text-sm">School Info</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">👨‍🏫</span>
              <span className="text-sm">Teachers</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">👨‍🎓</span>
              <span className="text-sm">Students</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">📚</span>
              <span className="text-sm">Subjects</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">📝</span>
              <span className="text-sm font-medium">Exams</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">📊</span>
              <span className="text-sm">Results</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors mt-1">
              <span className="text-sm">📅</span>
              <span className="text-sm">Calendar</span>
            </button>
          </div>
        </nav>

        {/* Settings & Logout */}
        <div className="border-t border-gray-200 p-3">
          <button className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded transition-colors">
            <span className="text-sm">⚙️</span>
            <span className="text-sm">Settings</span>
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 text-red-600 hover:bg-red-50 rounded transition-colors mt-1">
            <span className="text-sm">🚪</span>
            <span className="text-sm">Logout</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Breadcrumb */}
        <div className="px-8 py-3 bg-white border-b border-gray-200">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>📊</span>
            <span>Dashboard</span>
            <span>/</span>
            <span className="text-gray-900">📝 Exams</span>
          </div>
        </div>

        {/* Header */}
        <div className="px-8 py-6 bg-white border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-gray-800 flex items-center gap-2">
              <span>📝</span>
              Exams ({exams.length})
            </h2>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-black text-white rounded hover:bg-gray-800 transition-colors text-sm font-medium flex items-center gap-2"
            >
              <span>+</span>
              <span>Add Exam</span>
            </button>
          </div>
        </div>

        {/* Exam Cards Grid */}
        <div className="flex-1 overflow-auto px-8 py-6 bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {exams.map((exam) => (
              <div
                key={exam.id}
                className="bg-blue-50 border border-blue-100 rounded-lg p-6 hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => onOpenExam(exam)}
              >
                <div className="flex flex-col items-center text-center">
                  {/* Avatar */}
                  <div className="w-20 h-20 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold text-2xl mb-4">
                    {exam.name.substring(0, 2).toUpperCase()}
                  </div>

                  {/* Exam Name */}
                  <h3 className="font-semibold text-gray-800 mb-1">{exam.name}</h3>

                  {/* Created Date */}
                  <p className="text-sm text-gray-600 mb-3">{exam.created}</p>

                  {/* Status Badge */}
                  <span className="inline-flex px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium mb-3">
                    {exam.status}
                  </span>

                  {/* Students Info */}
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <span>👥</span>
                    <span>{exam.studentsSubmitted} students</span>
                  </p>

                  {/* Answer Key Indicator */}
                  {exam.hasAnswerKey && (
                    <div className="mt-2 flex items-center gap-1 text-xs text-blue-600">
                      <span>🤖</span>
                      <span>AI Answer Key</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create Exam Modal */}
      {isModalOpen && (
        <CreateExamModal
          onClose={() => setIsModalOpen(false)}
          onExamCreated={handleExamCreated}
        />
      )}
    </div>
  );
}

export default Dashboard;
