import { useState } from 'react';
import Dashboard from './components/Dashboard';
import ExamDetail from './components/ExamDetail';

function NotionApp() {
  const [currentView, setCurrentView] = useState('dashboard'); // 'dashboard' or 'exam-detail'
  const [selectedExam, setSelectedExam] = useState(null);

  // Lift exams state to parent so it persists across navigation
  const [exams, setExams] = useState([
    {
      id: 1,
      name: '12th Pre-Board Exam - 2 English Core (Latest)',
      created: 'Jan 20, 2026',
      status: 'Active',
      studentsSubmitted: 0,
      questionFormat: 'Q.1 i), ii), iii); Q.2 i), ii)',
      hasAnswerKey: true,
      answerKey: {
        "question_format": "Q.1 i), ii), iii); Q.2 i), ii)",
        "answer_key": {
          "Q1": {
            "question_text": "Read the following passage. Answer the following questions, based on the passage above.",
            "main_answer": "",
            "sub_questions": {
              "i": {
                "question_text": "According to paragraph 1, how does the variation in altitude affect the ecosystems of the Himalayas?",
                "answer": "The variation in altitude in the Himalayas creates diverse ecosystems, from snow-covered peaks to forests at lower elevations, allowing for a range of flora and fauna."
              },
              "ii": {
                "question_text": "How does the author describe the relationship between the people of the Himalayas and their environment, as mentioned in paragraph 2?",
                "answer": "The people of the Himalayas have adapted to the difficult environment by practicing terrace farming and depending on livestock, while some have turned to tourism."
              },
              "iii": {
                "question_text": "Read and complete the following sentence suitably. The phrase \"terrace farming\" in paragraph 2 refers to the agricultural practice of creating steps on the slopes of hills to grow crops. Choose the correct response from the two options to complete the sentence. Terrace farming is essential in the Himalayas because _____.",
                "answer": "(A) it prevents soil erosion and makes arable land available on the steep slopes."
              },
              "iv": {
                "question_text": "Complete the following with ONE example, with reference to paragraph 3 : The monsoon season in the Himalayas brings _____.",
                "answer": "The monsoon season in the Himalayas brings both the replenishment of rivers and risks like landslides and floods that threaten villages."
              },
              "v": {
                "question_text": "Why does the writer emphasize the importance of the glaciers in paragraph 4?",
                "answer": "(B) They are a major source of freshwater for the region and beyond."
              },
              "vi": {
                "question_text": "Provide ONE textual evidence with reference to paragraph 4, to support the following : Climate change is seriously affecting the Himalayan glaciers.",
                "answer": "Textual evidence : \\\"However, climate change poses a serious threat to the glaciers, which are melting at an alarming rate.\\\""
              },
              "vii": {
                "question_text": "In the line, 'The sheer scale of the mountains' (Paragraph 5), what does the phrase 'sheer scale' suggest about the Himalayas?",
                "answer": "The phrase 'sheer scale' suggests that the Himalayas are immense and overwhelming in size. The towering peaks and expansive landscapes create a sense of vastness and grandeur, evoking awe and wonder for those who visit or view them from afar."
              },
              "viii": {
                "question_text": "Complete the analogy with ONE word from paragraph 1 : snow leopard: fauna :: dense forests: _____",
                "answer": "(C) flora"
              },
              "ix": {
                "question_text": "Why is it fair to say that the statement 'the Himalayas are also a spiritual haven' in paragraph 5 uses descriptive language?",
                "answer": "(A) It highlights the cultural significance of the Himalayas."
              },
              "x": {
                "question_text": "Assess the potential challenges or benefits of balancing conservation efforts with the needs of the local communities, as suggested in paragraph 4.",
                "answer": "One benefit of balancing conservation efforts with the needs of local communities is the protection of glaciers while ensuring water access. A challenge could be managing tourism and development without further damaging the environment."
              }
            }
          },
          "Q2": {
            "question_text": "Read the following carefully. Answer the following questions, based on given passage.",
            "main_answer": "",
            "sub_questions": {
              "i": {
                "question_text": "Complete the following suitably. In the introduction, the researcher links global literacy rates with educational policy to highlight _____.",
                "answer": "The impact of educational policy on reducing regional disparities in literacy rates."
              },
              "ii": {
                "question_text": "What would the following be classified as? To explore the factors contributing to literacy rate disparities between developed and developing countries. Select the appropriate response.",
                "answer": "(D) Primary objective"
              },
              "iii": {
                "question_text": "Give two points to support why gender disparity was included as a focus in the study on literacy rates.",
                "answer": "Two points to support why gender disparity was included as a focus in the study on literacy rates: 1. Females, particularly in developing countries, have lower literacy rates due to cultural norms and limited access to education, which contributes to overall lower literacy rates. 2. Closing the gender literacy gap is essential for achieving higher literacy rates and social equity in these regions."
              },
              "iv": {
                "question_text": "Paragraph 3 includes words – 'poverty' and 'social inequality.' Classify the following sentences as 'poverty' or 'social inequality': Sentence 1: Lack of funds to build schools in rural areas affects literacy rates. Sentence 2: Girls in developing countries are often denied education due to cultural norms.",
                "answer": "Sentence 1: Poverty Sentence 2: Social inequality"
              },
              "v": {
                "question_text": "Read the following : Ravi lives in a rural area in a developing country, where the literacy rate is 60%. His sister, Priya, faces additional barriers due to gender disparity, as only 70% of females in their country are literate. Select the option that identifies the correct factors affecting Ravi and Priya's literacy rates.",
                "answer": "(A) Geographic disparity and gender disparity"
              },
              "vi": {
                "question_text": "Although rural and urban areas both show significant differences in literacy rates, why is the literacy rate in rural areas much lower?",
                "answer": "The literacy rate in rural areas is much lower due to limited access to schools, lack of infrastructure, and poverty, which disproportionately affects education in these regions."
              },
              "vii": {
                "question_text": "Analyse how targeted interventions in rural areas and among females can significantly improve literacy rates in developing regions.",
                "answer": "Targeted interventions such as building more schools in rural areas, providing scholarships for girls, and improving teacher training can significantly raise literacy rates. By addressing geographic and gender disparities, developing regions can close the gap with developed countries."
              },
              "viii": {
                "question_text": "What is the ultimate goal for stakeholders, based on the insights from the study?",
                "answer": "(B) Close the literacy gap between developed and developing countries"
              }
            }
          }
        }
      }
    },
    {
      id: 2,
      name: '12th Pre-Board Exam - 2 English Core (First)',
      created: 'Jan 20, 2026',
      status: 'Active',
      studentsSubmitted: 0,
      questionFormat: 'Q.1 i) ii) iii), Q.2 i) ii)',
      hasAnswerKey: true,
      answerKey: {
        "question_format": "Q.1 i) ii) iii), Q.2 i) ii)",
        "answer_key": {
          "Q1": {
            "question_text": "Read the following passage. Answer the following questions, based on the passage above.",
            "main_answer": "",
            "sub_questions": {
              "i": {
                "question_text": "According to paragraph 1, how does the variation in altitude affect the ecosystems of the Himalayas?",
                "answer": "The variation in altitude in the Himalayas creates diverse ecosystems, from snow-covered peaks to forests at lower elevations, allowing for a range of flora and fauna."
              },
              "ii": {
                "question_text": "How does the author describe the relationship between the people of the Himalayas and their environment, as mentioned in paragraph 2?",
                "answer": "The people of the Himalayas have adapted to the difficult environment by practicing terrace farming and depending on livestock, while some have turned to tourism."
              },
              "iii": {
                "question_text": "The phrase \\\"terrace farming\\\" in paragraph 2 refers to the agricultural practice of creating steps on the slopes of hills to grow crops. Choose the correct response from the two options to complete the sentence. Terrace farming is essential in the Himalayas because _____.",
                "answer": "(A) it prevents soil erosion and makes arable land available on the steep slopes."
              },
              "iv": {
                "question_text": "Complete the following with ONE example, with reference to paragraph 3 : The monsoon season in the Himalayas brings _____.",
                "answer": "The monsoon season in the Himalayas brings both the replenishment of rivers and risks like landslides and floods that threaten villages."
              },
              "v": {
                "question_text": "Why does the writer emphasize the importance of the glaciers in paragraph 4?",
                "answer": "(B) They are a major source of freshwater for the region and beyond."
              },
              "vi": {
                "question_text": "Provide ONE textual evidence with reference to paragraph 4, to support the following : Climate change is seriously affecting the Himalayan glaciers.",
                "answer": "Textual evidence : \\\"However, climate change poses a serious threat to the glaciers, which are melting at an alarming rate.\\\""
              },
              "vii": {
                "question_text": "In the line, 'The sheer scale of the mountains' (Paragraph 5), what does the phrase 'sheer scale' suggest about the Himalayas?",
                "answer": "The phrase 'sheer scale' suggests that the Himalayas are immense and overwhelming in size. The towering peaks and expansive landscapes create a sense of vastness and grandeur, evoking awe and wonder for those who visit or view them from afar."
              },
              "viii": {
                "question_text": "Complete the analogy with ONE word from paragraph 1 : snow leopard: fauna :: dense forests: _____",
                "answer": "(C) flora"
              },
              "ix": {
                "question_text": "Why is it fair to say that the statement 'the Himalayas are also a spiritual haven' in paragraph 5 uses descriptive language?",
                "answer": "(A) It highlights the cultural significance of the Himalayas."
              },
              "x": {
                "question_text": "Assess the potential challenges or benefits of balancing conservation efforts with the needs of the local communities, as suggested in paragraph 4.",
                "answer": "One benefit of balancing conservation efforts with the needs of local communities is the protection of glaciers while ensuring water access. A challenge could be managing tourism and development without further damaging the environment."
              }
            }
          },
          "Q2": {
            "question_text": "Read the following carefully. Answer the following questions, based on given passage.",
            "main_answer": "",
            "sub_questions": {
              "i": {
                "question_text": "Complete the following suitably. In the introduction, the researcher links global literacy rates with educational policy to highlight _____.",
                "answer": "The impact of educational policy on reducing regional disparities in literacy rates."
              },
              "ii": {
                "question_text": "What would the following be classified as? To explore the factors contributing to literacy rate disparities between developed and developing countries. Select the appropriate response.",
                "answer": "(D) Primary objective"
              },
              "iii": {
                "question_text": "Give two points to support why gender disparity was included as a focus in the study on literacy rates.",
                "answer": "Two points to support why gender disparity was included as a focus in the study on literacy rates: 1. Females, particularly in developing countries, have lower literacy rates due to cultural norms and limited access to education, which contributes to overall lower literacy rates. 2. Closing the gender literacy gap is essential for achieving higher literacy rates and social equity in these regions."
              },
              "iv": {
                "question_text": "Paragraph 3 includes words – 'poverty' and 'social inequality.' Classify the following sentences as 'poverty' or 'social inequality': Sentence 1: Lack of funds to build schools in rural areas affects literacy rates. Sentence 2: Girls in developing countries are often denied education due to cultural norms.",
                "answer": "Sentence 1: Poverty Sentence 2: Social inequality"
              },
              "v": {
                "question_text": "Read the following : Ravi lives in a rural area in a developing country, where the literacy rate is 60%. His sister, Priya, faces additional barriers due to gender disparity, as only 70% of females in their country are literate. Select the option that identifies the correct factors affecting Ravi and Priya's literacy rates.",
                "answer": "(A) Geographic disparity and gender disparity"
              },
              "vi": {
                "question_text": "Although rural and urban areas both show significant differences in literacy rates, why is the literacy rate in rural areas much lower?",
                "answer": "The literacy rate in rural areas is much lower due to limited access to schools, lack of infrastructure, and poverty, which disproportionately affects education in these regions."
              },
              "vii": {
                "question_text": "Analyse how targeted interventions in rural areas and among females can significantly improve literacy rates in developing regions.",
                "answer": "Targeted interventions such as building more schools in rural areas, providing scholarships for girls, and improving teacher training can significantly raise literacy rates. By addressing geographic and gender disparities, developing regions can close the gap with developed countries."
              },
              "viii": {
                "question_text": "What is the ultimate goal for stakeholders, based on the insights from the study?",
                "answer": "(B) Close the literacy gap between developed and developing countries"
              }
            }
          }
        }
      }
    }
  ]);

  const openExam = (exam) => {
    setSelectedExam(exam);
    setCurrentView('exam-detail');
  };

  const backToDashboard = () => {
    setCurrentView('dashboard');
    setSelectedExam(null);
  };

  const handleExamCreated = (newExam) => {
    setExams([{ ...newExam, id: exams.length + 1, studentsSubmitted: 0 }, ...exams]);
  };

  return (
    <>
      {currentView === 'dashboard' && (
        <Dashboard
          exams={exams}
          onOpenExam={openExam}
          onExamCreated={handleExamCreated}
        />
      )}
      {currentView === 'exam-detail' && selectedExam && (
        <ExamDetail exam={selectedExam} onBack={backToDashboard} />
      )}
    </>
  );
}

export default NotionApp;
