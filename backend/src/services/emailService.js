import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const brevoHost = process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com';
const brevoPort = parseInt(process.env.BREVO_SMTP_PORT || '587', 10);
const brevoUser = process.env.BREVO_SMTP_USER;
const brevoPass = process.env.BREVO_SMTP_PASS;
const senderEmail = process.env.BREVO_SENDER_EMAIL || 'no-reply@foundit.app';

let transporter = null;

if (brevoUser && brevoPass) {
  transporter = nodemailer.createTransport({
    host: brevoHost,
    port: brevoPort,
    secure: false, // TLS via STARTTLS on port 587
    auth: {
      user: brevoUser,
      pass: brevoPass,
    },
  });
  console.log('[Email] Brevo SMTP transporter configured');
} else {
  console.warn('[Email] Brevo credentials missing in env. Emails will be logged to console in dev mode.');
}

/**
 * Send claim approved notification email via Brevo SMTP
 */
export const sendClaimApprovedEmail = async ({ toEmail, claimantName, itemTitle, itemType, message }) => {
  const subject = `Great News! Your Claim for "${itemTitle}" Has Been Approved! 🎉`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #4f46e5; margin-top: 0;">FoundIt - Claim Approved</h2>
      <p>Hi <strong>${claimantName}</strong>,</p>
      <p>Your claim for the <strong>${itemType}</strong> item <strong>"${itemTitle}"</strong> has been approved by the reporter!</p>
      <div style="background-color: #f1f5f9; padding: 15px; border-radius: 6px; margin: 20px 0;">
        <p style="margin: 0; font-size: 14px; color: #475569;"><strong>Claim Note / Handover Details:</strong></p>
        <p style="margin: 8px 0 0 0; font-size: 15px; color: #1e293b;">${message || 'The item has now been marked as Resolved. Please coordinate with the reporter to finalize handover.'}</p>
      </div>
      <p>Thank you for using FoundIt to reconnect lost belongings with their owners.</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
      <p style="font-size: 12px; color: #94a3b8;">This is an automated notification from FoundIt powered by Brevo SMTP.</p>
    </div>
  `;

  if (!transporter) {
    console.log(`\n================= BREVO EMAIL PREVIEW =================`);
    console.log(`To: ${toEmail}`);
    console.log(`Subject: ${subject}`);
    console.log(`Item: ${itemTitle} (${itemType})`);
    console.log(`Recipient Name: ${claimantName}`);
    console.log(`=======================================================\n`);
    return { success: true, mocked: true };
  }

  try {
    const info = await transporter.sendMail({
      from: `"FoundIt Platform" <${senderEmail}>`,
      to: toEmail,
      subject,
      html,
    });
    console.log(`[Email] Claim approval email sent to ${toEmail}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Email] Error sending Brevo email to ${toEmail}:`, err.message);
    return { success: false, error: err.message };
  }
};
