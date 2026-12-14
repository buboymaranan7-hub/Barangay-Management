// Email helper. Uses Resend (recommended) when RESEND_API_KEY is set,
// otherwise falls back to SMTP (e.g. Gmail app password) if SMTP_* is set.
// If neither is configured, emails are skipped and a warning is logged.
let transporter = null;

function useResend() {
  return Boolean(process.env.RESEND_API_KEY);
}

function useSmtp() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function isConfigured() {
  return useResend() || useSmtp();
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

async function sendWithResend({ to, subject, text, html }) {
  // Resend only allows onboarding@resend.dev until you verify your own domain.
  const from = process.env.MAIL_FROM || "Kalinga <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ from, to: [to], subject, text, html })
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend error ${res.status}: ${detail}`);
  }
  return true;
}

async function sendMail({ to, subject, text, html }) {
  if (useResend()) return sendWithResend({ to, subject, text, html });
  if (useSmtp()) {
    await getTransporter().sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html
    });
    return true;
  }
  console.warn("Email not sent: set RESEND_API_KEY (or SMTP_HOST, SMTP_USER and SMTP_PASS).");
  return false;
}

async function sendWelcomeEmail(to, fullName) {
  const appUrl = process.env.APP_URL || "";
  const name = fullName || "Kabarangay";
  return sendMail({
    to,
    subject: "Welcome to Kalinga! 🎉",
    text:
      `Hi ${name},\n\nThank you for creating an account with us!\n\n` +
      `We're excited to have you here. Your account has been successfully created.\n\n` +
      (appUrl ? `Log in anytime: ${appUrl}\n\n` : "") +
      `Enjoy exploring our website!\n\nBest regards,\nThe Kalinga Team\n\n` +
      `If you did not create this account, please contact your barangay administrator.`,
    html:
      `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;line-height:1.6;color:#222">` +
      `<h2>Welcome to Kalinga! 🎉</h2>` +
      `<p>Hi ${escapeHtml(name)},</p>` +
      `<p>Thank you for creating an account with us!</p>` +
      `<p>We're excited to have you here. Your account has been successfully created.</p>` +
      (appUrl ? `<p><a href="${escapeHtml(appUrl)}">Open Kalinga</a></p>` : "") +
      `<p>Enjoy exploring our website!</p>` +
      `<p>Best regards,<br>The Kalinga Team</p>` +
      `<p style="color:#666;font-size:13px">If you did not create this account, please contact your barangay administrator.</p></div>`
  });
}

module.exports = { sendMail, sendWelcomeEmail, isConfigured };