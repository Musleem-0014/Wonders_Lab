/**
 * Database Utility Helpers
 * Thin wrappers around Node's built-in 'node:sqlite' API.
 * Used across all controllers/services for clean, consistent DB access.
 */

const db = require('./db');

/**
 * Execute a statement that modifies data (INSERT, UPDATE, DELETE).
 * Returns { id: lastInsertRowid, changes: number }.
 *
 * @param {string} sql    - Parameterised SQL statement
 * @param {Array}  params - Bound parameters
 */
function dbRun(sql, params = []) {
    const stmt = db.prepare(sql);
    const result = stmt.run(...params);
    return { id: result.lastInsertRowid, changes: result.changes };
}

/**
 * Fetch a single row.
 * Returns the row object, or undefined if not found.
 *
 * @param {string} sql
 * @param {Array}  params
 */
function dbGet(sql, params = []) {
    const stmt = db.prepare(sql);
    return stmt.get(...params);
}

/**
 * Fetch all matching rows.
 * Returns an array of row objects (empty array if none).
 *
 * @param {string} sql
 * @param {Array}  params
 */
function dbAll(sql, params = []) {
    const stmt = db.prepare(sql);
    return stmt.all(...params);
}

/**
 * Run multiple operations inside a single atomic transaction.
 * Automatically rolls back on any error.
 *
 * @param {Array<{sql: string, params: Array}>} operations
 * @returns {Array<{id, changes}>}
 */
function dbTransaction(operations) {
    const results = [];

    try {
        db.exec('BEGIN TRANSACTION');
        for (const { sql, params = [] } of operations) {
            const stmt = db.prepare(sql);
            const result = stmt.run(...params);
            results.push({ id: result.lastInsertRowid, changes: result.changes });
        }
        db.exec('COMMIT');
    } catch (err) {
        db.exec('ROLLBACK');
        throw err;
    }

    return results;
}

module.exports = { dbRun, dbGet, dbAll, dbTransaction };
