import { useState } from 'react';
import { answerAPI } from './api';

function SimpleApp() {
  const [file, setFile] = useState(null);
  const [questionFormat, setQuestionFormat] = useState('Q.1 i), ii), iii), iv), v), vi), vii), viii), ix), x); Q.2 i), ii), iii), iv), v), vi), vii), viii)');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [processedList, setProcessedList] = useState([]);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      alert('Please select a file');
      return;
    }

    setProcessing(true);
    setResult(null);

    try {
      const response = await answerAPI.processAnswer(file, questionFormat);
      setResult(response);

      // Refresh the list
      loadProcessedList();
    } catch (error) {
      setResult({
        success: false,
        error: error.message
      });
    } finally {
      setProcessing(false);
    }
  };

  const loadProcessedList = async () => {
    try {
      const response = await answerAPI.listProcessed();
      if (response.success) {
        setProcessedList(response.students);
      }
    } catch (error) {
      console.error('Failed to load processed list:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Answer Sheet Processor</h1>
          <p className="text-gray-600 mt-2">Upload student answer sheets and get mapped answers</p>
        </div>

        {/* Upload Form */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Process Answer Sheet</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* File Upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Student Answer Sheet
              </label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500
                  file:mr-4 file:py-2 file:px-4
                  file:rounded file:border-0
                  file:text-sm file:font-semibold
                  file:bg-blue-50 file:text-blue-700
                  hover:file:bg-blue-100"
              />
              {file && (
                <p className="mt-2 text-sm text-gray-600">
                  Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
                </p>
              )}
            </div>

            {/* Question Format */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Question Format
              </label>
              <textarea
                value={questionFormat}
                onChange={(e) => setQuestionFormat(e.target.value)}
                rows={3}
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                placeholder="Q.1 i), ii), iii); Q.2 i), ii), iii)"
              />
              <p className="mt-1 text-xs text-gray-500">
                Example: Q.1 i), ii), iii), iv), v); Q.2 i), ii), iii)
              </p>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={processing || !file}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
            >
              {processing ? 'Processing...' : 'Process Answer Sheet'}
            </button>
          </form>
        </div>

        {/* Result */}
        {result && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Result</h2>

              {result.success ? (
                <div>
                  <div className="bg-green-50 border border-green-200 rounded p-4 mb-4">
                    <p className="text-green-800 font-medium">✓ Processing Successful!</p>
                    <p className="text-green-600 text-sm mt-1">
                      Status: {result.result.status}
                    </p>
                  </div>

                  {/* Raw Extractions */}
                  {result.result.raw_extractions && (
                    <div className="mb-6">
                      <h3 className="font-semibold text-lg mb-3">Dual Text Extraction</h3>
                      <div className="grid grid-cols-2 gap-4">
                        {/* Marker API Extraction */}
                        <div className="border rounded p-4 bg-blue-50">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold text-blue-700">Marker API (OCR)</h4>
                            <span className="text-xs text-blue-600">
                              {result.result.raw_extractions.marker_length} chars
                            </span>
                          </div>
                          <div className="bg-white rounded p-3 max-h-64 overflow-y-auto">
                            <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono">
                              {result.result.raw_extractions.marker || '[Not available]'}
                            </pre>
                          </div>
                        </div>

                        {/* GPT-4 Extraction */}
                        <div className="border rounded p-4 bg-green-50">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold text-green-700">GPT-4 Vision</h4>
                            <span className="text-xs text-green-600">
                              {result.result.raw_extractions.gpt4_length} chars
                            </span>
                          </div>
                          <div className="bg-white rounded p-3 max-h-64 overflow-y-auto">
                            <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono">
                              {result.result.raw_extractions.gpt4 || '[Not available]'}
                            </pre>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                {result.result.mapped_answers && (
                  <div className="space-y-4">
                    <h3 className="font-semibold text-lg">Mapped Answers:</h3>
                    {Object.entries(result.result.mapped_answers).map(([qNum, qData]) => (
                      <div key={qNum} className="border rounded p-4 bg-gray-50">
                        <h4 className="font-semibold text-blue-600 mb-2">{qNum}</h4>

                        {qData.main_answer && (
                          <div className="mb-2">
                            <p className="text-sm font-medium text-gray-700">Main Answer:</p>
                            <p className="text-sm text-gray-600">{qData.main_answer}</p>
                          </div>
                        )}

                        {qData.sub_questions && Object.keys(qData.sub_questions).length > 0 && (
                          <div>
                            <p className="text-sm font-medium text-gray-700 mb-1">Sub-questions:</p>
                            {Object.entries(qData.sub_questions).map(([subId, answerObj]) => {
                              const answerText = typeof answerObj === 'string' ? answerObj : answerObj.answer;
                              const source = typeof answerObj === 'object' ? answerObj.source : null;

                              return (
                                <div key={subId} className="ml-4 mb-2 flex items-start gap-2">
                                  <span className="font-medium text-gray-700">{subId})</span>
                                  <div className="flex-1">
                                    <span className="text-gray-600">{answerText}</span>
                                    {source && (
                                      <span className={`ml-2 px-2 py-0.5 text-xs rounded ${
                                        source === 'marker' ? 'bg-blue-100 text-blue-700' :
                                        source === 'gpt4' ? 'bg-green-100 text-green-700' :
                                        source === 'both' ? 'bg-purple-100 text-purple-700' :
                                        'bg-gray-100 text-gray-700'
                                      }`}>
                                        {source === 'marker' ? 'Marker API' :
                                         source === 'gpt4' ? 'GPT-4' :
                                         source === 'both' ? 'Both' : source}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                </div>
              ) : (
                <div className="bg-red-50 border border-red-200 rounded p-4">
                  <p className="text-red-800 font-medium">✗ Processing Failed</p>
                  <p className="text-red-600 text-sm mt-1">{result.error}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Processed List */}
        {processedList.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">
              Processed Students ({processedList.length})
            </h2>
            <div className="space-y-2">
              {processedList.map((student, idx) => (
                <div key={idx} className="border-l-4 border-blue-500 pl-4 py-2 bg-gray-50">
                  <p className="font-medium">{student.filename}</p>
                  <p className="text-sm text-gray-600">
                    Processed: {new Date(student.processed_at).toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-500">
                    Status: {student.result.status}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SimpleApp;
