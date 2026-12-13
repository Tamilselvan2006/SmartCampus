const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { notifyPrimaryAdmin } = require('../utils/notifications');
const router = express.Router();

function clean(value) { return String(value || '').trim(); }
function validPassword(password) { return typeof password === 'string' && password.length >= 8; }

// Student registration: Name, Department, Register Number, Email and Password only.
router.post('/register', async (req, res) => {
  const fullName = clean(req.body.fullName);
  const email = clean(req.body.email).toLowerCase();
  const password = req.body.password;
  const registerNumber = clean(req.body.registerNumber);
  const department = clean(req.body.department);
  if (!fullName || !email || !password || !registerNumber || !department)
    return res.status(400).json({ message: 'Name, department, register number, email and password are required.' });
  if (!validPassword(password)) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const passwordHash = await bcrypt.hash(password, 12);
    const [user] = await connection.execute(
      'INSERT INTO users (full_name,email,password_hash,role,approval_status) VALUES (?,?,?,\'student\',\'approved\')',
      [fullName, email, passwordHash]
    );
    await connection.execute(
      'INSERT INTO students (user_id,register_number,department,year_level) VALUES (?,?,?,NULL)',
      [user.insertId, registerNumber, department]
    );
    await connection.commit();
    res.status(201).json({ message: 'Student registration successful. You can log in now.' });
  } catch (error) {
    await connection.rollback();
    const duplicate = error.code === 'ER_DUP_ENTRY';
    res.status(duplicate ? 409 : 500).json({ message: duplicate ? 'Email or register number already exists.' : 'Registration failed.' });
  } finally { connection.release(); }
});

// Faculty registration always starts pending. Only an admin can approve it.
router.post('/register-faculty', async (req, res) => {
  const fullName = clean(req.body.fullName), email = clean(req.body.email).toLowerCase();
  const password = req.body.password, staffId = clean(req.body.staffId), department = clean(req.body.department);
  if (!fullName || !email || !password || !staffId || !department)
    return res.status(400).json({ message: 'Name, department, role, staff ID, email and password are required.' });
  if (!validPassword(password)) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
  const staffRole = req.body.staffRole === 'hod' ? 'hod' : 'faculty';
  try {
    const hash = await bcrypt.hash(password, 12);
    await db.execute(
      'INSERT INTO users (full_name,email,password_hash,role,staff_id,department,staff_role,approval_status) VALUES (?,?,?,\'faculty\',?,?,?,\'pending\')',
      [fullName,email,hash,staffId,department,staffRole]
    );
    res.status(201).json({ message: 'Faculty request submitted. Login will be available after admin approval.' });
  } catch (error) {
    const duplicate = error.code === 'ER_DUP_ENTRY';
    res.status(duplicate ? 409 : 500).json({ message: duplicate ? 'Email or Staff ID already exists.' : 'Faculty registration failed.' });
  }
});

// Additional admin accounts require approval by an already-approved admin.
router.post('/request-admin', async (req, res) => {
  const fullName = clean(req.body.fullName), email = clean(req.body.email).toLowerCase(), password = req.body.password;
  if (!fullName || !email || !password) return res.status(400).json({ message: 'Name, email and password are required.' });
  if (!validPassword(password)) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const hash = await bcrypt.hash(password, 12);
    const [created] = await connection.execute(
      'INSERT INTO users (full_name,email,password_hash,role,approval_status) VALUES (?,?,?,\'admin\',\'pending\')',
      [fullName,email,hash]
    );
    await connection.execute('INSERT INTO admin_requests (user_id,status) VALUES (?,\'pending\')', [created.insertId]);
    await connection.commit();
    const notification = await notifyPrimaryAdmin({ name: fullName, email });
    res.status(201).json({
      message: notification.sent
        ? 'Admin access request submitted. The primary admin has been notified by email.'
        : 'Admin access request submitted. Email notification is not configured yet; the primary admin can review it in the dashboard.'
    });
  } catch (error) {
    await connection.rollback();
    const duplicate = error.code === 'ER_DUP_ENTRY';
    res.status(duplicate ? 409 : 500).json({ message: duplicate ? 'Email already exists or an admin request was already submitted.' : 'Admin request failed.' });
  } finally { connection.release(); }
});

router.post('/login', async (req, res) => {
  try {
    const role = clean(req.body.role).toLowerCase();
    const identifier = clean(req.body.identifier || req.body.email);
    const password = req.body.password;
    if (!['admin','faculty','student'].includes(role)) return res.status(400).json({ message: 'Please select a valid login role.' });
    if (!identifier || !password) return res.status(400).json({ message: 'Login ID and password are required.' });

    let rows;
    if (role === 'student') {
      [rows] = await db.execute(
        `SELECT u.id,u.full_name,u.email,u.password_hash,u.role,u.approval_status,s.register_number
         FROM users u JOIN students s ON s.user_id=u.id WHERE s.register_number=? AND u.role='student'`, [identifier]
      );
    } else if (role === 'faculty') {
      [rows] = await db.execute(
        `SELECT id,full_name,email,password_hash,role,approval_status,staff_id,department,staff_role
         FROM users WHERE staff_id=? AND role='faculty'`, [identifier]
      );
    } else {
      [rows] = await db.execute(
        `SELECT id,full_name,email,password_hash,role,approval_status
         FROM users WHERE email=? AND role='admin'`, [identifier.toLowerCase()]
      );
    }
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash)))
      return res.status(401).json({ message: 'Incorrect login details.' });
    const user = rows[0];
    if (user.approval_status === 'pending') return res.status(403).json({ message: 'Your account is waiting for admin approval.' });
    if (user.approval_status === 'rejected') return res.status(403).json({ message: 'Your registration was rejected. Please contact the administrator.' });

    const token = jwt.sign(
      { id:user.id, name:user.full_name, email:user.email, role:user.role },
      process.env.JWT_SECRET, { expiresIn:'8h' }
    );
    res.json({ token, user: {
      id:user.id, name:user.full_name, email:user.email, role:user.role,
      registerNumber:user.register_number || null, staffId:user.staff_id || null,
      department:user.department || null, staffRole:user.staff_role || null
    }});
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(500).json({ message: 'Login failed.' });
  }
});
module.exports = router;
