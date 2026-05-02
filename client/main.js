import { io } from 'socket.io-client';

// Application State
let currentUser = null;
let tasks = [];
let messages = [];
let pages = [];

// DOM Elements
const loginModal = document.getElementById('login-modal');
const appContainer = document.getElementById('app-container');
const usernameInput = document.getElementById('username-input');
const joinBtn = document.getElementById('join-btn');
const displayName = document.getElementById('display-name');
const userAvatar = document.getElementById('user-avatar');

const taskModal = document.getElementById('task-modal');
const addTaskBtn = document.getElementById('add-task-btn');
const cancelTaskBtn = document.getElementById('cancel-task-btn');
const saveTaskBtn = document.getElementById('save-task-btn');
const taskTitle = document.getElementById('task-title');
const taskDesc = document.getElementById('task-desc');
const taskPriority = document.getElementById('task-priority');

const colTodo = document.getElementById('col-todo').querySelector('.task-list');
const colInprogress = document.getElementById('col-inprogress').querySelector('.task-list');
const colDone = document.getElementById('col-done').querySelector('.task-list');

const analyticsTableBody = document.getElementById('analytics-table-body');
const calendarGrid = document.getElementById('calendar-grid');
const pagesList = document.getElementById('pages-list');
const newPageBtn = document.getElementById('new-page-btn');

const chatInput = document.getElementById('chat-input');
const sendMsgBtn = document.getElementById('send-msg-btn');
const messagesContainer = document.getElementById('messages-container');

// Socket.io Connection
const API_URL = window.location.hostname === 'localhost' ? 'http://localhost:3001' : window.location.origin;
const socket = io(API_URL, { autoConnect: false });

// Initialize App
function init() {
  // Event Listeners
  joinBtn.addEventListener('click', handleJoin);
  usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleJoin();
  });

  addTaskBtn.addEventListener('click', () => taskModal.classList.remove('hidden'));
  cancelTaskBtn.addEventListener('click', () => {
    taskModal.classList.add('hidden');
    taskTitle.value = '';
    taskDesc.value = '';
  });
  saveTaskBtn.addEventListener('click', handleSaveTask);

  sendMsgBtn.addEventListener('click', handleSendMessage);
  chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSendMessage();
  });

  const tabs = [
    { nav: 'nav-summary', view: 'summary-view' },
    { nav: 'nav-board', view: 'command-center-view' },
    { nav: 'nav-list', view: 'analytics-view' },
    { nav: 'nav-calendar', view: 'calendar-view' },
    { nav: 'nav-timeline', view: 'timeline-view' },
    { nav: 'nav-forms', view: 'forms-view' },
    { nav: 'nav-pages', view: 'pages-view' },
    { nav: 'nav-issues', view: 'issues-view' },
    { nav: 'nav-reports', view: 'reports-view' }
  ];

  tabs.forEach(tab => {
    const navEl = document.getElementById(tab.nav);
    if (navEl) {
      navEl.addEventListener('click', (e) => {
        e.preventDefault();
        // Hide all views and deactivate all links
        tabs.forEach(t => {
          const tNav = document.getElementById(t.nav);
          const tView = document.getElementById(t.view);
          if (tNav) tNav.classList.remove('active');
          if (tView) tView.classList.add('hidden');
        });

        // Activate the clicked tab
        navEl.classList.add('active');
        const viewEl = document.getElementById(tab.view);
        if (viewEl) viewEl.classList.remove('hidden');

        // Trigger specific renders
        if (tab.nav === 'nav-list') {
          renderAnalytics();
        }
      });
    }
  });

  if (newPageBtn) {
    newPageBtn.addEventListener('click', () => {
      const title = prompt('Enter page title:');
      if (title) {
        socket.emit('page:save', { title, author: currentUser });
      }
    });
  }

  // Persistent Login Check
  const savedUser = localStorage.getItem('prism_user');
  if (savedUser) {
    usernameInput.value = savedUser;
    handleJoin();
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);

  setupSocketListeners();
}

function handleJoin() {
  const name = usernameInput.value.trim();
  if (!name) {
    alert("Please enter a name to join.");
    return;
  }
  
  currentUser = name;
  localStorage.setItem('prism_user', name);
  
  displayName.textContent = currentUser;
  userAvatar.textContent = currentUser.charAt(0).toUpperCase();
  
  loginModal.classList.add('hidden');
  appContainer.classList.remove('hidden');

  // Connect socket if not connected
  if (!socket.connected) {
    socket.connect();
  }
  fetchInitialData();
}

function handleLogout() {
  localStorage.removeItem('prism_user');
  location.reload();
}

async function fetchInitialData() {
  try {
    const [tasksRes, messagesRes, pagesRes] = await Promise.all([
      fetch(`${API_URL}/api/tasks`),
      fetch(`${API_URL}/api/messages`),
      fetch(`${API_URL}/api/pages`)
    ]);
    
    tasks = await tasksRes.json();
    messages = await messagesRes.json();
    pages = await pagesRes.json();
    
    renderTasks();
    renderMessages();
    renderPages();
  } catch (error) {
    console.error('Failed to fetch initial data:', error);
    showNotification('Error loading data. Please check your connection.');
  }
}

function setupSocketListeners() {
  socket.on('task:update', (task) => {
    const idx = tasks.findIndex(t => t.id === task.id);
    if (idx >= 0) {
      const oldStatus = tasks[idx].status;
      tasks[idx] = task;
      if (oldStatus !== task.status) {
        showNotification(`Task "${task.title}" moved to ${task.status}`);
      }
    } else {
      tasks.push(task);
      showNotification(`New task created: "${task.title}"`);
    }
    renderTasks();
  });

  socket.on('task:removed', (taskId) => {
    tasks = tasks.filter(t => t.id !== taskId);
    renderTasks();
  });

  socket.on('message:new', (msg) => {
    messages.push(msg);
    renderMessages();
  });

  socket.on('page:new', (page) => {
    pages.push(page);
    renderPages();
  });
}

// Task Management
function handleSaveTask() {
  const title = taskTitle.value.trim();
  const desc = taskDesc.value.trim();
  const priority = taskPriority.value;

  if (!title) return;

  const taskData = {
    id: Date.now().toString(),
    title,
    desc,
    priority,
    status: 'todo',
    assignee: currentUser,
    dueDate: new Date(Date.now() + 86400000 * Math.floor(Math.random() * 14)).toISOString() // Random due date within 14 days
  };

  socket.emit('task:save', taskData);
  
  taskModal.classList.add('hidden');
  taskTitle.value = '';
  taskDesc.value = '';
}

function changeTaskStatus(taskId, newStatus) {
  const task = tasks.find(t => t.id === taskId);
  if (task) {
    task.status = newStatus;
    socket.emit('task:save', task);
  }
}

function deleteTask(taskId) {
  if (confirm('Are you sure you want to delete this task?')) {
    socket.emit('task:delete', taskId);
  }
}

function renderTasks() {
  colTodo.innerHTML = '';
  colInprogress.innerHTML = '';
  colDone.innerHTML = '';

  let todoCount = 0;
  let inprogressCount = 0;
  let doneCount = 0;

  tasks.forEach(task => {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.draggable = true;
    
    // Drag & Drop logic could be added here
    
    card.innerHTML = `
      <div class="task-header">
        <span class="task-title">${escapeHTML(task.title)}</span>
        <button class="btn icon-btn" style="width:24px;height:24px;padding:0;background:transparent;color:var(--danger-color)" onclick="window.deleteTask('${task.id}')">✕</button>
      </div>
      <p class="task-desc">${escapeHTML(task.desc)}</p>
      <div class="task-footer">
        <span class="task-priority priority-${task.priority}">${task.priority}</span>
        <span class="task-assignee">@${escapeHTML(task.assignee)}</span>
      </div>
      <div class="task-actions" style="margin-top: 10px">
        <select onchange="window.changeTaskStatus('${task.id}', this.value)">
          <option value="todo" ${task.status === 'todo' ? 'selected' : ''}>To Do</option>
          <option value="inprogress" ${task.status === 'inprogress' ? 'selected' : ''}>In Progress</option>
          <option value="done" ${task.status === 'done' ? 'selected' : ''}>Done</option>
        </select>
      </div>
    `;

    if (task.status === 'todo') {
      colTodo.appendChild(card);
      todoCount++;
    } else if (task.status === 'inprogress') {
      colInprogress.appendChild(card);
      inprogressCount++;
    } else {
      colDone.appendChild(card);
      doneCount++;
    }
  });

  document.querySelector('#col-todo .badge').textContent = todoCount;
  document.querySelector('#col-inprogress .badge').textContent = inprogressCount;
  document.querySelector('#col-done .badge').textContent = doneCount;
  
  renderAnalytics();
  renderCalendar();
}

function renderCalendar() {
  if (!calendarGrid) return;
  calendarGrid.innerHTML = '';
  // Simple list representation for calendar demo
  tasks.forEach(task => {
    const el = document.createElement('div');
    el.style.padding = '0.5rem';
    el.style.borderBottom = '1px solid var(--glass-border)';
    const dateStr = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No Date';
    el.innerHTML = `<strong>${dateStr}</strong>: ${escapeHTML(task.title)} <span class="badge priority-${task.priority}">@${escapeHTML(task.assignee)}</span>`;
    calendarGrid.appendChild(el);
  });
}

function renderPages() {
  if (!pagesList) return;
  pagesList.innerHTML = '';
  pages.forEach(page => {
    const el = document.createElement('div');
    el.className = 'task-card'; // Reuse styling
    const dateStr = page.createdAt ? new Date(page.createdAt).toLocaleDateString() : '';
    el.innerHTML = `
      <div class="task-header"><span class="task-title">📄 ${escapeHTML(page.title)}</span></div>
      <p class="task-desc">Wiki documentation page.</p>
      <div class="task-footer"><span class="task-assignee">By @${escapeHTML(page.author)}</span><span class="badge">${dateStr}</span></div>
    `;
    pagesList.appendChild(el);
  });
}

function renderAnalytics() {
  if (!analyticsTableBody) return;
  analyticsTableBody.innerHTML = '';
  
  tasks.forEach(task => {
    const tr = document.createElement('tr');
    
    let statusText = 'To Do';
    if (task.status === 'inprogress') statusText = 'In Progress';
    if (task.status === 'done') statusText = 'Done';
    
    tr.innerHTML = `
      <td><strong>${escapeHTML(task.title)}</strong></td>
      <td class="desc-cell" title="${escapeHTML(task.desc)}">${escapeHTML(task.desc)}</td>
      <td><span class="task-priority priority-${task.priority}">${task.priority}</span></td>
      <td>${statusText}</td>
      <td class="task-assignee">@${escapeHTML(task.assignee)}</td>
    `;
    analyticsTableBody.appendChild(tr);
  });
}

// Global functions for inline HTML handlers
window.changeTaskStatus = changeTaskStatus;
window.deleteTask = deleteTask;

// Chat Management
function handleSendMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  socket.emit('message:send', {
    author: currentUser,
    text
  });

  chatInput.value = '';
}

function renderMessages() {
  messagesContainer.innerHTML = '';
  
  messages.forEach(msg => {
    const isSelf = msg.author === currentUser;
    const msgEl = document.createElement('div');
    msgEl.className = `message ${isSelf ? 'self' : ''}`;
    
    const timeString = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    msgEl.innerHTML = `
      <div class="msg-header">
        <span class="msg-author">${escapeHTML(msg.author)}</span>
        <span class="msg-time">${timeString}</span>
      </div>
      <div class="msg-bubble">${escapeHTML(msg.text)}</div>
    `;
    
    messagesContainer.appendChild(msgEl);
  });
  
  // Auto-scroll to bottom
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Utility
function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showNotification(message) {
  const container = document.getElementById('notification-container');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.className = 'notification-toast';
  toast.textContent = message;
  
  container.appendChild(toast);
  
  // Remove after 3 seconds
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => {
      if (container.contains(toast)) {
        container.removeChild(toast);
      }
    }, 300);
  }, 3000);
}

// Start
init();
