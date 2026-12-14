/**
 * Migration Script: V2 Refinements (Order Indexes and Group Locks)
 */
const db = require('../database/db');

function up() {
    console.log('\n🚀 Running migration: V2 Refinements...\n');

    try {
        db.exec('BEGIN TRANSACTION');

        const addColumn = (table, column, def) => {
            try {
                db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
                console.log(`✅ Added ${column} to ${table}`);
            } catch (e) {
                if (!e.message.includes('duplicate column name')) throw e;
                console.log(`⚡ ${column} already exists on ${table}`);
            }
        };

        addColumn('categories', 'order_index', 'INTEGER DEFAULT 0');
        addColumn('question_groups', 'order_index', 'INTEGER DEFAULT 0');
        addColumn('questions', 'order_index', 'INTEGER DEFAULT 0');

        // Ensure attempts table has all V2 refinement columns
        addColumn('attempts', 'exam_duration_min', 'INTEGER DEFAULT 60'); // Minutes
        addColumn('attempts', 'selected_subjects', 'TEXT DEFAULT "[]"');
        addColumn('attempts', 'question_ids', 'TEXT');
        addColumn('attempts', 'group_ids', 'TEXT');

        db.exec('COMMIT');
        console.log('\n🎉 V2 Migration completed successfully.\n');
    } catch (err) {
        db.exec('ROLLBACK');
        console.error('❌ Migration failed:', err.message);
        process.exit(1);
    }
}

up();
