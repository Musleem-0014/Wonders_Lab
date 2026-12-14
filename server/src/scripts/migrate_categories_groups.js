/**
 * Migration Script: Categories & Question Groups
 */
const db = require('../database/db');

function up() {
    console.log('\n🚀 Running migration: Categories and Question Groups...\n');

    try {
        db.exec('BEGIN TRANSACTION');

        // 1. Create categories table
        db.exec(`
            CREATE TABLE IF NOT EXISTS categories (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                name        TEXT    NOT NULL,
                exam_type   TEXT    NOT NULL,
                created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
                UNIQUE(name, exam_type)
            )
        `);
        console.log('✅ Created categories table');

        // 2. Create question_groups table
        db.exec(`
            CREATE TABLE IF NOT EXISTS question_groups (
                id             INTEGER PRIMARY KEY AUTOINCREMENT,
                category_id    INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
                exam_id        INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
                title          TEXT    NOT NULL,
                passage_text   TEXT,
                created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
            )
        `);
        console.log('✅ Created question_groups table');

        // 3. Update questions table
        // SQLite supports ADD COLUMN but not ADD FOREIGN KEY for existing tables.
        // We'll just add the columns. We can verify if they already exist first.
        try {
            db.exec(`ALTER TABLE questions ADD COLUMN category_id INTEGER`);
            console.log('✅ Added category_id to questions table');
        } catch (e) {
            if (!e.message.includes('duplicate column name')) {
                throw e;
            } else {
                console.log('⚡ category_id already exists on questions table');
            }
        }

        try {
            db.exec(`ALTER TABLE questions ADD COLUMN group_id INTEGER`);
            console.log('✅ Added group_id to questions table');
        } catch (e) {
            if (!e.message.includes('duplicate column name')) {
                throw e;
            } else {
                console.log('⚡ group_id already exists on questions table');
            }
        }

        db.exec('COMMIT');
        console.log('\n🎉 Migration completed successfully.\n');
    } catch (err) {
        db.exec('ROLLBACK');
        console.error('❌ Migration failed:', err.message);
        process.exit(1);
    }
}

up();
