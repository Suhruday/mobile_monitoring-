// Initialize Lucide icons
lucide.createIcons();

// Synchronization across tabs
const channel = new BroadcastChannel('smart-classroom-monitor');

// State Management
const state = {
    currentView: 'landing-view',
    roomPin: '000000',
    students: [], // Array of {name, id, status}
    userName: '',
    userId: '',
};

// DOM Elements
const views = document.querySelectorAll('.view');
const btnTeacher = document.getElementById('btn-teacher');
const btnStudent = document.getElementById('btn-student');
const backButtons = document.querySelectorAll('.back-to-landing');
const pinInput = document.getElementById('teacher-pin-input');
const btnRefreshPin = document.getElementById('btn-refresh-pin');
const studentList = document.getElementById('student-list');
const studentCount = document.getElementById('student-count');
const joinForm = document.getElementById('join-form');
const activeStatusText = document.getElementById('active-status-text');
const alertContainer = document.getElementById('alert-container');

// Navigation Logic
function showView(viewId) {
    views.forEach(view => {
        view.classList.remove('active');
        if (view.id === viewId) {
            view.classList.add('active');
        }
    });
    state.currentView = viewId;
}

btnTeacher.addEventListener('click', () => {
    generatePin();
    showView('teacher-view');
    // Request notification permissions
    if ("Notification" in window) {
        Notification.requestPermission().then(permission => {
            if (permission === "granted") {
                console.log("Teacher alerts enabled.");
            }
        });
    }
});

btnStudent.addEventListener('click', () => {
    showView('student-view');
});

backButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        showView('landing-view');
        // Reset simulation if needed
        if (state.currentView === 'active-view') {
            state.userName = '';
        }
    });
});

// Teacher Logic
function generatePin() {
    const pin = Math.floor(100000 + Math.random() * 900000).toString();
    state.roomPin = pin;
    if (pinInput) pinInput.value = pin;
    console.log('New PIN generated:', pin);
}

if (pinInput) {
    pinInput.addEventListener('input', (e) => {
        state.roomPin = e.target.value;
    });
}

if (btnRefreshPin) {
    btnRefreshPin.addEventListener('click', () => {
        const icon = btnRefreshPin.querySelector('i');
        if (icon) {
            icon.style.transition = 'transform 0.5s ease';
            icon.style.transform = 'rotate(360deg)';
            setTimeout(() => {
                icon.style.transition = 'none';
                icon.style.transform = 'rotate(0deg)';
            }, 500);
        }
        generatePin();
    });
}

function updateStudentList() {
    if (state.students.length === 0) {
        studentList.innerHTML = '<li class="empty-state">Waiting for students to join...</li>';
        studentCount.textContent = '0';
        return;
    }

    studentCount.textContent = state.students.length;
    studentList.innerHTML = state.students.map(student => `
        <li class="student-item" id="student-${student.id}">
            <div class="student-info">
                <span class="student-name">${student.name}</span>
                <span class="student-id-tag">ID: ${student.id}</span>
            </div>
            <span class="status-badge" style="background: ${student.status === 'Online' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)'}; color: ${student.status === 'Online' ? '#10b981' : '#ef4444'}; margin-bottom: 0;">
                ${student.status}
            </span>
        </li>
    `).join('');
}

// Student Logic
joinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('student-name').value;
    const id = document.getElementById('student-id').value;
    const pin = document.getElementById('room-pin').value;

    if (pin.length !== 6) {
        alert('Please enter a valid 6-digit PIN.');
        return;
    }

    state.userName = name;
    state.userId = id;
    activeStatusText.textContent = `Connected to Room #${pin}`;
    showView('active-view');

    // Send join message to other tabs
    channel.postMessage({
        type: 'JOIN',
        data: { name, id }
    });
});

// Global Tab Visibility Detection (Only for Students)
document.addEventListener('visibilitychange', () => {
    // Only students in the active monitoring view should report distractions
    if (state.currentView !== 'active-view') return;

    const type = document.hidden ? 'OPENED' : 'CLOSED';
    
    console.log(`[Student] Visibility changed to: ${type}`);
    
    // Send to teacher in other tabs
    channel.postMessage({
        type: 'VISIBILITY_CHANGE',
        data: { 
            name: state.userName, 
            id: state.userId, 
            eventType: type,
            timestamp: new Date().getTime()
        }
    });
});

// Listener for messages from other tabs
channel.onmessage = (event) => {
    const { type, data } = event.data;
    
    // GUARD: Only the teacher dashboard should react to these messages
    if (state.currentView !== 'teacher-view') {
        console.log(`[Student] Received ${type} message but ignoring (not in teacher mode)`);
        return;
    }

    console.log(`[Teacher] Received message: ${type}`, data);

    if (type === 'JOIN') {
        // Add to teacher's student list
        if (!state.students.find(s => s.id === data.id)) {
            state.students.push({ name: data.name, id: data.id, status: 'Online' });
            updateStudentList();
        }
        createPopupAlert(data.name, data.id, 'JOINED');
        sendSystemNotification(`${data.name} Joined`, `Student ID: ${data.id} has entered the class.`);
    } else if (type === 'VISIBILITY_CHANGE') {
        const student = state.students.find(s => s.id === data.id);
        if (student) {
            student.status = data.eventType === 'OPENED' ? 'Distracted' : 'Online';
            updateStudentList();
        }
        createPopupAlert(data.name, data.id, data.eventType);
        
        const statusMsg = data.eventType === 'OPENED' ? 'is DISTRACTED (Phone Opened)' : 'is back (Phone Closed)';
        sendSystemNotification(`${data.name} ${data.eventType}`, `Student ID: ${data.id} ${statusMsg}`);
    }
};

function sendSystemNotification(title, body) {
    if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, {
            body: body,
            icon: 'https://cdn-icons-png.flaticon.com/512/564/564445.png' // Generic alert icon
        });
    }
}

function createPopupAlert(name, id, type) {
    // Only show popups if we are on the teacher dashboard
    if (state.currentView !== 'teacher-view') return;

    const toast = document.createElement('div');
    
    let typeClass = 'closed';
    let statusText = 'CLOSED';
    let statusColor = 'green';
    let icon = 'check-circle';

    if (type === 'OPENED') {
        typeClass = 'opened';
        statusText = 'OPENED';
        statusColor = 'red';
        icon = 'alert-circle';
    } else if (type === 'JOINED') {
        typeClass = 'closed'; // Use green for join
        statusText = 'JOINED';
        statusColor = 'green';
        icon = 'user-plus';
    }

    toast.className = `alert-toast ${typeClass}`;
    
    toast.innerHTML = `
        <div class="alert-icon">
            <i data-lucide="${icon}"></i>
        </div>
        <div class="alert-content">
            <h4>${name} <span class="alert-status ${statusColor}">${statusText}</span></h4>
            <p>Student ID: ${id}</p>
        </div>
    `;

    alertContainer.appendChild(toast);
    lucide.createIcons();

    // Remove after 5 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(50px)';
        setTimeout(() => toast.remove(), 500);
    }, 5000);
}

function alertTeacherOfDistraction(name, id, type) {
    console.log(`Student ${name} (${id}) ${type}`);
    
    // Create the popup in teacher's system
    createPopupAlert(name, id, type);

    // Update the list entry
    const student = state.students.find(s => s.id === id);
    if (student) {
        student.status = type === 'OPENED' ? 'Distracted' : 'Online';
        updateStudentList();
    }
}

function simulateJoin(name, id) {
    // This is now handled within channel.onmessage for the teacher
    console.log(`Student broadcast: ${name} (${id})`);
}

// Add some interaction effects
document.querySelectorAll('.option-card').forEach(card => {
    card.addEventListener('mouseenter', () => {
        // Play a subtle sound or trigger animation
    });
});
