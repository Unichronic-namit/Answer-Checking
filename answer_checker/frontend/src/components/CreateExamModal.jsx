import { useState } from 'react';

function CreateExamModal({ onClose, onExamCreated }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [examData, setExamData] = useState({
    name: '',
    questionPaper: null,
    questionFormat: '',
    totalMarks: '',
    modelSolution: null
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('');

  const handleFileChange = (field, file) => {
    setExamData({ ...examData, [field]: file });
  };

  const handleInputChange = (field, value) => {
    setExamData({ ...examData, [field]: value });
  };

  const nextStep = () => {
    if (currentStep < 4) setCurrentStep(currentStep + 1);
  };

  const prevStep = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleCreate = async () => {
    setIsProcessing(true);

    try {
      let answerKey = null;

      // If model solution is provided, generate answer key automatically
      if (examData.questionPaper && examData.modelSolution) {
        setProcessingStatus('Creating answer key from question paper and model solution...');

        const formData = new FormData();
        formData.append('question_paper', examData.questionPaper);
        formData.append('model_answer', examData.modelSolution);

        const response = await fetch('http://localhost:5000/process-model-answer', {
          method: 'POST',
          body: formData
        });

        if (response.ok) {
          const result = await response.json();
          answerKey = result.result;
          setProcessingStatus('Answer key created successfully!');
        } else {
          console.error('Failed to create answer key');
          setProcessingStatus('Warning: Answer key creation failed, but exam will be created');
        }
      }

      // Create exam
      const newExam = {
        name: examData.name,
        created: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        status: 'Draft',
        questionFormat: examData.questionFormat,
        answerKey: answerKey,
        hasAnswerKey: answerKey !== null
      };

      setProcessingStatus('Exam created successfully!');
      setTimeout(() => {
        onExamCreated(newExam);
        setIsProcessing(false);
      }, 1000);

    } catch (error) {
      console.error('Error creating exam:', error);
      setProcessingStatus('Error: ' + error.message);
      setTimeout(() => {
        setIsProcessing(false);
      }, 2000);
    }
  };

  const steps = [
    { number: 1, title: 'Question Paper' },
    { number: 2, title: 'Marking Schema' },
    { number: 3, title: 'Model Solution' },
    { number: 4, title: 'Review' }
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-2xl mx-4">
        {/* Header */}
        <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-gray-50">
          <h2 className="text-xl font-semibold text-gray-800">Create New Exam</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-800 transition-colors text-xl"
          >
            ✕
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center flex-1">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                      currentStep >= step.number
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {step.number}
                  </div>
                  <span
                    className={`text-sm font-medium ${
                      currentStep >= step.number ? 'text-gray-800' : 'text-gray-500'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={`flex-1 h-0.5 mx-3 ${
                      currentStep > step.number ? 'bg-blue-500' : 'bg-gray-300'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-6 min-h-[300px]">
          {/* Step 1: Upload Question Paper */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Exam Name
                </label>
                <input
                  type="text"
                  value={examData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  placeholder="e.g., Math Final Exam - Class 10"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Upload Question Paper
                </label>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer bg-gray-50">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => handleFileChange('questionPaper', e.target.files[0])}
                    className="hidden"
                    id="question-paper-upload"
                  />
                  <label htmlFor="question-paper-upload" className="cursor-pointer">
                    <div className="text-4xl mb-2">📄</div>
                    <p className="text-sm text-gray-800 font-medium">
                      {examData.questionPaper
                        ? examData.questionPaper.name
                        : 'Click to upload or drag and drop'}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">PDF files only</p>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Marking Schema */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Question Format
                </label>
                <input
                  type="text"
                  value={examData.questionFormat}
                  onChange={(e) => handleInputChange('questionFormat', e.target.value)}
                  placeholder="e.g., Q.1 i) ii) iii) iv) v); Q.2 i) ii) iii)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Specify the numbering format for questions and sub-questions
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Total Marks
                </label>
                <input
                  type="number"
                  value={examData.totalMarks}
                  onChange={(e) => handleInputChange('totalMarks', e.target.value)}
                  placeholder="e.g., 100"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          )}

          {/* Step 3: Model Solution */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Upload Model Solution (Optional)
                </label>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer bg-gray-50">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => handleFileChange('modelSolution', e.target.files[0])}
                    className="hidden"
                    id="model-solution-upload"
                  />
                  <label htmlFor="model-solution-upload" className="cursor-pointer">
                    <div className="text-4xl mb-2">📋</div>
                    <p className="text-sm text-gray-800 font-medium">
                      {examData.modelSolution
                        ? examData.modelSolution.name
                        : 'Click to upload or drag and drop'}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">PDF files only (optional)</p>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Review */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div>
                  <p className="text-xs text-gray-500">Exam Name</p>
                  <p className="text-sm font-medium text-gray-800">{examData.name || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Question Paper</p>
                  <p className="text-sm font-medium text-gray-800">
                    {examData.questionPaper ? examData.questionPaper.name : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Question Format</p>
                  <p className="text-sm font-medium text-gray-800">
                    {examData.questionFormat || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Marks</p>
                  <p className="text-sm font-medium text-gray-800">
                    {examData.totalMarks || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Model Solution</p>
                  <p className="text-sm font-medium text-gray-800">
                    {examData.modelSolution ? examData.modelSolution.name : 'Not provided'}
                  </p>
                </div>
              </div>

              {/* AI Processing Info */}
              {examData.questionPaper && examData.modelSolution && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-800 font-medium mb-1">AI Answer Key Generation</p>
                  <p className="text-xs text-blue-600">
                    When you click "Create Exam", our AI will automatically:
                  </p>
                  <ul className="text-xs text-blue-600 mt-2 ml-4 list-disc">
                    <li>Extract question text from question paper</li>
                    <li>Extract answers from model solution</li>
                    <li>Create a complete answer key with questions + answers</li>
                    <li>Auto-detect question format</li>
                  </ul>
                </div>
              )}

              {/* Processing Status */}
              {isProcessing && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-green-500 border-t-transparent"></div>
                    <p className="text-sm text-green-800 font-medium">{processingStatus}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-6 py-4 flex items-center justify-between bg-gray-50">
          <button
            onClick={prevStep}
            disabled={currentStep === 1}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              currentStep === 1
                ? 'text-gray-400 cursor-not-allowed'
                : 'text-gray-700 hover:bg-gray-200'
            }`}
          >
            ← Back
          </button>

          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-md transition-colors text-sm font-medium"
            >
              Cancel
            </button>
            {currentStep < 4 ? (
              <button
                onClick={nextStep}
                className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 transition-colors text-sm font-medium"
              >
                Next →
              </button>
            ) : (
              <button
                onClick={handleCreate}
                disabled={isProcessing}
                className={`px-4 py-2 rounded-md transition-colors text-sm font-medium ${
                  isProcessing
                    ? 'bg-gray-400 text-white cursor-not-allowed'
                    : 'bg-black text-white hover:bg-gray-800'
                }`}
              >
                {isProcessing ? 'Processing...' : 'Create Exam'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default CreateExamModal;
