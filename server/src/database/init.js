/**
 * Database Initialization — Schema Creation
 *
 * Creates all required tables for CBTPro using native 'node:sqlite'.
 * Safe to run multiple times — uses CREATE TABLE IF NOT EXISTS.
 */

const db = require('./db');
const bcrypt = require('bcryptjs');

function initDatabase() {
  console.log('\n🗂️  Initializing CBTPro database schema...\n');

  try {
    // Run all DDL inside a single transaction
    db.exec('BEGIN TRANSACTION');

    // ── Admins ──────────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS admins (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        username      TEXT    NOT NULL UNIQUE,
        password_hash TEXT    NOT NULL,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // Seed default admin account if not exists
    const adminCheck = db.prepare('SELECT id FROM admins WHERE username = ?').get('admin');
    if (!adminCheck) {
      const defaultHash = bcrypt.hashSync('admin123', 10);
      db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').run('admin', defaultHash);
    }

    // ── Students ────────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS students (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        access_code   TEXT    NOT NULL UNIQUE,
        full_name     TEXT    NOT NULL,
        email         TEXT,
        phone         TEXT,
        is_active     INTEGER NOT NULL DEFAULT 1,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // ── Settings (singleton — always row id=1) ───────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        id                INTEGER PRIMARY KEY DEFAULT 1,
        active_exam_type  TEXT    NOT NULL DEFAULT 'JAMB',
        show_results      INTEGER NOT NULL DEFAULT 0,
        exam_duration_min INTEGER NOT NULL DEFAULT 120,
        max_attempts      INTEGER NOT NULL DEFAULT 1,
        updated_at        TEXT    NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // Seed the default settings row
    db.exec(`INSERT OR IGNORE INTO settings (id) VALUES (1)`);

    // ── Exams ────────────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS exams (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_type   TEXT    NOT NULL,
        year        INTEGER NOT NULL,
        title       TEXT,
        is_active   INTEGER NOT NULL DEFAULT 1,
        created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
        UNIQUE(exam_type, year)
      )
    `);

    // ── Subjects ─────────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS subjects (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL UNIQUE,
        code        TEXT    NOT NULL UNIQUE,
        created_at TEXT    NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // ── Admin Logs ───────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS admin_logs (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_username TEXT    NOT NULL,
        action         TEXT    NOT NULL,
        target         TEXT    NOT NULL,
        target_id      INTEGER,
        created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // ── Exam <-> Subject Join Table ──────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS exam_subjects (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id     INTEGER NOT NULL REFERENCES exams(id)    ON DELETE CASCADE,
        subject_id  INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        UNIQUE(exam_id, subject_id)
      )
    `);

    // ── Categories ───────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS categories (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL,
        exam_type   TEXT    NOT NULL,
        created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
        UNIQUE(name, exam_type)
      )
    `);

    // ── Question Groups ──────────────────────────────────────────────────────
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

    // ── Questions ────────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS questions (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id         INTEGER NOT NULL REFERENCES exams(id)    ON DELETE CASCADE,
        subject_id      INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        category_id     INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        group_id        INTEGER REFERENCES question_groups(id) ON DELETE SET NULL,
        question_text   TEXT    NOT NULL,
        option_a        TEXT    NOT NULL,
        option_b        TEXT    NOT NULL,
        option_c        TEXT    NOT NULL,
        option_d        TEXT    NOT NULL,
        correct_option  TEXT    NOT NULL CHECK(correct_option IN ('A','B','C','D')),
        explanation     TEXT,
        image_url       TEXT,
        is_deleted      INTEGER DEFAULT 0,
        created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // ── Attempts ─────────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS attempts (
        id                INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id        INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        exam_id           INTEGER NOT NULL REFERENCES exams(id)    ON DELETE CASCADE,
        exam_type         TEXT    NOT NULL,
        exam_duration_min INTEGER NOT NULL,
        selected_subjects TEXT    NOT NULL DEFAULT '[]',
        question_ids      TEXT, 
        status            TEXT    NOT NULL DEFAULT 'in_progress',
        score             REAL,
        total_questions   INTEGER,
        started_at        TEXT    NOT NULL DEFAULT (datetime('now')),
        submitted_at      TEXT
      )
    `);

    // ── Answers ──────────────────────────────────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS answers (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        attempt_id      INTEGER NOT NULL REFERENCES attempts(id)  ON DELETE CASCADE,
        question_id     INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        chosen_option   TEXT    CHECK(chosen_option IN ('A','B','C','D')),
        is_correct      INTEGER,
        answered_at     TEXT    DEFAULT (datetime('now')),
        UNIQUE(attempt_id, question_id)
      )
    `);

    // ── Exam Violations (Anti-Cheat Logging) ────────────────────────────────
    db.exec(`
      CREATE TABLE IF NOT EXISTS exam_violations (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id   INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        attempt_id   INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
        event_type   TEXT    NOT NULL,      -- 'tab_switch' | 'fullscreen_exit' | 'copy_attempt' | 'auto_submitted'
        description  TEXT,
        created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // ── Performance Indexes ──────────────────────────────────────────────────
    db.exec(`CREATE INDEX IF NOT EXISTS idx_students_access_code   ON students(access_code)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_questions_exam_subject  ON questions(exam_id, subject_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_attempts_student        ON attempts(student_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_answers_attempt         ON answers(attempt_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_violations_attempt      ON exam_violations(attempt_id)`);


    db.exec('COMMIT');
    console.log('✅ All database tables created successfully.\n');

  } catch (err) {
    db.exec('ROLLBACK');
    console.error('❌ Database initialization failed:', err.message);
    process.exit(1);
  }
}

initDatabase();

module.exports = { initDatabase };
