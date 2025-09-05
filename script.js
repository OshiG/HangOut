// Premium Chat Room JavaScript

let ws, currentRoom, username;
let rooms = [];

// DOM Elements
const roomListEl = document.getElementById("roomList");
const msgInputEl = document.getElementById("msgInput");
const messagesEl = document.getElementById("messages");
const joinBtn = document.getElementById("joinBtn");
const sendBtn = document.getElementById("sendBtn");
const logoutBtn = document.getElementById("logoutBtn");
const usernameInput = document.getElementById("username");
const roomInput = document.getElementById("room");
const statusEl = document.getElementById("status");
const joinSection = document.getElementById("joinSection");
const chatSection = document.getElementById("chatSection");
const chatHeaderText = document.getElementById("chatHeaderText");
const membersEl = document.getElementById("members");

// Initialize WebSocket connection
function initWebSocket() {
    ws = new WebSocket("ws://localhost:2024");

    ws.onopen = () => {
        console.log("Connected to WebSocket server");
        statusEl.style.color = "var(--success)";
        statusEl.innerText = "";
    };

    ws.onmessage = (evt) => {
        const data = JSON.parse(evt.data);
        handleWebSocketMessage(data);
    };

    ws.onerror = (error) => {
        console.error("WebSocket error:", error);
        statusEl.style.color = "var(--danger)";
        statusEl.innerText = "Connection error. Please refresh.";
    };

    ws.onclose = () => {
        console.log("WebSocket connection closed");
        statusEl.style.color = "var(--warning)";
        statusEl.innerText = "Connection lost. Reconnecting...";
        setTimeout(initWebSocket, 3000);
    };
}

// Handle WebSocket messages
function handleWebSocketMessage(data) {
    switch(data.type) {
        case "rooms":
            rooms = data.rooms;
            renderRooms();
            break;
        case "members":
            showMembers(data.members);
            break;
        case "history":
            messagesEl.innerHTML = "";
            data.messages.forEach(msg => showMessage(msg));
            break;
        case "message":
        case "info":
            showMessage(data);
            break;
        case "error":
            statusEl.style.color = "var(--danger)";
            statusEl.innerText = data.message;
            break;
    }
}

// Render room list
function renderRooms() {
    roomListEl.innerHTML = "";
    
    if (rooms.length === 0) {
        const li = document.createElement("li");
        li.className = "empty-state";
        li.textContent = "No active Rooms";
        roomListEl.appendChild(li);
        return;
    }
    
    rooms.forEach(room => {
        const li = document.createElement("li");
        li.textContent = room;
        
        if (room === currentRoom) {
            li.classList.add("active");
        }
        
        li.onclick = () => handleRoomClick(room);
        roomListEl.appendChild(li);
    });
}

// Handle room click
function handleRoomClick(room) {
    if (!username) {
        statusEl.style.color = "var(--warning)";
        statusEl.innerText = "Please enter username first";
        usernameInput.focus();
        return;
    }
    
    if (currentRoom && currentRoom !== room) {
        const confirmSwitch = confirm(`Switch from "${currentRoom}" to "${room}"?`);
        if (!confirmSwitch) return;
        
        ws.send(JSON.stringify({ 
            type: "leave", 
            room: currentRoom 
        }));
        messagesEl.innerHTML = "";
    }
    
    currentRoom = room;
    roomInput.value = room;
    updateChatHeader();
    
    ws.send(JSON.stringify({ 
        type: "join", 
        username, 
        room: currentRoom 
    }));
    
    renderRooms();
}

// Update chat header
function updateChatHeader() {
    chatHeaderText.innerText = `Room: ${currentRoom} | You: ${username}`;
}

// Join room handler
function handleJoin() {
    const usernameValue = usernameInput.value.trim();
    const roomValue = roomInput.value.trim();
    
    if (!usernameValue || !roomValue) {
        statusEl.style.color = "var(--danger)";
        statusEl.innerText = "Please fill in all fields";
        return;
    }
    
    username = usernameValue;
    currentRoom = roomValue;
    
    ws.send(JSON.stringify({ 
        type: "join", 
        username, 
        room: currentRoom 
    }));
    
    joinSection.style.display = "none";
    chatSection.style.display = "flex";
    updateChatHeader();
    
    // Focus message input
    setTimeout(() => msgInputEl.focus(), 100);
}

// Send message handler
function sendMessage() {
    const message = msgInputEl.value.trim();
    if (!message) return;
    
    ws.send(JSON.stringify({ 
        type: "message", 
        room: currentRoom, 
        message 
    }));
    
    msgInputEl.value = "";
    msgInputEl.focus();
}

// Logout handler
function handleLogout() {
    if (currentRoom) {
        ws.send(JSON.stringify({ 
            type: "leave", 
            room: currentRoom 
        }));
    }
    
    username = null;
    currentRoom = null;
    
    chatSection.style.display = "none";
    joinSection.style.display = "flex";

    membersEl.innerHTML = '<li class="empty-state">Join a Room to see members</li>';
    messagesEl.innerHTML = "";
    usernameInput.value = "";
    roomInput.value = "";
    statusEl.innerText = "";
    
    showTempMessage("You have logged out successfully", 2000);
}

// Show message in chat
function showMessage(data) {
    const messageDiv = document.createElement("div");
    messageDiv.className = "message";
    
    if (data.type === "info") {
        messageDiv.classList.add("info");
        messageDiv.innerText = data.message;
    } else {
        if (data.username === username) {
            messageDiv.classList.add("me");
        } else {
            messageDiv.classList.add("user");
        }
        
        messageDiv.innerText = `${data.username}: ${data.message}`;
        
        // Add timestamp
        const now = new Date();
        const hours = now.getHours().toString().padStart(2, '0');
        const minutes = now.getMinutes().toString().padStart(2, '0');
        
        const timeDiv = document.createElement("div");
        timeDiv.className = "msg-time";
        timeDiv.innerText = `${hours}:${minutes}`;
        messageDiv.appendChild(timeDiv);
    }
    
    messagesEl.appendChild(messageDiv);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

// Show members list
function showMembers(members) {
    membersEl.innerHTML = "";
    
    if (members.length === 0) {
        const li = document.createElement("li");
        li.className = "empty-state";
        li.textContent = "No members online";
        membersEl.appendChild(li);
        return;
    }
    
    members.forEach(member => {
        const li = document.createElement("li");
        li.textContent = member;
        membersEl.appendChild(li);
    });
}

// Show temporary message
function showTempMessage(text, duration = 1500) {
    const messageDiv = document.createElement("div");
    messageDiv.className = "message info";
    messageDiv.innerText = text;
    
    messagesEl.appendChild(messageDiv);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    
    setTimeout(() => {
        messageDiv.style.opacity = "0";
        setTimeout(() => messageDiv.remove(), 300);
    }, duration);
}

// Event Listeners
joinBtn.onclick = handleJoin;
sendBtn.onclick = sendMessage;
logoutBtn.onclick = handleLogout;

// Enter key handlers
msgInputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

usernameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        roomInput.focus();
    }
});

roomInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        handleJoin();
    }
});

// Initialize WebSocket on page load
initWebSocket();

// Add smooth scroll to messages
messagesEl.addEventListener("scroll", () => {
    if (messagesEl.scrollTop < messagesEl.scrollHeight - messagesEl.clientHeight - 100) {
        messagesEl.classList.add("has-unread");
    } else {
        messagesEl.classList.remove("has-unread");
    }
});

// Handle connection status indicator
setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
        document.querySelector(".online-indicator")?.style.setProperty("background", "var(--success)");
    } else {
        document.querySelector(".online-indicator")?.style.setProperty("background", "var(--warning)");
    }
}, 1000);

// Add typing indicator (optional enhancement)
let typingTimer;
msgInputEl.addEventListener("input", () => {
    clearTimeout(typingTimer);
    if (msgInputEl.value && currentRoom) {
        // Could send typing status to server here
        typingTimer = setTimeout(() => {
            // Stop typing indicator
        }, 1000);
    }
});

// Handle window resize for responsive design
function handleResize() {
    if (window.innerWidth <= 768) {
        document.body.classList.add("mobile-view");
    } else {
        document.body.classList.remove("mobile-view");
    }
}

window.addEventListener("resize", handleResize);
handleResize();

// Prevent accidental page refresh
window.addEventListener("beforeunload", (e) => {
    if (username && currentRoom) {
        e.preventDefault();
        e.returnValue = "Are you sure you want to leave the chat?";
    }
});

console.log("Premium Chat Room initialized successfully");
    