# Answer Sheet Processing Pipeline

A simple AI-powered pipeline for processing student answer sheets using Marker API and CrewAI.

## Overview

This system automates the process of:
1. Converting student answer sheets (images/PDFs) to markdown using Marker API
2. Mapping answers to question numbers using an AI agent
3. Outputting structured JSON data

## Architecture

```
User Upload → Marker API → CrewAI Agent → Structured Output
(Image/PDF)   (Markdown)   (Mapping)      (JSON)
```

## Installation

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Set up environment variables (optional):
```bash
# Create .env file
MARKER_API_URL=https://your-marker-api.com/api
MARKER_API_KEY=your_api_key_here
OPENAI_API_KEY=your_openai_key
```

## Quick Start

### Basic Usage

```python
from answer_checker.main import AnswerSheetPipeline

# Initialize pipeline
pipeline = AnswerSheetPipeline(
    marker_api_url="https://your-marker-api.com/api",
    marker_api_key="your_api_key"  # Optional
)

# Process answer sheet
result = pipeline.process(
    file_path="student_answer.jpg",
    question_format="Q.1 a), b), c); Q.2 i), ii), iii)"
)

# Print results
print(result['mapped_answers'])
```

### Question Format Examples

```python
# Simple questions (no sub-parts)
"Q.1, Q.2, Q.3"

# Uniform sub-questions
"Q.1 a), b), c); Q.2 a), b), c)"

# Mixed sub-questions
"Q.1 a), b); Q.2 i), ii), iii); Q.3 a), b), c), d)"

# Mixed format
"Q.1; Q.2 a), b); Q.3 i), ii)"
```

## Output Format

The pipeline returns a JSON structure:

```json
{
  "status": "success",
  "mapped_answers": {
    "Q1": {
      "main_answer": "",
      "sub_questions": {
        "a": "Student's answer to Q1 part a",
        "b": "Student's answer to Q1 part b",
        "c": "Student's answer to Q1 part c"
      }
    },
    "Q2": {
      "main_answer": "",
      "sub_questions": {
        "i": "Student's answer to Q2 part i",
        "ii": "Student's answer to Q2 part ii"
      }
    }
  }
}
```

## Project Structure

```
answer_checker/
├── config/
│   ├── agents.yaml          # Agent configuration
│   └── tasks.yaml           # Task definitions
├── services/
│   ├── __init__.py
│   └── marker_api.py        # Marker API client
├── __init__.py
├── crew.py                  # CrewAI setup
└── main.py                  # Main pipeline

requirements.txt             # Dependencies
README.md                    # This file
```

## Configuration

### Agent Configuration (config/agents.yaml)

The AI agent is configured with:
- **Role**: Expert Answer Sheet Analyzer
- **Goal**: Map answers according to question format
- **Backstory**: Experience in organizing assessments

### Task Configuration (config/tasks.yaml)

Defines the mapping task with:
- Input: Markdown content and question format
- Output: Structured JSON with mapped answers

## Components

### 1. MarkerAPIClient
Handles communication with Marker API to convert images to markdown.

### 2. AnswerCheckerCrew
Sets up the CrewAI agent and task for answer mapping.

### 3. AnswerSheetPipeline
Orchestrates the complete pipeline from upload to output.

## Error Handling

The pipeline handles:
- API timeouts and failures
- Invalid file formats
- OCR/markdown parsing errors
- JSON parsing issues

Errors are returned in the result:
```json
{
  "status": "error",
  "error": "Description of error",
  "mapped_answers": null
}
```

## Requirements

- Python 3.8+
- CrewAI 0.80.0+
- Marker API access
- OpenAI API key (for the AI agent)

## Troubleshooting

### Marker API Issues
- Check API URL and key
- Verify file format is supported
- Ensure API is accessible

### AI Agent Issues
- Verify OPENAI_API_KEY is set
- Check markdown content quality
- Adjust question format string

### JSON Parsing Issues
- Review agent output in verbose mode
- Check for formatting inconsistencies
- Verify question format matches actual content

## License

MIT License
