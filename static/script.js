const socket = io();
let username = '';
let isConnected = false;
let isJoined = false;

// DOM Elements
const usernameInput = document.getElementById('usernameInput');
const joinBtn = document.getElementById('joinBtn');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const messagesContainer = document.getElementById('messagesContainer');
const usersList = document.getElementById('usersList');
const userCount = document.getElementById('userCount');
const connectionStatus = document.getElementById('connectionStatus');
const typingIndicator = document.getElementById('typingIndicator');
const typingUser = document.getElementById('typingUser');

let typingTimeout;
let currentUser = '';

console.log('Page loaded - Fresh socket connection');

// Socket Events
socket.on('connect', () => {
    console.log('Socket connected, ID:', socket.id);
    isConnected = true;
    updateConnectionStatus(true);
});

socket.on('connection_response', (data) => {
    console.log('Connected to server:', data);
    isConnected = true;
    updateConnectionStatus(true);
});

socket.on('disconnect', () => {
    console.log('Disconnected from server');
    isConnected = false;
    updateConnectionStatus(false);
});

socket.on('user_joined', (data) => {
    console.log('User joined event received:', data);
    
    username = data.username;
    currentUser = data.username;
    isJoined = true;
    
    console.log('This tab username is now:', username);
    
    // Clear welcome message and load history
    messagesContainer.innerHTML = '';
    
    // Display chat history
    if (data.chat_history && data.chat_history.length > 0) {
        data.chat_history.forEach(msg => {
            if (msg.type === 'notification') {
                displayNotification(msg.message);
            } else if (msg.type === 'message') {
                displayMessage(msg.username, msg.message, msg.timestamp, msg.username === currentUser);
            }
        });
    }
    
    updateUI();
    messageInput.focus();
});

socket.on('new_message', (data) => {
    console.log('New message:', data);
    displayMessage(data.username, data.message, data.timestamp, data.username === currentUser);
    hideTypingIndicator();
});

socket.on('user_left', (data) => {
    console.log('User left:', data);
    displayNotification(`${data.username} left the chat`);
    updateUserCount(data.user_count);
});

socket.on('active_users', (data) => {
    console.log('Active users:', data);
    updateUsersList(data.users);
    updateUserCount(data.count);
});

socket.on('user_typing', (data) => {
    if (data.username !== currentUser) {
        showTypingIndicator(data.username);
    }
});

// Functions
function joinChat() {
    const name = usernameInput.value.trim();
    
    console.log('Join button clicked, name entered:', name);
    
    if (!name) {
        alert('Please enter your name');
        return;
    }
    
    console.log('Emitting join event with username:', name);
    socket.emit('join', { username: name });
    usernameInput.disabled = true;
    joinBtn.disabled = true;
}

function sendMessage() {
    const message = messageInput.value.trim();
    
    if (!message) {
        return;
    }
    
    console.log(currentUser, 'sending message:', message);
    socket.emit('send_message', { message });
    messageInput.value = '';
    messageInput.focus();
}

function displayMessage(username, message, timestamp, isOwn = false) {
    const messageEl = document.createElement('div');
    messageEl.className = `message ${isOwn ? 'own' : ''}`;
    
    const time = new Date(timestamp).toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    messageEl.innerHTML = `
        <div class="message-content">
            ${!isOwn ? `<div class="message-username">${username}</div>` : ''}
            <div>${escapeHtml(message)}</div>
            <div class="message-timestamp">${time}</div>
        </div>
    `;
    
    messagesContainer.appendChild(messageEl);
    scrollToBottom();
}

function displayNotification(message) {
    const notificationEl = document.createElement('div');
    notificationEl.className = 'notification';
    notificationEl.textContent = message;
    messagesContainer.appendChild(notificationEl);
    scrollToBottom();
}

function updateUsersList(users) {
    usersList.innerHTML = '';
    users.forEach(user => {
        const li = document.createElement('li');
        li.textContent = `👤 ${user.username}`;
        usersList.appendChild(li);
    });
}

function updateUserCount(count) {
    userCount.textContent = count;
}

function updateConnectionStatus(connected) {
    if (connected) {
        connectionStatus.textContent = '🟢 Connected';
        connectionStatus.className = 'connection-status connected';
    } else {
        connectionStatus.textContent = '🔴 Disconnected';
        connectionStatus.className = 'connection-status disconnected';
    }
}

function updateUI() {
    messageInput.disabled = false;
    sendBtn.disabled = false;
    usernameInput.value = '';
    usernameInput.placeholder = `✓ Joined as: ${username}`;
    usernameInput.disabled = true;
    joinBtn.disabled = true;
    
    console.log('UI updated for user:', username);
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showTypingIndicator(user) {
    typingUser.textContent = `${user} is typing`;
    typingIndicator.classList.add('active');
    
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        hideTypingIndicator();
    }, 3000);
}

function hideTypingIndicator() {
    typingIndicator.classList.remove('active');
}

// Event Listeners
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
    
    if (isJoined) {
        socket.emit('typing');
    }
});

usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        joinChat();
    }
});

usernameInput.focus();