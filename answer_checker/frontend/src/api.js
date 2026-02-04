const API_BASE_URL = 'http://localhost:5000';

export const answerAPI = {
  // Process student answer sheet
  processAnswer: async (file, questionFormat) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('question_format', questionFormat);

    const response = await fetch(`${API_BASE_URL}/process`, {
      method: 'POST',
      body: formData,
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
