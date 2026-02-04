import React, { useState, useEffect, useRef } from 'react';
import { Document, Page } from 'react-pdf';
import { pdfjs } from 'react-pdf';

// Configure worker to match react-pdf's bundled version
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function AnswerAnalysis({
  student,
  answerKeyWithMarks,
  gradingResults,
  studentAnswers
}) {
  const [numPages, setNumPages] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [pdfData, setPdfData] = useState(null);
  const [markerData, setMarkerData] = useState(null);
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [boundingBoxes, setBoundingBoxes] = useState([]);
  const canvasRef = useRef(null);
  const pdfContainerRef = useRef(null);

  // Extract student file name from the student object
  const studentFileName = student?.fileName?.replace('.pdf', '') || 'Jangid Kumkum-3-8';

  // Load PDF and Marker JSON data
  useEffect(() => {
    const loadData = async () => {
      try {
        // Load Marker API JSON data
        const markerResponse = await fetch(
          `http://localhost:5000/upload/${studentFileName}.pdf.json`
        );
        const markerJson = await markerResponse.json();
        setMarkerData(markerJson);

        // Extract bounding boxes for answers
        const boxes = extractAnswerBoxes(markerJson);
        setBoundingBoxes(boxes);

        // Set initial selected question
        if (boxes.length > 0) {
          setSelectedQuestion(boxes[0].questionId);
        }
      } catch (error) {
        console.error('Error loading data:', error);
      }
    };

    loadData();
  }, [studentFileName]);

  // Extract answer bounding boxes from Marker API JSON
  const extractAnswerBoxes = (markerJson) => {
    const boxes = [];

    if (!markerJson?.children) return boxes;

    markerJson.children.forEach((page, pageIndex) => {
      if (!page.children) return;

      // Track current main question (Q1, Q2, etc.) and sub-question (i, ii, iii)
      let currentMainQ = null;
      let currentSubQ = null;
      let answerStarted = false;

      page.children.forEach((block, blockIndex) => {
        if (!block.html) return;

        const text = block.html.replace(/<[^>]*>/g, '').trim(); // Strip HTML tags

        // Detect main question number like "1." or "2."
        const mainQMatch = text.match(/^(\d+)\.$/);
        if (mainQMatch) {
          currentMainQ = `Q${mainQMatch[1]}`;
          currentSubQ = null;
          answerStarted = false;
          return;
        }

        // Detect sub-question numbers like "(i)", "(ii)", "(iii)", etc.
        const subQMatch = text.match(/^\(([ivx]+)\)$/i);
        if (subQMatch) {
          currentSubQ = subQMatch[1];
          answerStarted = false;
          return;
        }

        // Detect "Ans:-" or "Ans:" to mark the start of an answer
        if (text.match(/^Ans[:\-]/i)) {
          answerStarted = true;
          return;
        }

        // If we have both main Q and sub Q, and answer has started, this is an answer block
        if (currentMainQ && currentSubQ && answerStarted && block.bbox && text.length > 0) {
          boxes.push({
            questionId: `${currentMainQ}.${currentSubQ}`,
            mainQuestion: currentMainQ,
            subQuestion: currentSubQ,
            page: pageIndex + 1,
            bbox: block.bbox,
            polygon: block.polygon,
            text: text
          });
          answerStarted = false; // Reset for next question
        }
      });
    });

    return boxes;
  };

  // Draw bounding boxes on canvas
  useEffect(() => {
    if (!canvasRef.current || !boundingBoxes.length || !pdfContainerRef.current || !markerData) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pdfContainer = pdfContainerRef.current;
    const pdfElement = pdfContainer.querySelector('.react-pdf__Page__canvas');

    if (!pdfElement) return;

    // Set canvas size to match PDF
    canvas.width = pdfElement.width;
    canvas.height = pdfElement.height;

    // Calculate scale factor between original PDF size and rendered size
    // Get the page's original dimensions from Marker JSON
    const currentPageData = markerData.children?.find((p, idx) => (idx + 1) === currentPage);
    if (!currentPageData || !currentPageData.bbox) return;

    const [origX, origY, origX2, origY2] = currentPageData.bbox;
    const origWidth = origX2 - origX;
    const origHeight = origY2 - origY;

    const scaleFactorX = canvas.width / origWidth;
    const scaleFactorY = canvas.height / origHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw boxes for current page
    const currentPageBoxes = boundingBoxes.filter(box => box.page === currentPage);

    currentPageBoxes.forEach(box => {
      const [x, y, x2, y2] = box.bbox;
      const isSelected = box.questionId === selectedQuestion;

      // Scale coordinates from original PDF size to rendered canvas size
      const scaledX = x * scaleFactorX;
      const scaledY = y * scaleFactorY;
      const scaledWidth = (x2 - x) * scaleFactorX;
      const scaledHeight = (y2 - y) * scaleFactorY;

      // Draw box
      ctx.strokeStyle = isSelected ? '#2563eb' : '#3b82f6';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeRect(scaledX, scaledY, scaledWidth, scaledHeight);

      // Fill with semi-transparent color if selected
      if (isSelected) {
        ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
        ctx.fillRect(scaledX, scaledY, scaledWidth, scaledHeight);
      }
    });
  }, [currentPage, boundingBoxes, selectedQuestion, scale, markerData]);

  // Handle canvas click
  const handleCanvasClick = (e) => {
    if (!markerData || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Calculate scale factor
    const currentPageData = markerData.children?.find((p, idx) => (idx + 1) === currentPage);
    if (!currentPageData || !currentPageData.bbox) return;

    const [origX, origY, origX2, origY2] = currentPageData.bbox;
    const origWidth = origX2 - origX;
    const origHeight = origY2 - origY;

    const scaleFactorX = canvas.width / origWidth;
    const scaleFactorY = canvas.height / origHeight;

    // Check which box was clicked
    const currentPageBoxes = boundingBoxes.filter(box => box.page === currentPage);

    for (const box of currentPageBoxes) {
      const [bx, by, bx2, by2] = box.bbox;
      const scaledX = bx * scaleFactorX;
      const scaledY = by * scaleFactorY;
      const scaledWidth = (bx2 - bx) * scaleFactorX;
      const scaledHeight = (by2 - by) * scaleFactorY;

      if (x >= scaledX && x <= scaledX + scaledWidth &&
          y >= scaledY && y <= scaledY + scaledHeight) {
        setSelectedQuestion(box.questionId);
        break;
      }
    }
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
  };

  // Get grading data for selected question
  const getSelectedQuestionData = () => {
    if (!selectedQuestion || !gradingResults || !answerKeyWithMarks || !studentAnswers) {
      return null;
    }

    // Parse selectedQuestion format "Q1.i" to get main question and sub-question
    const [mainQuestionNum, subQuestionNum] = selectedQuestion.split('.');
    if (!mainQuestionNum || !subQuestionNum) return null;

    // Get the grading data for this question
    const questionData = gradingResults.grading_results?.[mainQuestionNum]?.sub_questions?.[subQuestionNum];
    if (!questionData) return null;

    return {
      questionNum: mainQuestionNum,
      subQuestionNum: subQuestionNum,
      questionText: answerKeyWithMarks?.answer_key?.[mainQuestionNum]?.sub_questions?.[subQuestionNum]?.question_text || '',
      modelAnswer: answerKeyWithMarks?.answer_key?.[mainQuestionNum]?.sub_questions?.[subQuestionNum]?.answer || '',
      studentAnswer: studentAnswers?.[mainQuestionNum]?.sub_questions?.[subQuestionNum]?.answer || '',
      grading: questionData
    };
  };

  const selectedData = getSelectedQuestionData();

  return (
    <div className="flex h-full bg-gray-50">
      {/* Left Panel - PDF Viewer */}
      <div className="w-[60%] bg-gray-100 p-4 border-r border-gray-300 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Student Answer Sheet</h3>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Viewing: {student?.studentName || 'Unknown'}</span>
          </div>
        </div>

        {/* PDF Container */}
        <div className="flex-1 overflow-auto bg-white rounded-lg shadow-lg p-4 relative">
          <div ref={pdfContainerRef} className="relative inline-block">
            <Document
              file={`http://localhost:5000/upload/${studentFileName}.pdf`}
              onLoadSuccess={onDocumentLoadSuccess}
              loading={<div className="text-center p-8">Loading PDF...</div>}
              error={<div className="text-center p-8 text-red-600">Error loading PDF</div>}
            >
              <Page
                pageNumber={currentPage}
                scale={scale}
                renderTextLayer={false}
                renderAnnotationLayer={false}
              />
            </Document>

            {/* Canvas overlay for bounding boxes */}
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="absolute top-0 left-0 cursor-pointer"
              style={{ pointerEvents: 'auto' }}
            />
          </div>
        </div>

        {/* Controls */}
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage <= 1}
              className="px-3 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              &lt; Prev
            </button>
            <span className="text-sm text-gray-600">
              Page {currentPage} of {numPages || '?'}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(numPages || 1, prev + 1))}
              disabled={currentPage >= (numPages || 1)}
              className="px-3 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              Next &gt;
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Zoom:</span>
            {[0.5, 0.75, 1.0, 1.25, 1.5].map(zoomLevel => (
              <button
                key={zoomLevel}
                onClick={() => setScale(zoomLevel)}
                className={`px-2 py-1 text-sm rounded ${
                  scale === zoomLevel
                    ? 'bg-blue-500 text-white'
                    : 'bg-white border border-gray-300 hover:bg-gray-50'
                }`}
              >
                {Math.round(zoomLevel * 100)}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel - Analysis */}
      <div className="w-[40%] bg-white p-6 overflow-y-auto">
        {selectedData ? (
          <div className="space-y-4">
            {/* Header */}
            <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 z-10">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-gray-800">
                  {selectedData.questionNum} ({selectedData.subQuestionNum})
                </h3>
                <span className="text-lg font-semibold text-gray-700">
                  {selectedData.grading.marks_obtained}/{selectedData.grading.total_marks} marks
                </span>
              </div>
            </div>

            {/* Question */}
            <div>
              <h4 className="text-sm font-semibold text-gray-800 mb-2">Question:</h4>
              <div className="bg-blue-50 p-3 rounded border border-blue-200">
                <p className="text-sm text-gray-700">{selectedData.questionText}</p>
              </div>
            </div>

            {/* Model Solution */}
            <div>
              <h4 className="text-sm font-semibold text-gray-800 mb-2">Model Solution:</h4>
              <div className="bg-green-50 p-3 rounded border border-green-200">
                <p className="text-sm text-gray-700">{selectedData.modelAnswer}</p>
              </div>
            </div>

            {/* Student's Answer */}
            <div>
              <h4 className="text-sm font-semibold text-gray-800 mb-2">Student's Answer:</h4>
              <div className="bg-yellow-50 p-3 rounded border border-yellow-200">
                <p className="text-sm text-gray-700">{selectedData.studentAnswer}</p>
              </div>
            </div>

            {/* Feedback */}
            <div className="space-y-2">
              <div className="bg-green-50 p-3 rounded border border-green-200">
                <p className="text-xs">
                  <span className="font-semibold text-green-700">✓ Strength:</span>
                  <span className="text-gray-700 ml-1">{selectedData.grading.strength}</span>
                </p>
              </div>

              <div className="bg-red-50 p-3 rounded border border-red-200">
                <p className="text-xs">
                  <span className="font-semibold text-red-700">✗ Weakness:</span>
                  <span className="text-gray-700 ml-1">{selectedData.grading.weakness}</span>
                </p>
              </div>

              <div className="bg-blue-50 p-3 rounded border border-blue-200">
                <p className="text-xs">
                  <span className="font-semibold text-blue-700">→ Improvement:</span>
                  <span className="text-gray-700 ml-1">{selectedData.grading.improvement}</span>
                </p>
              </div>
            </div>

            {/* Navigation */}
            <div className="pt-4 border-t border-gray-200 flex justify-between">
              <button
                onClick={() => {
                  const currentIndex = boundingBoxes.findIndex(b => b.questionId === selectedQuestion);
                  if (currentIndex > 0) {
                    setSelectedQuestion(boundingBoxes[currentIndex - 1].questionId);
                  }
                }}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 text-sm font-medium"
              >
                ← Previous Question
              </button>
              <button
                onClick={() => {
                  const currentIndex = boundingBoxes.findIndex(b => b.questionId === selectedQuestion);
                  if (currentIndex < boundingBoxes.length - 1) {
                    setSelectedQuestion(boundingBoxes[currentIndex + 1].questionId);
                  }
                }}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm font-medium"
              >
                Next Question →
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center text-gray-500 mt-8">
            {selectedQuestion ? (
              <div>
                <p className="text-lg font-semibold mb-2">Question {selectedQuestion}</p>
                <p className="text-sm">No grading data available for this question</p>
                <p className="text-xs mt-2 text-gray-400">This question may not have been graded yet</p>
              </div>
            ) : (
              <p>Click on a blue box in the PDF to view analysis</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
