const express = require('express');
const router = express.Router();
const StudentController = require('../controllers/student.controller');
const { verifyAdmin } = require('../middlewares/auth.middleware');

// Public route: student login
router.post('/login', StudentController.login);

// All admin routes below are JWT protected
router.use(verifyAdmin);

router.get('/', StudentController.getAll);
router.post('/', StudentController.create);
router.post('/bulk', StudentController.bulkCreate);
router.get('/:id', StudentController.getById);
router.put('/:id', StudentController.update);
router.delete('/:id', StudentController.delete);
router.post('/:id/reset-attempts', StudentController.resetAttempts);

module.exports = router;
