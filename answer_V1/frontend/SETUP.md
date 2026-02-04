# Homework Assignment Frontend

This is the React frontend for the homework assignment system. It connects to the Flask backend to manage assignments.

## Tech Stack
- React 19 with hooks and functional components
- Vite for fast development and building
- Tailwind CSS 4 for styling

## Setup Instructions

### 1. Install Dependencies
```bash
cd frontend
npm install
```

### 2. Start the Development Server
```bash
npm run dev
```

The frontend will start at `http://localhost:5173`

### 3. Start the Backend
In a separate terminal, navigate to the Answer Checking folder and start the Flask backend:

```bash
# Install flask-cors if not already installed
pip install flask-cors

# Start the Flask server
python app.py
```

The backend will start at `http://localhost:5000`

## Features

### Left Sidebar
- **Homework** button for navigation
- School workspace branding

### Main Content Area
- **Assignment List**: Displays all assignments with:
  - Assignment name
  - Class/Section
  - Creation date
  - Status (Active/Completed)
  - Grading progress (students graded/submitted)

### Create Assignment
- Click "Create Assignment" button (top right)
- Fill in the form:
  - Assignment Name (e.g., "Quiz -1")
  - Class/Section (e.g., "10-A")
  - Upload Question Paper (PDF/DOCX)
  - Upload Solution Paper (PDF/DOCX)
- Submit to create the assignment

## Project Structure

```
frontend/
├── src/
│   ├── App.jsx              # Main component with sidebar and assignment list
│   ├── CreateAssignmentModal.jsx  # Modal for creating new assignments
│   ├── api.js               # API service to connect to Flask backend
│   ├── index.css            # Tailwind CSS imports
│   └── main.jsx             # Entry point
├── tailwind.config.js       # Tailwind configuration
├── postcss.config.js        # PostCSS configuration
└── package.json             # Dependencies
```

## API Endpoints Used

- `GET /assignments` - Fetch all assignments
- `POST /create_assignment` - Create new assignment
- `GET /assignment_results/:id` - Get assignment results
- `GET /assignments/:id/questions` - Get assignment questions

## Notes

- Make sure the Flask backend is running before using the frontend
- The backend must have CORS enabled (already configured)
- File uploads are limited to 16MB (configured in Flask)
