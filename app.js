// ============================================================================
// Student & Office Management System - Main Application
// ============================================================================

// Global data storage
let data = {
    offices: [],
    students: [],
    assignments: []
};

// ============================================================================
// Data Management
// ============================================================================

/**
 * Load data from separate JSON files
 */
async function loadData() {
    try {
        const cacheBust = '?' + Date.now();
        const [officesRes, studentsRes, assignmentsRes] = await Promise.all([
            fetch('data/offices.json' + cacheBust),
            fetch('data/students.json' + cacheBust),
            fetch('data/assignments.json' + cacheBust)
        ]);
        if (!officesRes.ok || !studentsRes.ok || !assignmentsRes.ok) {
            throw new Error('Failed to load data');
        }
        data.offices = await officesRes.json();
        data.students = await studentsRes.json();
        data.assignments = await assignmentsRes.json();
        showMessage('Donnees chargees', 'success');
        return true;
    } catch (error) {
        showMessage('Erreur de chargement : ' + error.message, 'error');
        console.error('Error loading data:', error);
        return false;
    }
}

/**
 * Refresh all data and re-render all views
 */
async function refreshData() {
    const success = await loadData();
    if (success) {
        renderOffices();
        renderStudents();
        renderAssignments();
        populateDropdowns();
        renderTimeline();
    }
}

/**
 * Save a single collection to the server
 */
async function saveCollection(type) {
    try {
        const response = await fetch(`/api/save/${type}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data[type])
        });
        if (!response.ok) {
            throw new Error(`Failed to save ${type}`);
        }
    } catch (error) {
        showMessage('Erreur de sauvegarde : ' + error.message, 'error');
        console.error('Erreur de sauvegarde :', error);
    }
}

/**
 * Upload a photo file and return its server path
 */
async function uploadPhoto(file, studentId) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async (e) => {
            const dataUrl = e.target.result;
            const base64 = dataUrl.split(',')[1];
            const ext = file.name.split('.').pop();
            const filename = `photo_${studentId}.${ext}`;
            try {
                const res = await fetch('/api/upload/photo', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ filename, data: base64 })
                });
                const json = await res.json();
                resolve(json.path);
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/**
 * Get initials from a name (first letter of first and last word)
 */
function getInitials(name) {
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0][0].toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * Archive deleted items to data_old
 */
async function archiveItems(type, items) {
    try {
        const response = await fetch(`/api/archive/${type}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(items)
        });
        if (!response.ok) {
            throw new Error(`Failed to archive ${type}`);
        }
    } catch (error) {
        showMessage('Erreur d\'archivage : ' + error.message, 'error');
        console.error('Erreur d\'archivage :', error);
    }
}

/**
 * Download current data as JSON file
 */
function downloadJSON() {
    const dataStr = JSON.stringify(data, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showMessage('Fichier JSON exporte.', 'info');
}

// ============================================================================
// Office Management
// ============================================================================

/**
 * Generate unique ID
 */
function sanitizeForId(str) {
    return str.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Add a new office
 */
async function addOffice(event) {
    event.preventDefault();

    const name = document.getElementById('officeName').value.trim();
    const location = document.getElementById('officeLocation').value.trim();
    const capacity = parseInt(document.getElementById('officeCapacity').value);

    // Validation
    if (!name || !location) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    if (capacity < 1) {
        showMessage('La capacite doit etre au moins 1', 'error');
        return;
    }

    const newOffice = {
        id: `${sanitizeForId(name)}_${sanitizeForId(location)}_${capacity}`,
        name,
        location,
        capacity
    };

    data.offices.push(newOffice);
    await saveCollection('offices');
    renderOffices();
    populateDropdowns();
    document.getElementById('officeForm').reset();
    showMessage(`Bureau "${name}" ajoute`, 'success');
}

/**
 * Delete an office
 */
async function deleteOffice(officeId) {
    const office = data.offices.find(o => o.id === officeId);
    if (!office) return;

    // Check if office has assignments
    const hasAssignments = data.assignments.some(a => a.officeId === officeId);
    if (hasAssignments) {
        showMessage('Impossible de supprimer un bureau avec des affectations actives', 'error');
        return;
    }

    if (confirm(`Supprimer le bureau "${office.name}" ?`)) {
        data.offices = data.offices.filter(o => o.id !== officeId);
        await archiveItems('offices', [office]);
        await saveCollection('offices');
        renderOffices();
        populateDropdowns();
        renderTimeline();
        showMessage(`Bureau "${office.name}" supprime`, 'success');
    }
}

/**
 * Render offices table
 */
function renderOffices() {
    const container = document.getElementById('officesTable');

    if (data.offices.length === 0) {
        container.innerHTML = '<div class="empty-state">Aucun bureau enregistre.</div>';
        return;
    }

    const table = `
        <table>
            <thead>
                <tr>
                    <th>Nom</th>
                    <th>Emplacement</th>
                    <th>Capacite</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${data.offices.map(office => `
                    <tr>
                        <td>${escapeHtml(office.name)}</td>
                        <td>${escapeHtml(office.location)}</td>
                        <td>${office.capacity}</td>
                        <td>
                            <button class="btn btn-danger" onclick="deleteOffice('${office.id}')">Supprimer</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;

    container.innerHTML = table;
}

// ============================================================================
// Student Management
// ============================================================================

/**
 * Validate email format
 */
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Add a new student
 */
async function addStudent(event) {
    event.preventDefault();

    const name = document.getElementById('studentName').value.trim();
    const email = document.getElementById('studentEmail').value.trim();
    const studentId = document.getElementById('studentId').value.trim();

    // Validation
    if (!name || !email || !studentId) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    if (!isValidEmail(email)) {
        showMessage('Veuillez entrer une adresse email valide', 'error');
        return;
    }

    const newStudent = {
        id: `${sanitizeForId(name)}_${sanitizeForId(studentId)}`,
        name,
        email,
        studentId
    };

    const photoInput = document.getElementById('studentPhoto');
    if (photoInput.files && photoInput.files[0]) {
        try {
            newStudent.photo = await uploadPhoto(photoInput.files[0], newStudent.id);
        } catch (err) {
            showMessage('Erreur upload photo : ' + err.message, 'error');
        }
    }

    data.students.push(newStudent);
    await saveCollection('students');
    renderStudents();
    populateDropdowns();
    document.getElementById('studentForm').reset();
    showMessage(`Etudiant "${name}" ajoute`, 'success');
}

/**
 * Delete a student
 */
async function deleteStudent(studentId) {
    const student = data.students.find(s => s.id === studentId);
    if (!student) return;

    // Check if student has assignments
    const hasAssignments = data.assignments.some(a => a.studentId === studentId);
    if (hasAssignments) {
        showMessage('Impossible de supprimer un etudiant avec des affectations actives', 'error');
        return;
    }

    if (confirm(`Supprimer l'etudiant "${student.name}" ?`)) {
        data.students = data.students.filter(s => s.id !== studentId);
        await archiveItems('students', [student]);
        await saveCollection('students');
        renderStudents();
        populateDropdowns();
        showMessage(`Etudiant "${student.name}" supprime`, 'success');
    }
}

/**
 * Change a student's photo via a hidden file picker
 */
function changeStudentPhoto(studentId) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
        if (!input.files || !input.files[0]) return;
        const student = data.students.find(s => s.id === studentId);
        if (!student) return;
        try {
            student.photo = await uploadPhoto(input.files[0], studentId);
            await saveCollection('students');
            renderStudents();
            showMessage('Photo mise a jour', 'success');
        } catch (err) {
            showMessage('Erreur upload photo : ' + err.message, 'error');
        }
    };
    input.click();
}

/**
 * Render students table
 */
function renderStudents() {
    const container = document.getElementById('studentsTable');

    if (data.students.length === 0) {
        container.innerHTML = '<div class="empty-state">Aucun etudiant enregistre.</div>';
        return;
    }

    const table = `
        <table>
            <thead>
                <tr>
                    <th>Nom</th>
                    <th>Email</th>
                    <th>Numero etudiant</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${data.students.map(student => {
                    const avatarHtml = student.photo
                        ? `<img src="${student.photo}?v=${Date.now()}" class="student-avatar" alt="${escapeHtml(student.name)}">`
                        : `<span class="student-avatar-initials">${getInitials(student.name)}</span>`;
                    return `
                    <tr>
                        <td><div class="student-name-cell">${avatarHtml} ${escapeHtml(student.name)}</div></td>
                        <td>${escapeHtml(student.email)}</td>
                        <td>${escapeHtml(student.studentId)}</td>
                        <td>
                            <button class="btn btn-secondary btn-sm" onclick="changeStudentPhoto('${student.id}')">📷</button>
                            <button class="btn btn-danger" onclick="deleteStudent('${student.id}')">Supprimer</button>
                        </td>
                    </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;

    container.innerHTML = table;
}

// ============================================================================
// Assignment Management
// ============================================================================

/**
 * Populate student and office dropdowns
 */
function populateDropdowns() {
    const studentSelect = document.getElementById('assignStudent');
    const officeSelect = document.getElementById('assignOffice');

    // Populate students
    studentSelect.innerHTML = '<option value="">-- Choisir un etudiant --</option>' +
        data.students.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');

    officeSelect.innerHTML = '<option value="">-- Choisir un bureau --</option>' +
        data.offices.map(o => `<option value="${o.id}">${escapeHtml(o.name)} (Capacite : ${o.capacity})</option>`).join('');
}

/**
 * Calculate occupancy for an office on a specific date
 */
function calculateOccupancy(officeId, date) {
    const targetDate = new Date(date);
    return data.assignments.filter(assignment => {
        if (assignment.officeId !== officeId) return false;
        const startDate = new Date(assignment.startDate);
        const endDate = new Date(assignment.endDate);
        return targetDate >= startDate && targetDate <= endDate;
    }).length;
}

/**
 * Validate assignment before creating
 */
function validateAssignment(studentId, officeId, startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);

    // Check date order
    if (end < start) {
        showMessage('La date de fin doit etre apres la date de debut', 'error');
        return false;
    }

    // Get office capacity
    const office = data.offices.find(o => o.id === officeId);
    if (!office) {
        showMessage('Bureau introuvable', 'error');
        return false;
    }

    // Check if capacity is exceeded on any day in the range
    let currentDate = new Date(start);
    while (currentDate <= end) {
        const occupancy = calculateOccupancy(officeId, currentDate.toISOString().split('T')[0]);
        if (occupancy >= office.capacity) {
            showMessage(
                `Capacite du bureau depassee le ${currentDate.toISOString().split('T')[0]}. ` +
                `Actuel : ${occupancy}/${office.capacity}`,
                'error'
            );
            return false;
        }
        currentDate.setDate(currentDate.getDate() + 1);
    }

    return true;
}

/**
 * Add a new assignment
 */
async function addAssignment(event) {
    event.preventDefault();

    const studentId = document.getElementById('assignStudent').value;
    const officeId = document.getElementById('assignOffice').value;
    const startDate = document.getElementById('assignStartDate').value;
    const endDate = document.getElementById('assignEndDate').value;

    // Validation
    if (!studentId || !officeId || !startDate || !endDate) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    if (!validateAssignment(studentId, officeId, startDate, endDate)) {
        return;
    }

    const newAssignment = {
        id: `${studentId}_${officeId}_${startDate}`,
        studentId,
        officeId,
        startDate,
        endDate
    };

    data.assignments.push(newAssignment);
    await saveCollection('assignments');
    renderAssignments();
    renderTimeline();
    document.getElementById('assignmentForm').reset();

    const student = data.students.find(s => s.id === studentId);
    const office = data.offices.find(o => o.id === officeId);
    showMessage(
        `Affectation creee : ${student.name} → ${office.name} (du ${startDate} au ${endDate})`,
        'success'
    );
}

/**
 * Delete an assignment
 */
async function deleteAssignment(assignmentId) {
    const assignment = data.assignments.find(a => a.id === assignmentId);
    if (!assignment) return;

    const student = data.students.find(s => s.id === assignment.studentId);
    const office = data.offices.find(o => o.id === assignment.officeId);

    if (confirm(`Supprimer l'affectation : ${student.name} → ${office.name} ?`)) {
        data.assignments = data.assignments.filter(a => a.id !== assignmentId);
        await archiveItems('assignments', [assignment]);
        await saveCollection('assignments');
        renderAssignments();
        renderTimeline();
        showMessage('Affectation supprimee', 'success');
    }
}

/**
 * Render assignments table
 */
function renderAssignments() {
    const container = document.getElementById('assignmentsTable');

    if (data.assignments.length === 0) {
        container.innerHTML = '<div class="empty-state">Aucune affectation creee.</div>';
        return;
    }

    const table = `
        <table>
            <thead>
                <tr>
                    <th>Etudiant</th>
                    <th>Bureau</th>
                    <th>Date de debut</th>
                    <th>Date de fin</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${data.assignments.map(assignment => {
                    const student = data.students.find(s => s.id === assignment.studentId);
                    const office = data.offices.find(o => o.id === assignment.officeId);
                    return `
                        <tr>
                            <td>${student ? escapeHtml(student.name) : 'Inconnu'}</td>
                            <td>${office ? escapeHtml(office.name) : 'Inconnu'}</td>
                            <td>${assignment.startDate}</td>
                            <td>${assignment.endDate}</td>
                            <td>
                                <button class="btn btn-danger" onclick="deleteAssignment('${assignment.id}')">Supprimer</button>
                            </td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;

    container.innerHTML = table;
}

// ============================================================================
// Timeline Visualization
// ============================================================================

/**
 * Get month key from date (YYYY-MM)
 */
function getMonthKey(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}

/**
 * Get month label from key
 */
function getMonthLabel(monthKey) {
    const [year, month] = monthKey.split('-');
    const date = new Date(year, parseInt(month) - 1);
    return date.toLocaleDateString('fr-FR', { year: 'numeric', month: 'short' });
}

/**
 * Get all unique months from assignments
 */
function getTimelineMonths() {
    if (data.assignments.length === 0) {
        // Default to current year
        const currentYear = new Date().getFullYear();
        const months = [];
        for (let i = 0; i < 12; i++) {
            months.push(`${currentYear}-${String(i + 1).padStart(2, '0')}`);
        }
        return months;
    }

    const monthsSet = new Set();

    data.assignments.forEach(assignment => {
        const start = new Date(assignment.startDate);
        const end = new Date(assignment.endDate);

        let current = new Date(start);
        while (current <= end) {
            monthsSet.add(getMonthKey(current));
            current.setMonth(current.getMonth() + 1);
        }
    });

    return Array.from(monthsSet).sort();
}

/**
 * Calculate occupancy for an office in a specific month
 */
function calculateMonthOccupancy(officeId, monthKey) {
    const [year, month] = monthKey.split('-');
    const monthStart = new Date(year, parseInt(month) - 1, 1);
    const monthEnd = new Date(year, parseInt(month), 0);

    // Get all students assigned during this month
    const studentsInMonth = new Set();

    data.assignments.forEach(assignment => {
        if (assignment.officeId !== officeId) return;

        const assignStart = new Date(assignment.startDate);
        const assignEnd = new Date(assignment.endDate);

        // Check if assignment overlaps with this month
        if (assignStart <= monthEnd && assignEnd >= monthStart) {
            studentsInMonth.add(assignment.studentId);
        }
    });

    const studentNames = Array.from(studentsInMonth).map(studentId => {
        const student = data.students.find(s => s.id === studentId);
        return student ? student.name : 'Inconnu';
    });

    return { count: studentsInMonth.size, studentNames };
}

/**
 * Get capacity status class
 */
function getCapacityClass(occupancy, capacity) {
    const percentage = (occupancy / capacity) * 100;
    if (percentage >= 100) return 'full';
    if (percentage >= 80) return 'near-full';
    return 'available';
}

/**
 * Render timeline visualization
 */
function renderTimeline() {
    const container = document.getElementById('timelineContainer');

    if (data.offices.length === 0) {
        container.innerHTML = '<div class="empty-state">Aucun bureau a afficher dans le planning.</div>';
        return;
    }

    const months = getTimelineMonths();

    // Wrapper: fixed left column + scrollable right area
    const wrapper = document.createElement('div');
    wrapper.className = 'timeline-wrapper';

    // Left panel (fixed office names)
    const leftPanel = document.createElement('div');
    leftPanel.className = 'timeline-left';

    const leftHeader = document.createElement('div');
    leftHeader.className = 'timeline-header-cell';
    leftHeader.textContent = 'Bureau';
    leftPanel.appendChild(leftHeader);

    data.offices.forEach(office => {
        const nameCell = document.createElement('div');
        nameCell.className = 'timeline-office-name';
        nameCell.textContent = `${office.name} (${office.capacity})`;
        leftPanel.appendChild(nameCell);
    });

    // Right panel (scrollable months)
    const rightPanel = document.createElement('div');
    rightPanel.className = 'timeline-right';

    const rightInner = document.createElement('div');
    rightInner.className = 'timeline-right-inner';

    // Month headers
    const headerRow = document.createElement('div');
    headerRow.className = 'timeline-month-row';
    months.forEach(month => {
        const headerCell = document.createElement('div');
        headerCell.className = 'timeline-header-cell';
        headerCell.textContent = getMonthLabel(month);
        headerRow.appendChild(headerCell);
    });
    rightInner.appendChild(headerRow);

    // Data rows
    data.offices.forEach(office => {
        const row = document.createElement('div');
        row.className = 'timeline-month-row';

        months.forEach(month => {
            const { count: occupancy, studentNames } = calculateMonthOccupancy(office.id, month);
            const statusClass = getCapacityClass(occupancy, office.capacity);

            const cell = document.createElement('div');
            cell.className = `timeline-cell ${statusClass}`;

            const countSpan = document.createElement('div');
            countSpan.className = 'occupancy-count';
            countSpan.textContent = `${occupancy}/${office.capacity}`;
            cell.appendChild(countSpan);

            if (studentNames.length > 0) {
                const namesList = document.createElement('div');
                namesList.className = 'student-list';
                namesList.innerHTML = studentNames.map(n => escapeHtml(n)).join('<br>');
                cell.appendChild(namesList);
            }

            row.appendChild(cell);
        });

        rightInner.appendChild(row);
    });

    rightPanel.appendChild(rightInner);
    wrapper.appendChild(leftPanel);
    wrapper.appendChild(rightPanel);

    container.innerHTML = '';
    container.appendChild(wrapper);
}

// ============================================================================
// UI Utilities
// ============================================================================

/**
 * Show message to user
 */
function showMessage(message, type = 'info') {
    const messageArea = document.getElementById('messageArea');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;

    messageArea.appendChild(messageDiv);

    setTimeout(() => {
        messageDiv.style.opacity = '0';
        setTimeout(() => messageDiv.remove(), 300);
    }, 3000);
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Switch between tabs
 */
function switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    // Remove active class from all buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected tab
    document.getElementById(`${tabName}-tab`).classList.add('active');

    // Add active class to clicked button
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
}

// ============================================================================
// Event Listeners
// ============================================================================

document.addEventListener('DOMContentLoaded', async () => {
    // Load initial data
    await refreshData();

    // Tab navigation
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchTab(btn.dataset.tab);
        });
    });

    // Form submissions
    document.getElementById('officeForm').addEventListener('submit', addOffice);
    document.getElementById('studentForm').addEventListener('submit', addStudent);
    document.getElementById('assignmentForm').addEventListener('submit', addAssignment);

    // Header buttons
    document.getElementById('refreshBtn').addEventListener('click', refreshData);
    document.getElementById('downloadBtn').addEventListener('click', downloadJSON);
});
