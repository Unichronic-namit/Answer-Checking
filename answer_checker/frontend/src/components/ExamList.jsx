function ExamList({ exams, onSelectExam, onCreateNew }) {
  const formatDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="max-w-3xl mx-auto p-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold text-gray-800">Exams</h1>
        <button
          onClick={onCreateNew}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
        >
          Create New Exam
        </button>
      </div>

      {exams.length === 0 ? (
        <div className="border border-dashed border-gray-300 rounded-xl p-12 text-center bg-white">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <p className="text-gray-600 font-medium mb-1">No exams yet</p>
          <p className="text-gray-500 text-sm mb-6">Create your first exam to get started</p>
          <button
            onClick={onCreateNew}
            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
          >
            Create Exam
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {exams.map((exam) => (
            <button
              key={exam.id}
              onClick={() => onSelectExam(exam)}
              className="w-full text-left p-4 rounded-lg border border-gray-200 bg-white hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{exam.name}</p>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {formatDate(exam.createdAt)}
                    {exam.students?.length > 0 && ` · ${exam.students.length} student${exam.students.length > 1 ? 's' : ''} graded`}
                  </p>
                </div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default ExamList;
