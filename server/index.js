const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const db = require('./db');

const app = express();

// Security Middleware
app.use(helmet({
    contentSecurityPolicy: false, // Disable for easier development with CDNs
}));
app.use(cors());
app.use(express.json());

// Serve static files from the client directory
app.use(express.static(path.join(__dirname, '../client')));

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*", 
        methods: ["GET", "POST"]
    }
});

// REST API for initial load
app.get('/api/tasks', (req, res) => {
    try {
        res.json(db.getTasks());
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch tasks" });
    }
});

app.get('/api/messages', (req, res) => {
    try {
        res.json(db.getMessages());
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch messages" });
    }
});

app.get('/api/pages', (req, res) => {
    try {
        res.json(db.getPages());
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch pages" });
    }
});

// Socket.io real-time connection
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // When a user creates or updates a task
    socket.on('task:save', (taskData) => {
        if (!taskData || !taskData.title) return;
        const savedTask = db.saveTask(taskData);
        io.emit('task:update', savedTask);
    });

    // When a user deletes a task
    socket.on('task:delete', (taskId) => {
        if (!taskId) return;
        db.deleteTask(taskId);
        io.emit('task:removed', taskId);
    });

    // When a user sends a chat message
    socket.on('message:send', (msgData) => {
        if (!msgData || !msgData.text) return;
        const savedMsg = db.saveMessage({
            ...msgData,
            timestamp: new Date().toISOString()
        });
        io.emit('message:new', savedMsg);
    });

    // When a user saves a page
    socket.on('page:save', (pageData) => {
        if (!pageData || !pageData.title) return;
        const savedPage = db.savePage({
            ...pageData,
            createdAt: new Date().toISOString()
        });
        io.emit('page:new', savedPage);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

// Catch-all route to serve the frontend (SPA support)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/index.html'));
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
