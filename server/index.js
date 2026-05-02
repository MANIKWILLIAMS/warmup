const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// Serve static files from the client directory
app.use(express.static(path.join(__dirname, '../client')));

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*", // allow all in development
        methods: ["GET", "POST"]
    }
});

// REST API for initial load
app.get('/api/tasks', (req, res) => {
    res.json(db.getTasks());
});

app.get('/api/messages', (req, res) => {
    res.json(db.getMessages());
});

app.get('/api/pages', (req, res) => {
    res.json(db.getPages());
});

// Socket.io real-time connection
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // When a user creates or updates a task
    socket.on('task:save', (taskData) => {
        const savedTask = db.saveTask(taskData);
        // Broadcast the saved task to ALL connected clients (including sender)
        io.emit('task:update', savedTask);
    });

    // When a user deletes a task
    socket.on('task:delete', (taskId) => {
        db.deleteTask(taskId);
        io.emit('task:removed', taskId);
    });

    // When a user sends a chat message
    socket.on('message:send', (msgData) => {
        const savedMsg = db.saveMessage({
            ...msgData,
            timestamp: new Date().toISOString()
        });
        io.emit('message:new', savedMsg);
    });

    // When a user saves a page
    socket.on('page:save', (pageData) => {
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

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
