/**
 * Database Connection Module
 * Uses Node 22.5.0+'s built-in 'node:sqlite' API.
 */

// Load .env explicitly in case db.js is run directly (e.g. init script)
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

// Determine path from .env or fallback
let DB_PATH = process.env.DB_PATH;
if (!DB_PATH) {
    // Fallback if not provided in .env
    const DATA_DIR = path.join(__dirname, '..', '..', 'data');
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    DB_PATH = path.join(DATA_DIR, 'cbtpro.db');
} else {
    // If provided, resolve to absolute path from project root
    DB_PATH = path.resolve(__dirname, '..', '..', DB_PATH);
    const DATA_DIR = path.dirname(DB_PATH);
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

// Open (or create) the database file
const db = new DatabaseSync(DB_PATH);

// Enable WAL mode — better performance for multiple LAN readers
db.exec('PRAGMA journal_mode = WAL');

// Enforce foreign key constraints
db.exec('PRAGMA foreign_keys = ON');

console.log('📦 Connected to SQLite database at:', DB_PATH);

module.exports = db;
