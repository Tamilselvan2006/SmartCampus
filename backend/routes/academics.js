const express = require('express');
const db = require('../config/db');
const { authenticate, allowRoles } = require('../middleware/auth');
const router = express.Router();

async function facultyOwnsCourse(courseId, user) {
  if (user.role === 'admin') return true;
  const [rows] = await db.execute('SELECT id FROM courses WHERE id=? AND faculty_id=?', [courseId, user.id]);
  return rows.length > 0;
}

router.get('/courses', authenticate, async (req, res) => {
  try {
    let sql = 'SELECT id,course_name,course_code,faculty_id FROM courses';
    let params = [];
    if (req.user.role === 'faculty') {
      sql += ' WHERE faculty_id=?'; params = [req.user.id];
    } else if (req.user.role === 'student') {
      sql += ' JOIN enrollments e ON e.course_id=courses.id WHERE e.student_id=(SELECT id FROM students WHERE user_id=?)';
      params = [req.user.id];
    }
    const [rows] = await db.execute(sql, params);
    res.json(rows);
  } catch { res.status(500).json({ message: 'Could not load courses.' }); }
});

router.post('/attendance', authenticate, allowRoles('admin','faculty'), async (req, res) => {
  try {
    const { studentId, courseId, date, status } = req.body;
    if (!studentId || !courseId || !date || !['present','absent','late'].includes(status)) {
      return res.status(400).json({ message: 'Valid student, course, date and status are required.' });
    }
    if (!(await facultyOwnsCourse(courseId, req.user))) return res.status(403).json({ message: 'Course access denied.' });
    const [enrolled] = await db.execute('SELECT id FROM enrollments WHERE student_id=? AND course_id=?', [studentId, courseId]);
    if (!enrolled.length) return res.status(400).json({ message: 'Student is not enrolled in this course.' });
    await db.execute(
      `INSERT INTO attendance (student_id,course_id,attendance_date,status,marked_by)
       VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status),marked_by=VALUES(marked_by)`,
      [studentId, courseId, date, status, req.user.id]
    );
    res.json({ message: 'Attendance saved.' });
  } catch { res.status(500).json({ message: 'Could not save attendance.' }); }
});

router.post('/marks', authenticate, allowRoles('admin','faculty'), async (req, res) => {
  try {
    const { studentId, courseId, assessmentName, score, maxScore } = req.body;
    if (!studentId || !courseId || !assessmentName || score === undefined || maxScore === undefined ||
        Number(score) < 0 || Number(maxScore) <= 0 || Number(score) > Number(maxScore)) {
      return res.status(400).json({ message: 'Enter valid marks and assessment details.' });
    }
    if (!(await facultyOwnsCourse(courseId, req.user))) return res.status(403).json({ message: 'Course access denied.' });
    const [enrolled] = await db.execute('SELECT id FROM enrollments WHERE student_id=? AND course_id=?', [studentId, courseId]);
    if (!enrolled.length) return res.status(400).json({ message: 'Student is not enrolled in this course.' });
    await db.execute(
      'INSERT INTO marks (student_id,course_id,assessment_name,score,max_score,entered_by) VALUES (?,?,?,?,?,?)',
      [studentId, courseId, assessmentName.trim(), Number(score), Number(maxScore), req.user.id]
    );
    res.status(201).json({ message: 'Marks saved.' });
  } catch { res.status(500).json({ message: 'Could not save marks.' }); }
});

router.post('/assignments', authenticate, allowRoles('admin','faculty'), async (req, res) => {
  try {
    const { courseId, title, description, dueDate } = req.body;
    if (!courseId || !title) return res.status(400).json({ message: 'Course and title are required.' });
    if (!(await facultyOwnsCourse(courseId, req.user))) return res.status(403).json({ message: 'Course access denied.' });
    await db.execute(
      'INSERT INTO assignments (course_id,title,description,due_date,created_by) VALUES (?,?,?,?,?)',
      [courseId, title.trim(), description || '', dueDate || null, req.user.id]
    );
    res.status(201).json({ message: 'Assignment published.' });
  } catch { res.status(500).json({ message: 'Could not publish assignment.' }); }
});

router.get('/my-attendance', authenticate, allowRoles('student'), async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT c.course_name, COUNT(*) AS total_classes,
       SUM(a.status='present') AS present_count,
       ROUND(100*SUM(a.status='present')/COUNT(*),1) AS percentage
       FROM attendance a JOIN courses c ON c.id=a.course_id
       JOIN students s ON s.id=a.student_id WHERE s.user_id=?
       GROUP BY c.id,c.course_name ORDER BY c.course_name`, [req.user.id]
    );
    res.json(rows);
  } catch { res.status(500).json({ message: 'Could not load attendance.' }); }
});

router.get('/my-marks', authenticate, allowRoles('student'), async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT c.course_name,m.assessment_name,m.score,m.max_score,m.created_at
       FROM marks m JOIN courses c ON c.id=m.course_id
       JOIN students s ON s.id=m.student_id WHERE s.user_id=? ORDER BY m.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch { res.status(500).json({ message: 'Could not load marks.' }); }
});

router.get('/my-assignments', authenticate, allowRoles('student'), async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT a.id,a.title,a.description,a.due_date,c.course_name,
       sub.id AS submission_id,sub.submitted_at
       FROM assignments a JOIN courses c ON c.id=a.course_id
       JOIN enrollments e ON e.course_id=c.id
       JOIN students s ON s.id=e.student_id
       LEFT JOIN submissions sub ON sub.assignment_id=a.id AND sub.student_id=s.id
       WHERE s.user_id=? ORDER BY a.due_date`, [req.user.id]
    );
    res.json(rows);
  } catch { res.status(500).json({ message: 'Could not load assignments.' }); }
});

router.post('/assignments/:id/submit', authenticate, allowRoles('student'), async (req, res) => {
  try {
    const { submissionText } = req.body;
    if (!submissionText || !submissionText.trim()) return res.status(400).json({ message: 'Submission cannot be empty.' });
    const [student] = await db.execute('SELECT id FROM students WHERE user_id=?', [req.user.id]);
    if (!student.length) return res.status(404).json({ message: 'Student profile not found.' });
    const [assignment] = await db.execute(
      `SELECT a.id FROM assignments a JOIN enrollments e ON e.course_id=a.course_id
       WHERE a.id=? AND e.student_id=?`, [req.params.id, student[0].id]
    );
    if (!assignment.length) return res.status(403).json({ message: 'Assignment not available to you.' });
    await db.execute(
      `INSERT INTO submissions (assignment_id,student_id,submission_text) VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE submission_text=VALUES(submission_text),submitted_at=CURRENT_TIMESTAMP`,
      [req.params.id, student[0].id, submissionText.trim()]
    );
    res.json({ message: 'Assignment submitted.' });
  } catch { res.status(500).json({ message: 'Could not submit assignment.' }); }
});

module.exports = router;
