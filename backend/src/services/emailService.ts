import nodemailer, { type Transporter } from 'nodemailer';
import { logger } from '../config/logger.js';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return null;

  if (!cachedTransporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }
  return cachedTransporter;
}

function getFromAddress(): string {
  return process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim() || 'no-reply@pathline.in';
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const to = params.to.trim();
  if (!to) return { sent: false, reason: 'MISSING_RECIPIENT' };

  const transporter = getTransporter();
  if (!transporter) {
    logger.info({ to, subject: params.subject }, 'SMTP not configured; skipped outgoing email');
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  try {
    await transporter.sendMail({
      from: `Pathline Diagnostics <${getFromAddress()}>`,
      to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    logger.info({ to, subject: params.subject }, 'Email sent via Nodemailer');
    return { sent: true };
  } catch (err) {
    logger.error({ err, to, subject: params.subject }, 'Failed to send email via Nodemailer');
    return { sent: false, reason: 'SEND_FAILED' };
  }
}

export async function sendPhleboSubmissionEmail(params: {
  to: string;
  fullName: string;
  applicationReference: string;
  city: string;
  state: string;
}) {
  const subject = `Application Received — ${params.applicationReference} | Pathline Diagnostics`;
  const text = [
    `Hello ${params.fullName},`,
    '',
    `Thank you for applying as a Collection Partner / Phlebotomist with Pathline Diagnostics.`,
    `Your application reference number is: ${params.applicationReference}`,
    `Location: ${params.city}, ${params.state}`,
    '',
    `Our regional admin team is reviewing your application. You will receive an email and SMS once your account is activated.`,
    '',
    `Regards,`,
    `Pathline Diagnostics Team`,
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e4e7ec;border-radius:12px;overflow:hidden;">
      <div style="background:#FDEC00;padding:18px 24px;">
        <h2 style="margin:0;color:#101828;font-size:18px;">Pathline Diagnostics</h2>
        <p style="margin:4px 0 0;color:#344054;font-size:12px;">Collection Partner Onboarding</p>
      </div>
      <div style="padding:24px;color:#344054;font-size:14px;line-height:1.6;">
        <p>Hello <strong>${params.fullName}</strong>,</p>
        <p>Thank you for applying to join Pathline Diagnostics as a Collection Partner / Phlebotomist.</p>
        <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:12px 16px;margin:16px 0;">
          <div style="font-size:11px;color:#92400E;font-weight:bold;text-transform:uppercase;">Application Reference</div>
          <div style="font-size:18px;font-weight:bold;color:#101828;font-family:monospace;">${params.applicationReference}</div>
          <div style="font-size:12px;color:#475467;margin-top:4px;">Location: ${params.city}, ${params.state}</div>
        </div>
        <p>Our regional admin team is reviewing your application. Once verified, you will receive an activation email &amp; SMS with your portal login details.</p>
        <p style="margin-top:20px;font-size:12px;color:#667085;">Regards,<br/><strong>Pathline Diagnostics Team</strong></p>
      </div>
    </div>
  `;

  return sendEmail({ to: params.to, subject, text, html });
}

export async function sendPhleboActivationEmail(params: {
  to: string;
  fullName: string;
  applicationReference: string;
  employeeCode?: string;
  portalUrl?: string;
}) {
  const loginUrl = params.portalUrl || 'https://pathline.in/login';
  const subject = `Account Activated — Welcome to Pathline Diagnostics!`;
  const text = [
    `Hello ${params.fullName},`,
    '',
    `Congratulations! Your Pathline Collection Partner / Phlebotomist application (${params.applicationReference}) has been approved and your account is now ACTIVE.`,
    params.employeeCode ? `Partner ID: ${params.employeeCode}` : '',
    `Login here using your registered email/mobile and password: ${loginUrl}`,
    '',
    `Regards,`,
    `Pathline Diagnostics Team`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e4e7ec;border-radius:12px;overflow:hidden;">
      <div style="background:#047857;padding:18px 24px;">
        <h2 style="margin:0;color:#ffffff;font-size:18px;">Welcome to Pathline Diagnostics!</h2>
        <p style="margin:4px 0 0;color:#D1FAE5;font-size:12px;">Your Technician Account Is Now Active</p>
      </div>
      <div style="padding:24px;color:#344054;font-size:14px;line-height:1.6;">
        <p>Hello <strong>${params.fullName}</strong>,</p>
        <p>Your Collection Partner application (<strong>${params.applicationReference}</strong>) has been <strong>approved</strong> and your account is now active.</p>
        ${
          params.employeeCode
            ? `<p style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:8px;padding:10px 14px;font-weight:bold;color:#065F46;">Partner Code: ${params.employeeCode}</p>`
            : ''
        }
        <p>You can now sign in to your Technician Portal using your registered email/mobile and password:</p>
        <p style="margin:20px 0;">
          <a href="${loginUrl}" style="display:inline-block;background:#101828;color:#FDEC00;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:8px;">Open Technician Portal →</a>
        </p>
        <p style="margin-top:20px;font-size:12px;color:#667085;">Regards,<br/><strong>Pathline Diagnostics Team</strong></p>
      </div>
    </div>
  `;

  return sendEmail({ to: params.to, subject, text, html });
}
