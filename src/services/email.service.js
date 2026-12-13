import nodemailer from 'nodemailer';

let transporter;

function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
    });
  }
  return transporter;
}

export async function sendPasswordResetEmail(email, token) {
  const mailer = getTransporter();
  if (!mailer) {
    if (process.env.NODE_ENV !== 'production') return { previewUrl: `${process.env.APP_URL || 'http://localhost:3000'}/reset-password?token=${token}` };
    throw Object.assign(new Error('Email service is not configured'), { status: 503 });
  }
  const link = `${process.env.FRONTEND_URL || process.env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  await mailer.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'Відновлення пароля TaskFlow',
    text: `Для зміни пароля відкрийте посилання: ${link}. Посилання дійсне 30 хвилин.`,
    html: `<p>Для зміни пароля перейдіть за <a href="${link}">посиланням</a>.</p><p>Посилання дійсне 30 хвилин.</p>`
  });
  return {};
}
