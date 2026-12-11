"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setEmailTransporterForTests = setEmailTransporterForTests;
exports.sendRegistrationConfirmationEmail = sendRegistrationConfirmationEmail;
exports.sendAmbassadorApprovalEmail = sendAmbassadorApprovalEmail;
exports.sendApplicationRejectionEmail = sendApplicationRejectionEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("../config/env");
let customTransporter = null;
function setEmailTransporterForTests(transporter) {
    customTransporter = transporter;
}
function getTransporter() {
    if (customTransporter) {
        return customTransporter;
    }
    if (env_1.env.SMTP_HOST && env_1.env.SMTP_USER && env_1.env.SMTP_PASS) {
        return nodemailer_1.default.createTransport({
            host: env_1.env.SMTP_HOST,
            port: env_1.env.SMTP_PORT,
            secure: env_1.env.SMTP_SECURE,
            auth: {
                user: env_1.env.SMTP_USER,
                pass: env_1.env.SMTP_PASS,
            },
        });
    }
    // Fallback non-network JSON transport for local dev/test when SMTP is not configured
    return nodemailer_1.default.createTransport({
        jsonTransport: true,
    });
}
async function deliverEmail(payload) {
    try {
        const transporter = getTransporter();
        const info = await transporter.sendMail({
            from: env_1.env.EMAIL_FROM,
            to: payload.to,
            subject: payload.subject,
            text: payload.text,
            html: payload.html,
        });
        return {
            sent: true,
            messageId: info.messageId,
        };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown email delivery error';
        return {
            sent: false,
            error: message,
        };
    }
}
async function sendRegistrationConfirmationEmail(params) {
    const { to, fullName, applicationId, eventName, collegeName } = params;
    const subject = `[${eventName}] Application Received — ${applicationId}`;
    const text = [
        `Hello ${fullName},`,
        '',
        `Thank you for applying to the ${eventName} Campus Ambassador Program.`,
        '',
        `Application ID: ${applicationId}`,
        `Institution: ${collegeName}`,
        `Current Status: Pending Review`,
        '',
        'Important Notice:',
        'Submitting this registration does not guarantee selection as a Campus Ambassador. Our organizing committee reviews each application carefully and will notify you by email once a decision is made.',
        '',
        `Regards,`,
        `${eventName} Campus Team`,
    ].join('\n');
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f1f3d; background: #f4f7fb; padding: 32px;">
      <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #dbe5f3; border-radius: 12px; padding: 28px;">
        <p style="font-size: 12px; color: #64748b; margin: 0 0 8px;">${eventName}</p>
        <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 16px;">Application received</h1>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">Hello ${fullName},</p>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 20px;">
          We have received your Campus Ambassador registration for <strong>${collegeName}</strong>.
        </p>
        <div style="background: #e8eef7; border-radius: 8px; padding: 16px; margin: 0 0 20px;">
          <p style="font-size: 12px; color: #3b4f72; margin: 0 0 4px;">Application ID</p>
          <p style="font-family: monospace; font-size: 16px; font-weight: 600; margin: 0 0 12px;">${applicationId}</p>
          <p style="font-size: 12px; color: #3b4f72; margin: 0 0 4px;">Status</p>
          <p style="font-size: 14px; font-weight: 500; margin: 0;">Pending Review</p>
        </div>
        <p style="font-size: 13px; line-height: 1.5; color: #3b4f72; margin: 0;">
          Please note that completing registration does not guarantee selection. Our review team evaluates applications in batches and will email you once your status is updated.
        </p>
      </div>
    </div>
  `;
    return deliverEmail({ to, subject, text, html });
}
async function sendAmbassadorApprovalEmail(params) {
    const { to, fullName, eventName, ambassadorId, referralCode, referralLink } = params;
    const subject = `[${eventName}] Welcome Campus Ambassador — ${ambassadorId}`;
    const text = [
        `Hello ${fullName},`,
        '',
        `Your application for the ${eventName} Campus Ambassador Program has been approved.`,
        '',
        `Ambassador ID: ${ambassadorId}`,
        `Referral Code: ${referralCode}`,
        `Shareable Referral Link: ${referralLink}`,
        '',
        'Share your referral link with eligible students on your campus. Verified registrations submitted through your link are automatically attributed to your Ambassador ID.',
        '',
        `Regards,`,
        `${eventName} Campus Team`,
    ].join('\n');
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f1f3d; background: #f4f7fb; padding: 32px;">
      <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #dbe5f3; border-radius: 12px; padding: 28px;">
        <p style="font-size: 12px; color: #64748b; margin: 0 0 8px;">${eventName}</p>
        <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 16px;">Campus Ambassador approved</h1>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">Hello ${fullName},</p>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 20px;">
          Congratulations. Your application has been approved and your Campus Ambassador credentials are now active.
        </p>
        <div style="background: #e8eef7; border-radius: 8px; padding: 16px; margin: 0 0 20px;">
          <p style="font-size: 12px; color: #3b4f72; margin: 0 0 4px;">Ambassador ID</p>
          <p style="font-family: monospace; font-size: 16px; font-weight: 600; margin: 0 0 12px;">${ambassadorId}</p>
          <p style="font-size: 12px; color: #3b4f72; margin: 0 0 4px;">Referral Code</p>
          <p style="font-family: monospace; font-size: 16px; font-weight: 600; margin: 0 0 12px;">${referralCode}</p>
          <p style="font-size: 12px; color: #3b4f72; margin: 0 0 4px;">Shareable Referral Link</p>
          <p style="font-size: 13px; word-break: break-all; margin: 0;">
            <a href="${referralLink}" style="color: #1d4ed8;">${referralLink}</a>
          </p>
        </div>
        <p style="font-size: 13px; line-height: 1.5; color: #3b4f72; margin: 0;">
          Share your referral link with students at your institution. Duplicate or self-referrals are automatically filtered out.
        </p>
      </div>
    </div>
  `;
    return deliverEmail({ to, subject, text, html });
}
async function sendApplicationRejectionEmail(params) {
    const { to, fullName, eventName, applicationId } = params;
    const subject = `[${eventName}] Application Update — ${applicationId}`;
    const text = [
        `Hello ${fullName},`,
        '',
        `Thank you for applying to the ${eventName} Campus Ambassador Program (Application ID: ${applicationId}).`,
        '',
        'After reviewing all applications for the current cohort, we are unable to move forward with your application at this time.',
        '',
        'We appreciate your interest and encourage you to participate in the main event.',
        '',
        `Regards,`,
        `${eventName} Campus Team`,
    ].join('\n');
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f1f3d; background: #f4f7fb; padding: 32px;">
      <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #dbe5f3; border-radius: 12px; padding: 28px;">
        <p style="font-size: 12px; color: #64748b; margin: 0 0 8px;">${eventName}</p>
        <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 16px;">Application status update</h1>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">Hello ${fullName},</p>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">
          Thank you for submitting application <span style="font-family: monospace;">${applicationId}</span> for the Campus Ambassador Program.
        </p>
        <p style="font-size: 15px; line-height: 1.5; color: #3b4f72; margin: 0;">
          After reviewing this cycle's cohort, we are unable to offer you an ambassador seat at this time. We still welcome your participation at ${eventName}.
        </p>
      </div>
    </div>
  `;
    return deliverEmail({ to, subject, text, html });
}
