const API_BASE_URL = 'http://localhost:5000';

export const answerAPI = {
  // Create answer key from question paper + model solution
  createAnswerKey: async (questionPaper, modelAnswer) => {
    const formData = new FormData();
    formData.append('question_paper', questionPaper);
    formData.append('model_answer', modelAnswer);

    const response = await fetch(`${API_BASE_URL}/process-model-answer`, {
      method: 'POST',
      body: formData,
    });
    const data = await response.json();
    return data;
  },

  // Process student answer sheet (optional uniqueFilename to avoid overwrites)
  processAnswer: async (file, questionFormat, uniqueFilename = null) => {
    const formData = new FormData();
    formData.append('file', file, uniqueFilename || file.name);
    formData.append('question_format', questionFormat);

    const response = await fetch(`${API_BASE_URL}/process`, {
      method: 'POST',
      body: formData,
    });
    const data = await response.json();
    return data;
  },

  // Grade student answers against answer key
  gradeStudentAnswer: async (answerKeyWithMarks, studentAnswers, studentName = 'Student') => {
    const response = await fetch(`${API_BASE_URL}/grade-student-answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answer_key_with_marks: answerKeyWithMarks,
        student_answers: studentAnswers,
        student_name: studentName,
      }),
    });
    const data = await response.json();
    return data;
  },

  // List all processed students
  listProcessed: async () => {
    const response = await fetch(`${API_BASE_URL}/list`);
    const data = await response.json();
    return data;
  },

  // Health check
  healthCheck: async () => {
    const response = await fetch(`${API_BASE_URL}/health`);
    const data = await response.json();
    return data;
  },
};
