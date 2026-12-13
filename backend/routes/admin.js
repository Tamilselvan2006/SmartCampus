const express = require('express');
const db = require('../config/db');
const { authenticate, allowRoles } = require('../middleware/auth');
const router = express.Router();

router.use(authenticate, allowRoles('admin'));

router.get('/pending-approvals', async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT id,full_name,email,role,staff_id,department,staff_role,created_at
       FROM users WHERE approval_status='pending' AND role IN ('faculty','admin') ORDER BY created_at ASC`
    );
    res.json(rows);
  } catch { res.status(500).json({ message: 'Could not load pending approvals.' }); }
});

router.patch('/approvals/:id', async (req, res) => {
  const status = req.body.status;
  if (!['approved','rejected'].includes(status)) return res.status(400).json({ message: 'Choose approve or reject.' });
  try {
    const [result] = await db.execute(
      `UPDATE users SET approval_status=? WHERE id=? AND approval_status='pending' AND role IN ('faculty','admin')`,
      [status, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Pending request not found.' });
    if (status === 'approved') {
      await db.execute('UPDATE admin_requests SET status=\'approved\',reviewed_by=?,reviewed_at=NOW() WHERE user_id=?', [req.user.id, req.params.id]);
    } else {
      await db.execute('UPDATE admin_requests SET status=\'rejected\',reviewed_by=?,reviewed_at=NOW() WHERE user_id=?', [req.user.id, req.params.id]);
    }
    res.json({ message: `Account ${status}.` });
  } catch { res.status(500).json({ message: 'Could not update approval.' }); }
});

router.get('/overview', async (req, res) => {
  try {
    const [[students]] = await db.query('SELECT COUNT(*) AS total FROM students');
    const [[faculty]] = await db.query("SELECT COUNT(*) AS total FROM users WHERE role='faculty'");
    const [[courses]] = await db.query('SELECT COUNT(*) AS total FROM courses');
    res.json({ students: students.total, faculty: faculty.total, courses: courses.total });
  } catch { res.status(500).json({ message: 'Could not load overview.' }); }
});

router.post('/courses', async (req, res) => {
  try {
    const { courseName, courseCode, facultyId } = req.body;
    if (!courseName || !courseCode) return res.status(400).json({ message: 'Course name and code are required.' });
    if (facultyId) {
      const [f] = await db.execute("SELECT id FROM users WHERE id=? AND role='faculty'", [facultyId]);
      if (!f.length) return res.status(400).json({ message: 'Faculty account not found.' });
    }
    await db.execute('INSERT INTO courses (course_name,course_code,faculty_id) VALUES (?,?,?)',
      [courseName.trim(), courseCode.trim().toUpperCase(), facultyId || null]);
    res.status(201).json({ message: 'Course created.' });
  } catch (e) {
    res.status(e.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ message: e.code === 'ER_DUP_ENTRY' ? 'Course code already exists.' : 'Could not create course.' });
  }
});

router.post('/enrollments', async (req, res) => {
  try {
    const { studentId, courseId } = req.body;
    await db.execute('INSERT INTO enrollments (student_id,course_id) VALUES (?,?)', [studentId, courseId]);
    res.status(201).json({ message: 'Student enrolled.' });
  } catch (e) {
    res.status(e.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ message: 'Could not enroll student. Check IDs and duplicates.' });
  }
});

router.patch('/users/:id/role', async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin','faculty','student'].includes(role)) return res.status(400).json({ message: 'Invalid role.' });
    if (Number(req.params.id) === req.user.id && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role.' });
    }
    await db.execute('UPDATE users SET role=? WHERE id=?', [role, req.params.id]);
    res.json({ message: 'User role updated.' });
  } catch { res.status(500).json({ message: 'Could not update role.' }); }
});

module.exports = router;
