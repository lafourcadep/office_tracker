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
    const batiment = document.getElementById('officeBatiment').value.trim();
    const etage = document.getElementById('officeEtage').value.trim();
    const capacity = parseInt(document.getElementById('officeCapacity').value);
    const reseaux = Array.from(document.querySelectorAll('input[name="officeReseaux"]:checked')).map(cb => cb.value);
    const materiel = document.getElementById('officeMateriel').value.trim();
    const coffres = document.getElementById('officeCoffres').value.trim();

    // Validation
    if (!name || !batiment || !etage) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    if (capacity < 1) {
        showMessage('La capacite doit etre au moins 1', 'error');
        return;
    }

    const newOffice = {
        id: `${sanitizeForId(name)}_${sanitizeForId(batiment)}${sanitizeForId(etage)}_${capacity}`,
        name,
        batiment,
        etage,
        capacity,
        reseaux,
        materiel,
        coffres
    };

    data.offices.push(newOffice);
    await saveCollection('offices');
    renderOffices();
    populateDropdowns();
    document.getElementById('officeForm').reset();
    showMessage(`Bureau "${name}" ajoute`, 'success');
}

// Currently edited office id
let editingOfficeId = null;

/**
 * Open the edit modal for an office
 */
function editOffice(officeId) {
    const office = data.offices.find(o => o.id === officeId);
    if (!office) return;
    editingOfficeId = officeId;
    document.getElementById('editOfficeName').value = office.name;
    document.getElementById('editOfficeBatiment').value = office.batiment || '';
    document.getElementById('editOfficeEtage').value = office.etage || '';
    document.getElementById('editOfficeCapacity').value = office.capacity;
    document.querySelectorAll('input[name="editOfficeReseaux"]').forEach(cb => {
        cb.checked = (office.reseaux || []).includes(cb.value);
    });
    document.getElementById('editOfficeMateriel').value = office.materiel || '';
    document.getElementById('editOfficeCoffres').value = office.coffres || '';
    document.getElementById('editOfficeModal').classList.add('open');
}

/**
 * Close the office edit modal
 */
function closeEditOfficeModal() {
    document.getElementById('editOfficeModal').classList.remove('open');
    editingOfficeId = null;
}

/**
 * Save edits from the office modal
 */
async function saveEditOffice(event) {
    event.preventDefault();

    const office = data.offices.find(o => o.id === editingOfficeId);
    if (!office) return;

    const name = document.getElementById('editOfficeName').value.trim();
    const batiment = document.getElementById('editOfficeBatiment').value.trim();
    const etage = document.getElementById('editOfficeEtage').value.trim();
    const capacity = parseInt(document.getElementById('editOfficeCapacity').value);
    const reseaux = Array.from(document.querySelectorAll('input[name="editOfficeReseaux"]:checked')).map(cb => cb.value);
    const materiel = document.getElementById('editOfficeMateriel').value.trim();
    const coffres = document.getElementById('editOfficeCoffres').value.trim();

    if (!name || !batiment || !etage || capacity < 1) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    const oldId = editingOfficeId;
    const newId = `${sanitizeForId(name)}_${sanitizeForId(batiment)}${sanitizeForId(etage)}_${capacity}`;

    office.name = name;
    office.batiment = batiment;
    office.etage = etage;
    office.capacity = capacity;
    office.reseaux = reseaux;
    office.materiel = materiel;
    office.coffres = coffres;
    office.id = newId;

    // Remap assignments if id changed
    if (newId !== oldId) {
        data.assignments.forEach(a => {
            if (a.officeId === oldId) a.officeId = newId;
        });
        await saveCollection('assignments');
    }

    await saveCollection('offices');
    renderOffices();
    renderAssignments();
    populateDropdowns();
    renderTimeline();
    closeEditOfficeModal();
    showMessage(`Bureau "${name}" modifie`, 'success');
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
                    <th>Identifiant</th>
                    <th>Bâtiment</th>
                    <th>Étage</th>
                    <th>Capacité</th>
                    <th>Réseaux</th>
                    <th>Matériel informatique</th>
                    <th>Coffre(s)</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${data.offices.map(office => `
                    <tr>
                        <td>${escapeHtml(office.name)}</td>
                        <td>${escapeHtml(office.batiment || '')}</td>
                        <td>${escapeHtml(office.etage || '')}</td>
                        <td>${office.capacity}</td>
                        <td>${(office.reseaux || []).map(r => `<span class="reseau-badge">${escapeHtml(r)}</span>`).join('')}</td>
                        <td>${escapeHtml(office.materiel || '')}</td>
                        <td>${escapeHtml(office.coffres || '')}</td>
                        <td>
                            <button class="btn btn-icon" onclick="editOffice('${office.id}')" title="Modifier"><svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7'/><path d='M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'/></svg></button>
                            <button class="btn btn-icon" onclick="deleteOffice('${office.id}')" title="Supprimer"><svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><polyline points='3 6 5 6 21 6'/><path d='M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'/><path d='M10 11v6'/><path d='M14 11v6'/><path d='M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2'/></svg></button>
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
 * Add a new student
 */
async function addStudent(event) {
    event.preventDefault();

    const name = document.getElementById('studentName').value.trim();
    const encadrant = document.getElementById('studentEmail').value.trim();
    const badgeId = document.getElementById('studentId').value.trim();
    const departement = document.getElementById('studentDepartement').value.trim();
    const service = document.getElementById('studentService').value.trim();
    const laboratoire = document.getElementById('studentLaboratoire').value.trim();

    // Validation
    if (!name || !encadrant || !badgeId) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    const newStudent = {
        id: `${sanitizeForId(name)}_${sanitizeForId(badgeId)}`,
        name,
        encadrant,
        badgeId,
        departement,
        service,
        laboratoire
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

// Currently edited student id
let editingStudentId = null;

/**
 * Open the edit modal for a student
 */
function editStudent(studentId) {
    const student = data.students.find(s => s.id === studentId);
    if (!student) return;
    editingStudentId = studentId;
    document.getElementById('editStudentName').value = student.name;
    document.getElementById('editStudentEncadrant').value = student.encadrant;
    document.getElementById('editStudentBadgeId').value = student.badgeId;
    document.getElementById('editStudentDepartement').value = student.departement || '';
    document.getElementById('editStudentService').value = student.service || '';
    document.getElementById('editStudentLaboratoire').value = student.laboratoire || '';
    document.getElementById('editStudentModal').classList.add('open');
}

/**
 * Close the edit modal
 */
function closeEditModal() {
    document.getElementById('editStudentModal').classList.remove('open');
    editingStudentId = null;
}

/**
 * Save edits from the modal
 */
async function saveEditStudent(event) {
    event.preventDefault();

    const student = data.students.find(s => s.id === editingStudentId);
    if (!student) return;

    const name = document.getElementById('editStudentName').value.trim();
    const encadrant = document.getElementById('editStudentEncadrant').value.trim();
    const badgeId = document.getElementById('editStudentBadgeId').value.trim();
    const departement = document.getElementById('editStudentDepartement').value.trim();
    const service = document.getElementById('editStudentService').value.trim();
    const laboratoire = document.getElementById('editStudentLaboratoire').value.trim();

    if (!name || !encadrant || !badgeId) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    const oldId = editingStudentId;
    const newId = `${sanitizeForId(name)}_${sanitizeForId(badgeId)}`;

    student.name = name;
    student.encadrant = encadrant;
    student.badgeId = badgeId;
    student.departement = departement;
    student.service = service;
    student.laboratoire = laboratoire;
    student.id = newId;

    // Remap assignments if id changed
    if (newId !== oldId) {
        data.assignments.forEach(a => {
            if (a.studentId === oldId) a.studentId = newId;
        });
        await saveCollection('assignments');
    }

    await saveCollection('students');
    renderStudents();
    renderAssignments();
    populateDropdowns();
    renderTimeline();
    closeEditModal();
    showMessage(`Etudiant "${name}" modifie`, 'success');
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
                    <th>Encadrant</th>
                    <th>Numero de badge</th>
                    <th>Département</th>
                    <th>Service</th>
                    <th>Laboratoire</th>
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
                        <td>${escapeHtml(student.encadrant)}</td>
                        <td>${escapeHtml(student.badgeId)}</td>
                        <td>${escapeHtml(student.departement || '')}</td>
                        <td>${escapeHtml(student.service || '')}</td>
                        <td>${escapeHtml(student.laboratoire || '')}</td>
                        <td>
                            <button class="btn btn-icon" onclick="changeStudentPhoto('${student.id}')" title="Changer la photo"><svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z'/><circle cx='12' cy='13' r='4'/></svg></button>
                            <button class="btn btn-icon" onclick="editStudent('${student.id}')" title="Modifier"><svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7'/><path d='M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'/></svg></button>
                            <button class="btn btn-icon" onclick="deleteStudent('${student.id}')" title="Supprimer"><svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><polyline points='3 6 5 6 21 6'/><path d='M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'/><path d='M10 11v6'/><path d='M14 11v6'/><path d='M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2'/></svg></button>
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
        data.offices.map(o => `<option value="${o.id}">${escapeHtml(o.name)} (Capacité : ${o.capacity})</option>`).join('');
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
                `Capacité du bureau dépassee le ${currentDate.toISOString().split('T')[0]}. ` +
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

// Currently edited assignment id
let editingAssignmentId = null;

/**
 * Open the edit modal for an assignment
 */
function editAssignment(assignmentId) {
    const assignment = data.assignments.find(a => a.id === assignmentId);
    if (!assignment) return;
    editingAssignmentId = assignmentId;

    const studentSelect = document.getElementById('editAssignStudent');
    const officeSelect = document.getElementById('editAssignOffice');

    studentSelect.innerHTML = data.students.map(s =>
        `<option value="${s.id}"${s.id === assignment.studentId ? ' selected' : ''}>${escapeHtml(s.name)}</option>`
    ).join('');

    officeSelect.innerHTML = data.offices.map(o =>
        `<option value="${o.id}"${o.id === assignment.officeId ? ' selected' : ''}>${escapeHtml(o.name)} (Capacité : ${o.capacity})</option>`
    ).join('');

    document.getElementById('editAssignStartDate').value = assignment.startDate;
    document.getElementById('editAssignEndDate').value = assignment.endDate;
    document.getElementById('editAssignmentModal').classList.add('open');
}

/**
 * Close the assignment edit modal
 */
function closeEditAssignmentModal() {
    document.getElementById('editAssignmentModal').classList.remove('open');
    editingAssignmentId = null;
}

/**
 * Save edits from the assignment modal
 */
async function saveEditAssignment(event) {
    event.preventDefault();

    const assignment = data.assignments.find(a => a.id === editingAssignmentId);
    if (!assignment) return;

    const studentId = document.getElementById('editAssignStudent').value;
    const officeId = document.getElementById('editAssignOffice').value;
    const startDate = document.getElementById('editAssignStartDate').value;
    const endDate = document.getElementById('editAssignEndDate').value;

    if (!studentId || !officeId || !startDate || !endDate) {
        showMessage('Veuillez remplir tous les champs', 'error');
        return;
    }

    // Temporarily remove the current assignment to avoid self-conflict during validation
    data.assignments = data.assignments.filter(a => a.id !== editingAssignmentId);
    if (!validateAssignment(studentId, officeId, startDate, endDate)) {
        data.assignments.push(assignment);
        return;
    }

    assignment.studentId = studentId;
    assignment.officeId = officeId;
    assignment.startDate = startDate;
    assignment.endDate = endDate;
    assignment.id = `${studentId}_${officeId}_${startDate}`;
    data.assignments.push(assignment);

    await saveCollection('assignments');
    renderAssignments();
    renderTimeline();
    closeEditAssignmentModal();
    const student = data.students.find(s => s.id === studentId);
    const office = data.offices.find(o => o.id === officeId);
    showMessage(`Affectation modifiee : ${student.name} → ${office.name}`, 'success');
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
                                <button class="btn btn-icon" onclick="editAssignment('${assignment.id}')" title="Modifier"><svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7'/><path d='M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'/></svg></button>
                                <button class="btn btn-icon" onclick="deleteAssignment('${assignment.id}')" title="Supprimer"><svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><polyline points='3 6 5 6 21 6'/><path d='M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'/><path d='M10 11v6'/><path d='M14 11v6'/><path d='M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2'/></svg></button>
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

    return { count: studentsInMonth.size, studentIds: Array.from(studentsInMonth) };
}

/**
 * Get capacity status class
 */
function getCapacityClass(occupancy, capacity) {
    return occupancy >= capacity ? 'full' : 'available';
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

    const wrapper = document.createElement('div');
    wrapper.className = 'timeline-wrapper';

    const table = document.createElement('table');
    table.className = 'timeline-table';

    // Header row
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');

    const cornerTh = document.createElement('th');
    cornerTh.className = 'timeline-header-cell timeline-sticky-col';
    cornerTh.textContent = 'Bureau';
    headerRow.appendChild(cornerTh);

    months.forEach(month => {
        const th = document.createElement('th');
        th.className = 'timeline-header-cell';
        th.textContent = getMonthLabel(month);
        headerRow.appendChild(th);
    });

    thead.appendChild(headerRow);
    table.appendChild(thead);

    // Data rows
    const tbody = document.createElement('tbody');
    data.offices.forEach(office => {
        const row = document.createElement('tr');

        const nameTd = document.createElement('td');
        nameTd.className = 'timeline-office-name timeline-sticky-col';
        nameTd.textContent = `${office.name} (${office.capacity})`;
        row.appendChild(nameTd);

        months.forEach(month => {
            const { count: occupancy, studentIds } = calculateMonthOccupancy(office.id, month);
            const statusClass = getCapacityClass(occupancy, office.capacity);

            const td = document.createElement('td');
            td.className = `timeline-cell ${statusClass}`;

            const countSpan = document.createElement('div');
            countSpan.className = 'occupancy-count';
            countSpan.textContent = `${occupancy}/${office.capacity}`;
            td.appendChild(countSpan);

            if (studentIds.length > 0) {
                const avatarsDiv = document.createElement('div');
                avatarsDiv.className = 'timeline-avatars';
                studentIds.forEach(studentId => {
                    const student = data.students.find(s => s.id === studentId);
                    if (!student) return;
                    if (student.photo) {
                        const img = document.createElement('img');
                        img.src = student.photo + '?v=' + Date.now();
                        img.className = 'timeline-avatar';
                        img.title = student.name;
                        img.alt = student.name;
                        avatarsDiv.appendChild(img);
                    } else {
                        const initials = document.createElement('div');
                        initials.className = 'timeline-avatar-initials';
                        initials.title = student.name;
                        initials.textContent = getInitials(student.name);
                        avatarsDiv.appendChild(initials);
                    }
                });
                td.appendChild(avatarsDiv);
            }

            row.appendChild(td);
        });

        tbody.appendChild(row);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);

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
    document.getElementById('editOfficeForm').addEventListener('submit', saveEditOffice);
    document.getElementById('studentForm').addEventListener('submit', addStudent);
    document.getElementById('editStudentForm').addEventListener('submit', saveEditStudent);
    document.getElementById('assignmentForm').addEventListener('submit', addAssignment);
    document.getElementById('editAssignmentForm').addEventListener('submit', saveEditAssignment);

    // Header buttons
    document.getElementById('refreshBtn').addEventListener('click', refreshData);
    document.getElementById('downloadBtn').addEventListener('click', downloadJSON);
});
