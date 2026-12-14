/**
 * Script to clear all exam-related data for a fresh start.
 * Clears: questions, groups, categories, exams, subjects, attempts, answers, violations.
 * Keeps: admins, students, settings.
 */
const db = require('../database/db');

function clearData() {
    console.log('\n🗑️  Clearing all exam-related data...\n');

    try {
        db.exec('BEGIN TRANSACTION');

        // Delete in order to respect potential (though often disabled in SQLite by default) FK constraints
        const tables = [
            'answers',
            'exam_violations',
            'attempts',
            'questions',
            'question_groups',
            'categories',
            'exam_subjects',
            'exams',
            'subjects'
        ];

        for (const table of tables) {
            db.exec(`DELETE FROM ${table}`);
            console.log(`✅ Cleared table: ${table}`);

            // Reset autoincrement
            db.exec(`DELETE FROM sqlite_sequence WHERE name = '${table}'`);
        }

        db.exec('COMMIT');
        console.log('\n✨ Database is now fresh and ready for your own data!\n');
    } catch (err) {
        db.exec('ROLLBACK');
        console.error('❌ Failed to clear data:', err.message);
        process.exit(1);
    }
}

clearData();
