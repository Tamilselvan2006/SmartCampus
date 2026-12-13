const express = require('express');
const db = require('../config/db');
const { authenticate, allowRoles } = require('../middleware/auth');
const router = express.Router();

router.get('/me', authenticate, allowRoles('student'), async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT u.id,u.full_name,u.email,s.register_number,s.department,s.year_level
       FROM users u JOIN students s ON s.user_id=u.id WHERE u.id=?`,
      [req.user.id]
    );
    res.json(rows[0] || null);
  } catch { res.status(500).json({ message: 'Could not load profile.' }); }
});

router.get('/', authenticate, allowRoles('admin','faculty'), async (req, res) => {
  try {
    let sql = `SELECT s.id AS student_id,u.full_name,u.email,s.register_number,s.department,s.year_level
               FROM students s JOIN users u ON u.id=s.user_id`;
    const params = [];
    if (req.user.role === 'faculty') {
      sql += ` JOIN enrollments e ON e.student_id=s.id JOIN courses c ON c.id=e.course_id
               WHERE c.faculty_id=?`;
      params.push(req.user.id);
    }
    sql += ' ORDER BY u.full_name';
    const [rows] = await db.execute(sql, params);
    res.json(rows);
  } catch { res.status(500).json({ message: 'Could not load students.' }); }
});

module.exports = router;
