const API_BASE_URL = 'http://localhost:5000';

export const assignmentAPI = {
  // Get all assignments
  getAllAssignments: async () => {
    const response = await fetch(`${API_BASE_URL}/assignments`);
    const data = await response.json();
    return data;
  },

  // Create new assignment
  createAssignment: async (formData) => {
    const response = await fetch(`${API_BASE_URL}/create_assignment`, {
      method: 'POST',
      body: formData,
    });
    const data = await response.json();
    return data;
  },

  // Get assignment results
  getAssignmentResults: async (assignmentId) => {
    const response = await fetch(`${API_BASE_URL}/assignment_results/${assignmentId}`);
    const data = await response.json();
    return data;
  },

  // Get assignment questions
  getAssignmentQuestions: async (assignmentId) => {
    const response = await fetch(`${API_BASE_URL}/assignments/${assignmentId}/questions`);
    const data = await response.json();
    return data;
  },

  // Upload student answers and start grading
  uploadStudentAnswers: async (assignmentId, files) => {
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('student_files', files[i]);
    }

    const response = await fetch(`${API_BASE_URL}/batch_upload/${assignmentId}`, {
      method: 'POST',
      body: formData,
    });
    const data = await response.json();
    return data;
  },

  // Get existing grading configuration
  getGradingConfig: async (assignmentId) => {
    const response = await fetch(`${API_BASE_URL}/configure_grading/${assignmentId}`);
    const data = await response.json();
    return data;
  },

  // Configure grading rubrics and partial credit
  configureGrading: async (assignmentId, gradingConfig) => {
    const response = await fetch(`${API_BASE_URL}/configure_grading/${assignmentId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ grading_config: gradingConfig }),
    });
    const data = await response.json();
    return data;
  },
};
