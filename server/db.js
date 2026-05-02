const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'database.json');

// Initialize database file if it doesn't exist
if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify({ tasks: [], messages: [], pages: [] }, null, 2));
}

function readDb() {
    const data = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(data);
}

function writeDb(data) {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

function getTasks() {
    return readDb().tasks;
}

function saveTask(task) {
    const db = readDb();
    const existingIndex = db.tasks.findIndex(t => t.id === task.id);
    if (existingIndex >= 0) {
        db.tasks[existingIndex] = task;
    } else {
        db.tasks.push(task);
    }
    writeDb(db);
    return task;
}

function deleteTask(id) {
    const db = readDb();
    db.tasks = db.tasks.filter(t => t.id !== id);
    writeDb(db);
}

function getMessages() {
    return readDb().messages || [];
}

function saveMessage(message) {
    const db = readDb();
    if (!db.messages) db.messages = [];
    db.messages.push(message);
    writeDb(db);
    return message;
}

function getPages() {
    return readDb().pages || [];
}

function savePage(page) {
    const db = readDb();
    if (!db.pages) db.pages = [];
    db.pages.push(page);
    writeDb(db);
    return page;
}

module.exports = {
    getTasks,
    saveTask,
    deleteTask,
    getMessages,
    saveMessage,
    getPages,
    savePage
};
