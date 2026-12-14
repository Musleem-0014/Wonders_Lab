const StudentService = require('../services/student.service');
const LogService = require('../services/log.service');

class StudentController {

    static login(req, res) {
        try {
            const { access_code } = req.body;
            const data = StudentService.login(access_code);
            res.json({ success: true, data });
        } catch (err) {
            const status = (err.message.includes('Invalid') || err.message.includes('Maximum') || err.message.includes('disabled')) ? 401 : 500;
            res.status(status).json({ success: false, error: err.message });
        }
    }

    static getAll(req, res) {
        try {
            res.json({ success: true, data: StudentService.getAllStudents() });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getById(req, res) {
        try {
            res.json({ success: true, data: StudentService.getStudentById(req.params.id) });
        } catch (err) {
            res.status(404).json({ success: false, error: err.message });
        }
    }

    static create(req, res) {
        try {
            const student = StudentService.createStudent(req.body);
            LogService.logAction(req.admin.username, 'CREATED_STUDENT', `Student: ${student.full_name}`, student.id);
            res.status(201).json({ success: true, data: student });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    }

    static bulkCreate(req, res) {
        try {
            const { names } = req.body;
            const students = StudentService.bulkCreateStudents(names);
            LogService.logAction(req.admin.username, 'BULK_CREATED_STUDENTS', `Created ${students.length} students`);
            res.status(201).json({ success: true, data: students, count: students.length });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    }

    static update(req, res) {
        try {
            const student = StudentService.updateStudent(req.params.id, req.body);
            LogService.logAction(req.admin.username, 'UPDATED_STUDENT', `Student: ${student.full_name}`, student.id);
            res.json({ success: true, data: student });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static delete(req, res) {
        try {
            const student = StudentService.getStudentById(req.params.id);
            StudentService.deleteStudent(req.params.id);
            LogService.logAction(req.admin.username, 'DELETED_STUDENT', `Student: ${student.full_name}`, req.params.id);
            res.json({ success: true, message: 'Student deleted' });
        } catch (err) {
            res.status(404).json({ success: false, error: err.message });
        }
    }

    static resetAttempts(req, res) {
        try {
            const result = StudentService.resetAttempts(req.params.id);
            LogService.logAction(req.admin.username, 'RESET_ATTEMPTS', `Student: ${result.student}`, req.params.id);
            res.json({ success: true, data: result, message: `Attempts reset for ${result.student}` });
        } catch (err) {
            res.status(404).json({ success: false, error: err.message });
        }
    }
}

module.exports = StudentController;
