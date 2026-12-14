const db = require('../database/db');
const bcrypt = require('bcryptjs');

function seedData() {
    console.log('\n🌱 Seeding test data...\n');

    try {
        db.exec('BEGIN TRANSACTION');

        // Insert Students
        const stmtStudent = db.prepare(`
            INSERT OR IGNORE INTO students (access_code, full_name, email, phone) 
            VALUES (?, ?, ?, ?)
        `);
        stmtStudent.run('STD12345', 'John Doe', 'john@example.com', '08012345678');
        stmtStudent.run('STD67890', 'Jane Smith', 'jane@example.com', '08087654321');
        stmtStudent.run('DEMO', 'Demo User', 'demo@example.com', '08000000000');

        console.log('✅ Students seeded.');

        // Update Settings
        db.prepare(`UPDATE settings SET active_exam_type = 'JAMB', show_results = 1, exam_duration_min = 120, max_attempts = 1 WHERE id = 1`).run();
        console.log('✅ Settings seeded.');

        // Insert Exams
        const stmtExam = db.prepare(`
            INSERT OR IGNORE INTO exams (exam_type, year, title, is_active) 
            VALUES (?, ?, ?, ?)
        `);
        stmtExam.run('JAMB', 2024, 'JAMB 2024 UTME', 1);
        stmtExam.run('WAEC', 2024, 'WAEC SSCE 2024', 1);

        const jambExamId = db.prepare('SELECT id FROM exams WHERE exam_type = ? AND year = ?').get('JAMB', 2024).id;

        console.log('✅ Exams seeded.');

        // Insert Subjects
        const subjects = [
            { name: 'Mathematics', code: 'MTH' },
            { name: 'English Language', code: 'ENG' },
            { name: 'Physics', code: 'PHY' },
            { name: 'Chemistry', code: 'CHM' },
            { name: 'Biology', code: 'BIO' }
        ];

        const stmtSubject = db.prepare(`INSERT OR IGNORE INTO subjects (name, code) VALUES (?, ?)`);
        for (const sub of subjects) {
            stmtSubject.run(sub.name, sub.code);
        }

        console.log('✅ Subjects seeded.');

        // Map exam to subjects
        const savedSubjects = db.prepare('SELECT id, name FROM subjects').all();
        const stmtExamSubj = db.prepare(`INSERT OR IGNORE INTO exam_subjects (exam_id, subject_id) VALUES (?, ?)`);

        savedSubjects.forEach(sub => {
            stmtExamSubj.run(jambExamId, sub.id);
        });

        console.log('✅ Exam Subjects mapped.');

        // Insert Questions
        const questions = [
            // English
            {
                subject: 'English Language',
                text: 'Choose the word that is nearest in meaning to "Obsolete".',
                a: 'Modern', b: 'Outdated', c: 'Usable', d: 'Common',
                correct: 'B', exp: 'Obsolete means no longer used or produced; out of date.'
            },
            {
                subject: 'English Language',
                text: 'Identify the figure of speech: "The pen is mightier than the sword."',
                a: 'Simile', b: 'Metaphor', c: 'Metonymy', d: 'Personification',
                correct: 'C', exp: 'Metonymy is the substitution of the name of an attribute or adjunct for that of the thing meant.'
            },
            // Mathematics
            {
                subject: 'Mathematics',
                text: 'What is the sum of the angles in a triangle?',
                a: '90 degrees', b: '180 degrees', c: '360 degrees', d: '270 degrees',
                correct: 'B', exp: 'The interior angles of a planar triangle always add up to 180 degrees.'
            },
            {
                subject: 'Mathematics',
                text: 'Solve for x: 2x - 4 = 10',
                a: '6', b: '7', c: '8', d: '14',
                correct: 'B', exp: '2x = 14 => x = 7'
            },
            // Physics
            {
                subject: 'Physics',
                text: 'Which of the following is a scalar quantity?',
                a: 'Velocity', b: 'Force', c: 'Speed', d: 'Acceleration',
                correct: 'C', exp: 'Speed only has magnitude, while the others have both magnitude and direction.'
            },
            {
                subject: 'Physics',
                text: 'What is the unit of resistance?',
                a: 'Ohm', b: 'Ampere', c: 'Volt', d: 'Watt',
                correct: 'A', exp: 'The SI unit for electrical resistance is the ohm (Ω).'
            },
            // Chemistry
            {
                subject: 'Chemistry',
                text: 'What is the chemical symbol for Gold?',
                a: 'Ag', b: 'Au', c: 'Gd', d: 'Go',
                correct: 'B', exp: 'Au comes from the Latin word aurum.'
            },
            {
                subject: 'Chemistry',
                text: "Which gas is most abundant in the Earth's atmosphere?",
                a: 'Oxygen', b: 'Carbon Dioxide', c: 'Hydrogen', d: 'Nitrogen',
                correct: 'D', exp: "Nitrogen makes up about 78% of the Earth's atmosphere."
            },
            // Biology
            {
                subject: 'Biology',
                text: 'Which organelle is considered the powerhouse of the cell?',
                a: 'Nucleus', b: 'Mitochondria', c: 'Ribosome', d: 'Chloroplast',
                correct: 'B', exp: "Mitochondria generate most of the cell's supply of adenosine triphosphate (ATP)."
            },
            {
                subject: 'Biology',
                text: 'What is the main process by which plants make their food?',
                a: 'Respiration', b: 'Transpiration', c: 'Photosynthesis', d: 'Osmosis',
                correct: 'C', exp: 'Photosynthesis is the process used by plants to convert light energy into chemical energy.'
            }
        ];

        // Delete existing questions for this exam to avoid pure duplication on re-run
        db.prepare('DELETE FROM questions WHERE exam_id = ?').run(jambExamId);

        const stmtQuestion = db.prepare(`
            INSERT INTO questions (exam_id, subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const q of questions) {
            const subId = savedSubjects.find(s => s.name === q.subject).id;
            stmtQuestion.run(jambExamId, subId, q.text, q.a, q.b, q.c, q.d, q.correct, q.exp);
        }

        console.log('✅ Questions seeded.');

        db.exec('COMMIT');
        console.log('🎉 Seed operation completed successfully.\\n');
        console.log('✅ Admin login remains: admin / admin123');
        console.log('💡 Test Access Codes for Students: STD12345, STD67890, DEMO');

    } catch (err) {
        db.exec('ROLLBACK');
        console.error('❌ Seeding failed:', err.message);
        process.exit(1);
    }
}

seedData();
