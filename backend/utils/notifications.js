async function notifyPrimaryAdmin(request) {
  const to = process.env.PRIMARY_ADMIN_EMAIL;
  if (!to || !process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('Admin email notification skipped: configure PRIMARY_ADMIN_EMAIL and SMTP settings in backend/.env');
    return { sent: false };
  }
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || 'false') === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject: 'SmartCampus: New admin access request',
      text: `A new admin access request was submitted.\nName: ${request.name}\nEmail: ${request.email}\nPlease log in to SmartCampus to approve or reject it.`
    });
    return { sent: true };
  } catch (error) {
    console.error('Admin notification email failed:', error.message);
    return { sent: false };
  }
}
module.exports = { notifyPrimaryAdmin };
