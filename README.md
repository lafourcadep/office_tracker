# Gestion des Étudiants & Bureaux — CEA

A web application to manage trainees, offices, and their assignments at CEA, with a visual planning timeline.

## Features

- **Office Management**: Register, edit, and delete offices with building/floor/room, capacity, network types (A/O/C/S), IT equipment, and safe information
- **Trainee Management**: Register and delete trainees with supervisor, badge ID, photo, and organizational unit (department/service/lab)
- **Photo Upload**: Upload trainee photos directly from the browser
- **Assignment Management**: Assign trainees to offices with date ranges
- **Timeline (Planning)**: Visual monthly overview of office occupancy with color-coded availability
- **Auto-save**: All changes are automatically persisted to the server via API calls
- **Archive**: Deleted items are archived in `data_old/` rather than permanently removed
- **Validation**: Prevents capacity overflows and invalid date ranges

## Technology Stack

- **Frontend**: Vanilla HTML, CSS, and JavaScript (no frameworks), French UI
- **Data Storage**: Per-entity JSON files in `data/` directory
- **Server**: Python 3 HTTP server or Node.js HTTP server with REST API

## File Structure

```
office_tracker/
├── index.html          # Main HTML page
├── styles.css          # All CSS styles
├── app.js              # Application logic
├── server.py           # Python HTTP server (recommended)
├── server.js           # Node.js HTTP server
├── data.json           # Legacy empty data file (unused)
├── data/
│   ├── offices.json    # Office records
│   ├── students.json   # Trainee records
│   └── assignments.json # Assignment records
├── data_old/
│   ├── offices.json    # Archived (deleted) offices
│   ├── students.json   # Archived (deleted) trainees
│   └── assignments.json # Archived (deleted) assignments
├── static/             # Uploaded images (trainee photos, CEA logo)
└── README.md           # This file
```

## Setup

### Prerequisites

- **Python option**: Python 3.x
- **Node.js option**: Node.js
- A modern web browser (Chrome, Firefox, Safari, or Edge)

### Starting the Application

1. Navigate to the project directory:
   ```bash
   cd office_tracker
   ```

2. Start the server:

   **Option A — Python (recommended):**
   ```bash
   python3 server.py
   ```

   **Option B — Node.js:**
   ```bash
   node server.js
   ```

3. Open your browser at:
   ```
   http://localhost:8000
   ```

Press `Ctrl+C` to stop the server.

## Usage Guide

### Managing Offices (Bureaux)

1. Navigate to the **Bureaux** tab
2. Fill in the form:
   - **Bâtiment**: Building identifier (e.g., "K")
   - **Étage**: Floor (e.g., "ET1")
   - **Pièce**: Room name/number (e.g., "B176")
   - **Capacité**: Maximum number of occupants (1–10)
   - **Réseaux**: Available network types (A, O, C, S) — check all that apply
   - **Matériel informatique**: IT equipment description (optional)
   - **Coffre(s)**: Safe information (optional)
3. Click **Ajouter** — the office is saved immediately
4. Click the edit button on any office to modify it via the modal
5. Click **Supprimer** to archive and remove an office (only if it has no active assignments)

### Managing Trainees (Étudiants)

1. Navigate to the **Étudiants** tab
2. Fill in the form:
   - **Nom**: Full name
   - **Encadrant**: Supervisor name
   - **Numéro de badge**: Badge ID
   - **Département / Service / Laboratoire**: Organizational unit (optional)
   - **Photo**: Upload a photo image (optional)
3. Click **Ajouter** — the trainee is saved immediately

### Creating Assignments (Affectations)

1. Navigate to the **Affectations** tab
2. Select a trainee and an office from the dropdowns
3. Set start and end dates
4. Click **Créer l'affectation**
5. The system validates:
   - End date is after start date
   - Office capacity is not exceeded on any day in the range

### Viewing the Planning (Timeline)

1. Navigate to the **Planning** tab
2. View monthly office occupancy:
   - **Green cells**: Space available
   - **Red cells**: Office full
3. Each cell shows the occupancy count

## Data Persistence

Data is automatically saved to the server on every change (add, edit, delete). No manual download or refresh is needed.

The server exposes these API endpoints:
- `POST /api/save/<type>` — overwrite `data/<type>.json` (type: `offices`, `students`, or `assignments`)
- `POST /api/archive/<type>` — append items to `data_old/<type>.json`
- `POST /api/upload/photo` — save a base64-encoded image to `static/`

The **Actualiser** button reloads data from the server. The **Exporter JSON** button downloads a combined JSON snapshot for backup.

## Data Structure

**Office object (`data/offices.json`):**
```json
{
  "id": "b176_ket1_1",
  "name": "B176",
  "batiment": "K",
  "etage": "ET1",
  "capacity": 1,
  "reseaux": ["A", "O", "C"],
  "materiel": "1 poste C windows, 1 poste O linux",
  "coffres": ""
}
```

**Trainee object (`data/students.json`):**
```json
{
  "id": "paullafourcade_607406",
  "name": "Paul Lafourcade",
  "encadrant": "N/A",
  "badgeId": "607406",
  "photo": "static/photo_paullafourcade_607406.jpg",
  "departement": "DPEM",
  "service": "SD2M",
  "laboratoire": "LD2M"
}
```

**Assignment object (`data/assignments.json`):**
```json
{
  "id": "asn-1",
  "studentId": "paullafourcade_607406",
  "officeId": "b176_ket1_1",
  "startDate": "2026-02-01",
  "endDate": "2026-06-30"
}
```

## Validation Rules

- **Capacity**: Must be a positive integer (1–10)
- **Assignment dates**: End date must be after start date
- **Capacity limits**: Cannot exceed office capacity on any day in the assignment period
- **Deletion constraints**: Cannot delete offices or trainees with active assignments

## Troubleshooting

**"Error loading data"**: Ensure the server is running and `data/` directory contains valid JSON files.

**Changes not persisting**: Check that the server is running — auto-save requires the API endpoints to be reachable. Look at the browser console for API errors.

**Timeline shows empty**: At least one office must be registered. The timeline defaults to the current year when no assignments exist.

**Cannot delete office or trainee**: Delete all associated assignments first.

## Browser Compatibility

Chrome 90+, Firefox 88+, Safari 14+, Edge 90+
