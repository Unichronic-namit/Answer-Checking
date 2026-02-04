import { useState } from 'react';
import AnswerAnalysis from './AnswerAnalysis';

function ExamDetail({ exam, onBack }) {
  const [currentTab, setCurrentTab] = useState('answer-key'); // 'answer-key' or 'grading-results'
  const [isEditMarksOpen, setIsEditMarksOpen] = useState(false);
  const [answerKeyWithMarks, setAnswerKeyWithMarks] = useState(exam.answerKey);

  const [uploadedAnswers, setUploadedAnswers] = useState([
    {
      id: 1,
      studentName: 'Jangid Kumkum',
      uploadedAt: 'Jan 20, 2026 8:57 PM',
      status: 'Uploaded',
      fileName: 'Jangid Kumkum-3-8.pdf',
      gradingStatus: 'Graded',
      score: '10/36',
      percentage: 27.78
    }
  ]);

  // Mock grading results for testing
  const [gradingResults, setGradingResults] = useState({
    1: {
      grading_results: {
        "Q1": {
          total_marks_obtained: 10,
          total_marks_possible: 20,
          sub_questions: {
            "i": {
              marks_obtained: 1,
              total_marks: 2,
              strength: "The student mentioned that the range in altitude of the Himalayas results in a rich variety of flora & fauna.",
              weakness: "The student's response did not fully grasp the influence of altitude on the creation of diverse ecosystems from snow-covered peaks to forests at lower levels.",
              improvement: "Include the idea that altitude variation contributes to diverse ecosystems."
            },
            "ii": {
              marks_obtained: 1,
              total_marks: 2,
              strength: "The student rightly noted that local people have adapted to the harsh climate of the Himalayas.",
              weakness: "The student's response fell short because it did not mention how people have adapted, such as practicing terrace farming and relying on livestock or tourism.",
              improvement: "The answer would be more complete with the mention of the ways people have adapted to the environment."
            },
            "iii": {
              marks_obtained: 2,
              total_marks: 2,
              strength: "The response is correct, emphasizing the role of terracing in preventing soil erosion and making arable land available on steep slopes.",
              weakness: "No weakness identified.",
              improvement: "No improvement needed. Answer is complete and accurate."
            },
            "iv": {
              marks_obtained: 1,
              total_marks: 2,
              strength: "Student correctly identified that monsoons bring devastating effects to villages.",
              weakness: "The answer is incomplete - only mentions the negative aspect, missing the positive aspect of river replenishment.",
              improvement: "Include both positive and negative impacts: replenishment of rivers AND risks like landslides and floods."
            },
            "v": {
              marks_obtained: 2,
              total_marks: 2,
              strength: "Correctly identified that glaciers are a major source of freshwater for the region and beyond.",
              weakness: "No weakness identified.",
              improvement: "No improvement needed. Answer is complete and accurate."
            },
            "vi": {
              marks_obtained: 2,
              total_marks: 2,
              strength: "Provided accurate textual evidence about glaciers melting at an alarming rate due to climate change.",
              weakness: "No weakness identified.",
              improvement: "No improvement needed. Answer is complete and accurate."
            },
            "vii": {
              marks_obtained: 0,
              total_marks: 2,
              strength: "Attempted to explain the phrase.",
              weakness: "Oversimplified the meaning - 'sheer scale' refers to immense size and vastness, not just beauty.",
              improvement: "Explain that 'sheer scale' suggests the Himalayas are immense and overwhelming in size, creating a sense of vastness and grandeur."
            },
            "viii": {
              marks_obtained: 0,
              total_marks: 2,
              strength: "Attempted to complete the analogy.",
              weakness: "Incorrect answer - should be 'flora' not 'Land'.",
              improvement: "The correct answer is (C) flora, as it completes the parallel structure: fauna relates to animals while flora relates to plants."
            },
            "ix": {
              marks_obtained: 0,
              total_marks: 2,
              strength: "Recognized the importance of spirituality in the region.",
              weakness: "Selected wrong option - the correct answer is (A) which highlights cultural significance, not just spirituality focus.",
              improvement: "Choose option (A) as descriptive language highlights the cultural significance of the Himalayas."
            },
            "x": {
              marks_obtained: 1,
              total_marks: 2,
              strength: "Identified challenges like glacier melting and need for community coordination.",
              weakness: "Answer addresses challenges but misses the benefit aspect - protection of glaciers while ensuring water access.",
              improvement: "Include both aspects: benefits (glacier protection with water access) AND challenges (managing development without environmental damage)."
            }
          }
        },
        "Q2": {
          total_marks_obtained: 0,
          total_marks_possible: 16,
          sub_questions: {
            "i": {
              marks_obtained: 0,
              total_marks: 2,
              strength: "Recognized the connection between policy and literacy but did not expand further.",
              weakness: "Did not identify the specific impact of educational policy on reducing regional disparities in literacy rates.",
              improvement: "Include specific connection between educational policy's influence on reducing regional disparities in literacy rates."
            }
          }
        }
      },
      summary: {
        total_marks_obtained: 10,
        total_marks_possible: 36,
        percentage: 27.78
      }
    }
  });

  const [studentAnswers, setStudentAnswers] = useState({
    1: {
      "Q1": {
        "main_answer": "",
        "sub_questions": {
          "i": {
            "answer": "Variation of ecosystem of the Himalayas affects in climate change and habitats, helps in rich variety of flora & fauna also rare species like snow leopard and red panda.",
            "source": "marker"
          },
          "ii": {
            "answer": "People have adapted Himalaya's rugged terrain and harsh climate conditions.",
            "source": "both"
          },
          "iii": {
            "answer": "(A) It prevents soil erosion & makes arable land available on the steep slopes.",
            "source": "both"
          },
          "iv": {
            "answer": "The monsoon season in the Himalayas brings devastating villages.",
            "source": "both"
          },
          "v": {
            "answer": "(B) They are a major source of freshwater for the region and beyond.",
            "source": "marker"
          },
          "vi": {
            "answer": "Climate change poses a serious threat to the glaciers, which are melting at an alarming rate.",
            "source": "gpt4"
          },
          "vii": {
            "answer": "Sheer scale refers to beauty of Himalayas.",
            "source": "gpt4"
          },
          "viii": {
            "answer": "(A) Land.",
            "source": "both"
          },
          "ix": {
            "answer": "(D) It focuses on the importance of spirituality in the region.",
            "source": "marker"
          },
          "x": {
            "answer": "(i) Himalayas leads to serious threats such as melting of the glaciers at alarming rate. (ii) Due to this, damage in infrastructure, devastating villages occurs so, it needs the co-ordination of local communities.",
            "source": "marker"
          }
        }
      },
      "Q2": {
        "main_answer": "",
        "sub_questions": {
          "i": {
            "answer": "In the introduction, the researcher links literacy rates with educational policy to highlight Global average.",
            "source": "marker"
          }
        }
      }
    }
  }); // Store student answers by student ID
  const [isUploading, setIsUploading] = useState(false);
  const [isGrading, setIsGrading] = useState(false);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setIsUploading(true);
      // Simulate upload
      setTimeout(() => {
        const newAnswer = {
          id: uploadedAnswers.length + 1,
          studentName: file.name.replace('.pdf', ''),
          uploadedAt: new Date().toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: 'numeric'
          }),
          status: 'Uploaded',
          fileName: file.name,
          gradingStatus: 'Not Graded',
          score: null
        };
        setUploadedAnswers([newAnswer, ...uploadedAnswers]);
        setIsUploading(false);
      }, 1000);
    }
  };

  const handleStartGrading = async (student) => {
    setIsGrading(true);

    try {
      // First, we need the student's answers
      // In real implementation, this would come from the uploaded file processing
      // For now, we'll use the existing student answer JSON
      const studentAnswersResponse = await fetch('http://localhost:5000/outputs/Jangid Kumkum-3-8_20260120_205754.json');
      const studentAnswerData = await studentAnswersResponse.json();

      // Call grading endpoint
      const response = await fetch('http://localhost:5000/grade-student-answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          answer_key_with_marks: answerKeyWithMarks,
          student_answers: studentAnswerData.mapped_answers,
          student_name: student.studentName
        })
      });

      if (response.ok) {
        const result = await response.json();

        // Update grading results
        setGradingResults(prev => ({
          ...prev,
          [student.id]: result
        }));

        // Store student answers for display
        setStudentAnswers(prev => ({
          ...prev,
          [student.id]: studentAnswerData.mapped_answers
        }));

        // Update student status
        setUploadedAnswers(prev => prev.map(s =>
          s.id === student.id
            ? {
                ...s,
                gradingStatus: 'Graded',
                score: `${result.summary.total_marks_obtained}/${result.summary.total_marks_possible}`,
                percentage: result.summary.percentage
              }
            : s
        ));

        alert(`Grading completed! Score: ${result.summary.total_marks_obtained}/${result.summary.total_marks_possible} (${result.summary.percentage}%)`);
      } else {
        alert('Grading failed. Please try again.');
      }
    } catch (error) {
      console.error('Grading error:', error);
      alert('Error during grading: ' + error.message);
    } finally {
      setIsGrading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Graded':
        return 'bg-green-100 text-green-700';
      case 'Uploaded':
        return 'bg-blue-100 text-blue-700';
      case 'Processing':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-600';
    }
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
            <button
              onClick={onBack}
              className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 bg-gray-100 rounded transition-colors mt-1">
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
            <button onClick={onBack} className="hover:text-gray-900">📝 Exams</button>
            <span>/</span>
            <span className="text-gray-900">{exam.name}</span>
          </div>
        </div>

        {/* Header */}
        <div className="px-8 py-6 bg-white border-b border-gray-200">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-gray-800 mb-2">{exam.name}</h2>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <span>Created: {exam.created}</span>
                <span>•</span>
                <span className="inline-flex px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                  {exam.status}
                </span>
                <span>•</span>
                <span>{uploadedAnswers.length} students submitted</span>
              </div>
            </div>

            {/* Upload Button */}
            <div className="border-2 border-dashed border-gray-300 rounded-lg px-6 py-3 hover:border-blue-400 transition-colors cursor-pointer bg-gray-50">
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileUpload}
                className="hidden"
                id="student-answer-upload"
                disabled={isUploading}
              />
              <label htmlFor="student-answer-upload" className="cursor-pointer flex items-center gap-2">
                <span className="text-2xl">📤</span>
                <div className="text-left">
                  <p className="text-sm text-gray-800 font-medium">
                    {isUploading ? 'Uploading...' : 'Upload Student Answer'}
                  </p>
                  <p className="text-xs text-gray-500">PDF files only</p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-8 bg-white border-b border-gray-200">
          <div className="flex gap-6">
            <button
              onClick={() => setCurrentTab('answer-key')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                currentTab === 'answer-key'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              Answer Key
            </button>
            <button
              onClick={() => setCurrentTab('grading-results')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                currentTab === 'grading-results'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              Grading Results ({uploadedAnswers.length})
            </button>
            <button
              onClick={() => setCurrentTab('answer-analysis')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                currentTab === 'answer-analysis'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              Answer Analysis
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {currentTab === 'answer-key' && exam.hasAnswerKey && exam.answerKey && (
          <div className="flex-1 overflow-auto px-8 py-6 bg-gray-50">
            {/* Edit Marks Button */}
            <div className="mb-4">
              <button
                onClick={() => setIsEditMarksOpen(true)}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium"
              >
                Edit Marks
              </button>
            </div>

            <div className="space-y-4">
              {answerKeyWithMarks.answer_key && Object.entries(answerKeyWithMarks.answer_key).map(([questionNum, questionData]) => (
                <div key={questionNum} className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <div className="mb-4">
                    <span className="inline-flex items-center justify-center w-10 h-10 bg-blue-500 text-white rounded-full text-base font-bold mr-3">
                      {questionNum}
                    </span>
                    <span className="text-base font-semibold text-gray-800">{questionData.question_text}</span>
                  </div>

                  {questionData.main_answer && (
                    <div className="mb-4 ml-12 bg-green-50 rounded-lg p-4 border border-green-200">
                      <p className="text-sm font-semibold text-green-700 mb-2">Main Answer:</p>
                      <p className="text-sm text-gray-800">{questionData.main_answer}</p>
                    </div>
                  )}

                  {questionData.sub_questions && Object.keys(questionData.sub_questions).length > 0 && (
                    <div className="ml-12 space-y-3">
                      {Object.entries(questionData.sub_questions).map(([subNum, subData]) => (
                        <div key={subNum} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="flex items-start gap-3 flex-1">
                              <span className="inline-flex items-center justify-center min-w-7 h-7 bg-blue-100 text-blue-700 rounded-md text-sm font-bold">
                                {subNum}
                              </span>
                              <p className="text-sm text-gray-800 flex-1 font-medium">{subData.question_text}</p>
                            </div>
                            {subData.marks && (
                              <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-semibold">
                                {subData.marks} marks
                              </span>
                            )}
                          </div>
                          <div className="ml-10 bg-green-50 rounded-lg p-3 border border-green-200">
                            <p className="text-xs font-semibold text-green-700 mb-1">Answer:</p>
                            <p className="text-sm text-gray-800">{subData.answer}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {currentTab === 'grading-results' && (
          <div className="flex-1 overflow-auto px-8 py-6 bg-gray-50">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Student Submissions</h3>

            <div className="space-y-4">
              {uploadedAnswers.map((student) => (
                <div key={student.id} className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold">
                        {student.studentName.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div>
                        <h4 className="text-base font-semibold text-gray-800">{student.studentName}</h4>
                        <p className="text-sm text-gray-600">Uploaded: {student.uploadedAt}</p>
                        <p className="text-sm text-gray-600">File: {student.fileName}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(student.gradingStatus)}`}>
                            {student.gradingStatus}
                          </span>
                          {student.score && (
                            <span className="text-sm font-semibold text-gray-800">
                              Score: {student.score} ({student.percentage}%)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {student.gradingStatus === 'Not Graded' && (
                      <button
                        onClick={() => handleStartGrading(student)}
                        disabled={isGrading}
                        className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors text-sm font-medium disabled:bg-gray-400 disabled:cursor-not-allowed"
                      >
                        {isGrading ? 'Grading...' : 'Start Grading'}
                      </button>
                    )}

                    {student.gradingStatus === 'Graded' && (
                      <button
                        onClick={() => {
                          const result = gradingResults[student.id];
                          if (result) {
                            alert(JSON.stringify(result, null, 2));
                          }
                        }}
                        className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium"
                      >
                        View Details
                      </button>
                    )}
                  </div>

                  {/* Show Grading Results */}
                  {gradingResults[student.id] && (
                    <div className="mt-4 border-t border-gray-200 pt-4">
                      <h5 className="text-sm font-semibold text-gray-800 mb-3">Grading Results:</h5>
                      <div className="space-y-3">
                        {Object.entries(gradingResults[student.id].grading_results).map(([qNum, qResult]) => (
                          <div key={qNum} className="bg-gray-50 rounded-lg p-4">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-semibold text-gray-800">{qNum}</span>
                              <span className="text-sm font-semibold text-gray-800">
                                {qResult.total_marks_obtained}/{qResult.total_marks_possible} marks
                              </span>
                            </div>
                            <div className="space-y-4 ml-4">
                              {Object.entries(qResult.sub_questions).map(([subNum, subResult]) => {
                                // Get question text from answer key
                                const questionText = answerKeyWithMarks?.answer_key?.[qNum]?.sub_questions?.[subNum]?.question_text || '';
                                // Get model answer from answer key
                                const modelAnswer = answerKeyWithMarks?.answer_key?.[qNum]?.sub_questions?.[subNum]?.answer || 'Model answer not available';
                                // Get student's answer
                                const studentAnswer = studentAnswers[student.id]?.[qNum]?.sub_questions?.[subNum]?.answer || 'No answer provided';

                                return (
                                  <div key={subNum} className="border border-gray-200 rounded-lg p-3 bg-white">
                                    <div className="flex items-start gap-2 mb-2">
                                      <span className="font-semibold text-gray-700 mt-0.5">{subNum})</span>
                                      <div className="flex-1">
                                        <div className="flex items-center justify-between mb-2">
                                          <span className="text-sm font-semibold text-gray-800">Question:</span>
                                          <span className="text-sm font-semibold text-gray-700">
                                            {subResult.marks_obtained}/{subResult.total_marks} marks
                                          </span>
                                        </div>
                                        <p className="text-sm text-gray-700 mb-3 bg-blue-50 p-2 rounded">{questionText}</p>

                                        <div className="mb-3">
                                          <span className="text-sm font-semibold text-gray-800">Model Solution:</span>
                                          <p className="text-sm text-gray-700 mt-1 bg-green-50 p-2 rounded border border-green-200">{modelAnswer}</p>
                                        </div>

                                        <div className="mb-3">
                                          <span className="text-sm font-semibold text-gray-800">Student's Answer:</span>
                                          <p className="text-sm text-gray-700 mt-1 bg-yellow-50 p-2 rounded border border-yellow-200">{studentAnswer}</p>
                                        </div>

                                        <div className="space-y-1.5 text-xs">
                                          <p className="bg-green-50 p-2 rounded border border-green-200">
                                            <span className="font-semibold text-green-700">✓ Strength:</span>
                                            <span className="text-gray-700 ml-1">{subResult.strength}</span>
                                          </p>
                                          <p className="bg-red-50 p-2 rounded border border-red-200">
                                            <span className="font-semibold text-red-700">✗ Weakness:</span>
                                            <span className="text-gray-700 ml-1">{subResult.weakness}</span>
                                          </p>
                                          <p className="bg-blue-50 p-2 rounded border border-blue-200">
                                            <span className="font-semibold text-blue-700">→ Improvement:</span>
                                            <span className="text-gray-700 ml-1">{subResult.improvement}</span>
                                          </p>
                                        </div>
                                      </div>
                                    </div>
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
              ))}
            </div>
          </div>
        )}

        {/* Answer Analysis Tab */}
        {currentTab === 'answer-analysis' && (
          <div className="flex-1 overflow-hidden">
            {uploadedAnswers.length > 0 && gradingResults[uploadedAnswers[0].id] ? (
              <AnswerAnalysis
                student={uploadedAnswers[0]}
                answerKeyWithMarks={answerKeyWithMarks}
                gradingResults={gradingResults[uploadedAnswers[0].id]}
                studentAnswers={studentAnswers[uploadedAnswers[0].id]}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <p className="text-gray-500 text-lg mb-2">No graded answers available</p>
                  <p className="text-gray-400 text-sm">Please grade a student's answer first to view the analysis</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Marks Modal */}
      {isEditMarksOpen && (
        <EditMarksModal
          answerKey={answerKeyWithMarks}
          onSave={(updatedAnswerKey) => {
            setAnswerKeyWithMarks(updatedAnswerKey);
            setIsEditMarksOpen(false);
          }}
          onClose={() => setIsEditMarksOpen(false)}
        />
      )}
    </div>
  );
}

// Edit Marks Modal Component
function EditMarksModal({ answerKey, onSave, onClose }) {
  const [marks, setMarks] = useState(() => {
    // Initialize marks from existing answer key
    const initialMarks = {};
    Object.entries(answerKey.answer_key).forEach(([qNum, qData]) => {
      initialMarks[qNum] = {};
      if (qData.sub_questions) {
        Object.keys(qData.sub_questions).forEach(subNum => {
          initialMarks[qNum][subNum] = qData.sub_questions[subNum].marks || 2;
        });
      }
    });
    return initialMarks;
  });

  const handleSave = () => {
    // Update answer key with marks
    const updatedAnswerKey = JSON.parse(JSON.stringify(answerKey));
    Object.entries(marks).forEach(([qNum, subMarks]) => {
      Object.entries(subMarks).forEach(([subNum, markValue]) => {
        if (updatedAnswerKey.answer_key[qNum]?.sub_questions?.[subNum]) {
          updatedAnswerKey.answer_key[qNum].sub_questions[subNum].marks = parseInt(markValue);
        }
      });
    });
    onSave(updatedAnswerKey);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[80vh] overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800">Edit Marks</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <span className="text-2xl">×</span>
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto max-h-[60vh]">
          {Object.entries(answerKey.answer_key).map(([qNum, qData]) => (
            <div key={qNum} className="mb-6">
              <h4 className="font-semibold text-gray-800 mb-3">{qNum}: {qData.question_text}</h4>
              {qData.sub_questions && (
                <div className="space-y-2 ml-6">
                  {Object.entries(qData.sub_questions).map(([subNum, subData]) => (
                    <div key={subNum} className="flex items-center gap-4 bg-gray-50 p-3 rounded">
                      <span className="font-semibold text-gray-700 min-w-8">{subNum})</span>
                      <p className="flex-1 text-sm text-gray-700">{subData.question_text?.substring(0, 100)}...</p>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max="10"
                          value={marks[qNum]?.[subNum] || 2}
                          onChange={(e) => setMarks(prev => ({
                            ...prev,
                            [qNum]: {
                              ...prev[qNum],
                              [subNum]: e.target.value
                            }
                          }))}
                          className="w-16 px-2 py-1 border border-gray-300 rounded text-sm"
                        />
                        <span className="text-sm text-gray-600">marks</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium"
          >
            Save Marks
          </button>
        </div>
      </div>
    </div>
  );
}

export default ExamDetail;
