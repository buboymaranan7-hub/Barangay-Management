// Minimal email helper. Configure SMTP_* variables (see .env.example).
// If SMTP is not configured, emails are skipped and a warning is logged.
let transporter = null;

function isConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (transporter) return transporter;
  const nodemailer = require("nodemailer");
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE).toLowerCase() === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  return transporter;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function sendMail({ to, subject, text, html }) {
  if (!isConfigured()) {
    console.warn("Email not sent: SMTP_HOST, SMTP_USER and SMTP_PASS are not set.");
    return false;
  }
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html
  });
  return true;
}

async function sendWelcomeEmail(to, fullName) {
  const appUrl = process.env.APP_URL || "";
  const name = fullName || "Kabarangay";
  return sendMail({
    to,
    subject: "Welcome to Kalinga – thank you for joining!",
    text:
      `Hello ${name},\n\nWelcome to Kalinga! Thank you for joining our barangay community platform. ` +
      `Your account is ready and your profile has been saved.\n\n` +
      (appUrl ? `Log in anytime: ${appUrl}\n\n` : "") +
      `If you did not create this account, please contact your barangay administrator.\n\n– The Kalinga Team`,
    html:
      `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;line-height:1.6">` +
      `<h2>Welcome to Kalinga, ${escapeHtml(name)}!</h2>` +
      `<p>Thank you for joining our barangay community platform. Your account is ready and your profile has been saved.</p>` +
      (appUrl ? `<p><a href="${escapeHtml(appUrl)}">Open Kalinga</a></p>` : "") +
      `<p style="color:#666;font-size:13px">If you did not create this account, please contact your barangay administrator.</p>` +
      `<p>– The Kalinga Team</p></div>`
  });
}

module.exports = { sendMail, sendWelcomeEmail, isConfigured };
