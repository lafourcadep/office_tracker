# Student & Office Management Web App

A simple web application to manage students, offices, and their assignments with a visual timeline.

## Features

- **Office Management**: Register and delete offices with capacity limits
- **Student Management**: Register and delete students with their information
- **Assignment Management**: Assign students to offices with date ranges
- **Timeline Visualization**: View office occupancy over time with color-coded capacity status
- **Data Persistence**: Manual JSON file editing with automatic refresh
- **Validation**: Prevents capacity overflows and invalid date ranges

## Technology Stack

- **Frontend**: Vanilla HTML, CSS, and JavaScript (no frameworks)
- **Data Storage**: Local JSON file (`data.json`)
- **Server**: Python 3 HTTP server or Node.js HTTP server

## File Structure

```
office_tracker/
├── index.html       # Main HTML page
├── styles.css       # All CSS styles
├── app.js          # Application logic
├── data.json       # Data storage
├── server.py       # Python HTTP server
├── server.js       # Node.js HTTP server
└── README.md       # This file
```

## Setup Instructions

### Prerequisites

- **Python option**: Python 3.x installed on your system
- **Node.js option**: Node.js installed on your system
- A modern web browser (Chrome, Firefox, Safari, or Edge)

### Starting the Application

1. **Open Terminal** and navigate to the project directory:
   ```bash
   cd office_tracker
   ```

2. **Start the server** using either Python or Node.js:

   **Option A — Python:**
   ```bash
   python3 server.py
   ```

   **Option B — Node.js:**
   ```bash
   node server.js
   ```

3. **Open your web browser** and visit:
   ```
   http://localhost:8000
   ```

4. The application will automatically load the data from `data.json`

### Stopping the Server

Press `Ctrl+C` in the terminal where the server is running.

## Usage Guide

### Managing Offices

1. Navigate to the **Offices** tab
2. Fill in the form with:
   - Office Name (e.g., "Room 101")
   - Location (e.g., "Building A")
   - Capacity (number of students)
3. Click **Add Office**
4. View all offices in the table below
5. Click **Delete** to remove an office (only if it has no assignments)

### Managing Students

1. Navigate to the **Students** tab
2. Fill in the form with:
   - Student Name
   - Email Address
   - Student ID
3. Click **Add Student**
4. View all students in the table below
5. Click **Delete** to remove a student (only if they have no assignments)

### Creating Assignments

1. Navigate to the **Assignments** tab
2. Select a student from the dropdown
3. Select an office from the dropdown
4. Choose start and end dates
5. Click **Create Assignment**
6. The system will validate:
   - End date is after start date
   - Office capacity is not exceeded on any day in the range
7. View all assignments in the table below
8. Click **Delete** to remove an assignment

### Viewing the Timeline

1. Navigate to the **Timeline** tab
2. View office occupancy by month:
   - **Green cells**: Available (< 80% capacity)
   - **Yellow cells**: Near full (80-99% capacity)
   - **Red cells**: Full or over capacity (≥ 100%)
3. Each cell shows the occupancy fraction (e.g., "3/4" means 3 out of 4 spots filled)

## Data Persistence

### Method 1: Download & Replace

1. Make changes in the web app (add offices, students, assignments)
2. Click the **Download JSON** button in the header
3. Save the file as `data.json`
4. Replace the existing `data.json` file in the project directory
5. Click **Refresh Data** to reload

### Method 2: Manual Editing

1. Open `data.json` in any text editor
2. Manually edit the JSON structure:
   ```json
   {
     "offices": [...],
     "students": [...],
     "assignments": [...]
   }
   ```
3. Save the file
4. Click **Refresh Data** in the web app

### Data Structure

**Office Object:**
```json
{
  "id": "off-1",
  "name": "Room 101",
  "location": "Building A",
  "capacity": 4
}
```

**Student Object:**
```json
{
  "id": "stu-1",
  "name": "John Doe",
  "email": "john@university.edu",
  "studentId": "S12345"
}
```

**Assignment Object:**
```json
{
  "id": "asn-1",
  "studentId": "stu-1",
  "officeId": "off-1",
  "startDate": "2026-02-01",
  "endDate": "2026-06-30"
}
```

## Validation Rules

- **Office capacity**: Must be a positive integer (≥ 1)
- **Email format**: Must be a valid email address
- **Assignment dates**: End date must be after start date
- **Capacity limits**: Cannot exceed office capacity on any day in the assignment period
- **Deletion constraints**:
  - Cannot delete offices with active assignments
  - Cannot delete students with active assignments

## Tips

- Use the **Refresh Data** button after manually editing `data.json`
- The timeline automatically adjusts to show all months covered by assignments
- Color coding helps identify offices nearing capacity
- All changes are stored in memory until you download the JSON file
- IDs are automatically generated when adding new items

## Troubleshooting

**Problem**: Page shows "Error loading data"
- **Solution**: Ensure `data.json` exists and contains valid JSON. Check the browser console for details.

**Problem**: Changes don't persist after refresh
- **Solution**: You must download the JSON file and replace the existing `data.json`, then click Refresh Data.

**Problem**: Timeline shows empty
- **Solution**: Ensure you have at least one office registered. The timeline will show current year by default if no assignments exist.

**Problem**: Cannot delete office or student
- **Solution**: Delete all their assignments first, then delete the office/student.

## Browser Compatibility

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## License

This is a demonstration project for educational purposes.

## Support

For issues or questions, please check the validation messages displayed in the app and the browser console for error details.
