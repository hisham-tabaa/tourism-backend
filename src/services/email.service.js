const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

const resolveDriver = () =>
  process.env.EMAIL_DRIVER || (process.env.NODE_ENV === 'production' ? 'smtp' : 'log');

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    const port = parseInt(process.env.SMTP_PORT, 10) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const TEMPLATES = {
  verify_email: {
    ar: {
      subject: 'رمز تفعيل حسابك',
      title: 'تفعيل الحساب',
      intro: (name) => `مرحباً ${name}، استخدم الرمز التالي لتفعيل حسابك:`,
      footer: 'الرمز صالح لمدة 10 دقائق. إن لم تطلب هذا الرمز فتجاهل هذه الرسالة.',
    },
    en: {
      subject: 'Your account verification code',
      title: 'Verify your account',
      intro: (name) => `Hi ${name}, use the code below to verify your account:`,
      footer: 'The code is valid for 10 minutes. If you did not request it, ignore this email.',
    },
  },
  reset_password: {
    ar: {
      subject: 'رمز إعادة تعيين كلمة المرور',
      title: 'إعادة تعيين كلمة المرور',
      intro: (name) => `مرحباً ${name}، استخدم الرمز التالي لإعادة تعيين كلمة المرور:`,
      footer: 'الرمز صالح لمدة 10 دقائق. إن لم تطلب إعادة التعيين فتجاهل هذه الرسالة.',
    },
    en: {
      subject: 'Your password reset code',
      title: 'Reset your password',
      intro: (name) => `Hi ${name}, use the code below to reset your password:`,
      footer: 'The code is valid for 10 minutes. If you did not request a reset, ignore this email.',
    },
  },
};

const buildMessage = ({ to, name, code, purpose, lang }) => {
  const language = lang === 'en' ? 'en' : 'ar';
  const t = TEMPLATES[purpose][language];
  const safeName = escapeHtml(name);
  const dir = language === 'en' ? 'ltr' : 'rtl';
  return {
    from: process.env.MAIL_FROM || `"Tourism Office" <${process.env.SMTP_USER}>`,
    to,
    subject: t.subject,
    text: `${t.intro(String(name ?? ''))}\n\n${code}\n\n${t.footer}`,
    html: `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px">
  <h2 style="color:#0a2540;margin-top:0">${t.title}</h2>
  <p>${t.intro(safeName)}</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#3397b8;text-align:center;margin:24px 0">${code}</p>
  <p style="color:#64748b;font-size:13px">${t.footer}</p>
</div>`,
  };
};

class EmailService {
  // Resolves when the message is handed to SMTP (or logged). Rejects on transport failure.
  async sendOtp(params) {
    const message = buildMessage(params);
    if (resolveDriver() === 'log') {
      logger.info(`[email:log] to=${message.to} subject="${message.subject}" code=${params.code}`);
      return { logged: true };
    }
    const info = await getTransporter().sendMail(message);
    logger.info(`[email:smtp] sent to=${message.to} id=${info.messageId}`);
    return info;
  }
}

module.exports = new EmailService();
module.exports.buildMessage = buildMessage;
