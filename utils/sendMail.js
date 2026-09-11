const axios = require("axios");
const nodemailer = require("nodemailer");

/**
 * Universal email sender that works on Render (free tier blocks SMTP ports 25, 465, 587)
 * Priority:
 * 1. Brevo HTTP API (Port 443 - works on Render, free 300 emails/day to any recipient)
 * 2. Resend HTTP API (Port 443 - works on Render)
 * 3. Nodemailer SMTP (Works locally on localhost)
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const brevoApiKey = process.env.BREVO_API_KEY ? process.env.BREVO_API_KEY.trim() : null;
  const resendApiKey = process.env.RESEND_API_KEY ? process.env.RESEND_API_KEY.trim() : null;
  const senderEmail = process.env.EMAIL_USER || "karthikp152005@gmail.com";
  const senderName = "Job Portal";

  // 1. Try Brevo HTTP API (Best for Render free tier)
  if (brevoApiKey) {
    try {
      console.log(`📨 Sending email via Brevo HTTP API to: ${to}`);
      const response = await axios.post(
        "https://api.brevo.com/v3/smtp/email",
        {
          sender: { name: senderName, email: senderEmail },
          to: [{ email: to }],
          subject,
          htmlContent: html,
          ...(text ? { textContent: text } : {}),
        },
        {
          headers: {
            accept: "application/json",
            "api-key": brevoApiKey,
            "content-type": "application/json",
          },
          timeout: 10000,
        }
      );

      console.log("✅ Email sent via Brevo:", response.data);
      return { success: true, provider: "brevo", messageId: response.data?.messageId };
    } catch (brevoErr) {
      console.error("❌ Brevo API error:", brevoErr.response?.data || brevoErr.message);
      const detail = brevoErr.response?.data?.message || brevoErr.message;
      throw new Error(`Brevo Email Error: ${detail}`);
    }
  }

  // 2. Try Resend HTTP API
  if (resendApiKey) {
    try {
      const keyPrefix = resendApiKey.substring(0, 6);
      console.log(`📨 Sending email via Resend HTTP API to: ${to} (Key: ${keyPrefix}... len: ${resendApiKey.length})`);
      const response = await axios.post(
        "https://api.resend.com/emails",
        {
          from: `${senderName} <onboarding@resend.dev>`,
          to: [to],
          subject,
          html,
          ...(text ? { text } : {}),
        },
        {
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );

      console.log("✅ Email sent via Resend:", response.data);
      return { success: true, provider: "resend", id: response.data?.id };
    } catch (resendErr) {
      console.error("❌ Resend API error:", resendErr.response?.data || resendErr.message);
      const detail = resendErr.response?.data?.message || resendErr.message;
      throw new Error(`Resend Email Error: ${detail}`);
    }
  }

  // 3. Fallback to Nodemailer SMTP (works on localhost, but blocked by Render Free Tier)
  const emailUser = process.env.EMAIL_USER;
  const emailPass = process.env.EMAIL_PASS;

  if (!emailUser || !emailPass) {
    throw new Error("No email service configured. Please set BREVO_API_KEY or EMAIL_USER/EMAIL_PASS.");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: emailUser,
      pass: emailPass,
    },
    connectionTimeout: 8000, // Fail fast in 8s instead of waiting 60s if blocked
  });

  try {
    const info = await transporter.sendMail({
      from: `"${senderName}" <${emailUser}>`,
      to,
      subject,
      html,
      text,
    });

    console.log("✅ Email sent via Nodemailer:", info.response);
    return { success: true, provider: "nodemailer", info };
  } catch (smtpErr) {
    console.error("❌ Nodemailer SMTP error:", smtpErr.message, smtpErr.code);
    if (smtpErr.code === "ECONNECTION" || smtpErr.code === "ETIMEDOUT") {
      throw new Error("Render free tier blocks SMTP port 465/587. Please add BREVO_API_KEY to Render Environment.");
    }
    throw smtpErr;
  }
};

const sendEmailOTP = async (email, otp) => {
  return sendEmail({
    to: email,
    subject: "Your Email Verification OTP",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #333;">📧 Email Verification</h2>
        <p style="color: #555;">Use the OTP below to verify your email address:</p>
        <div style="background: #f4f4f4; border-radius: 6px; padding: 16px; text-align: center; margin: 16px 0;">
          <h1 style="letter-spacing: 8px; color: #222; margin: 0;">${otp}</h1>
        </div>
        <p style="color: #888; font-size: 13px;">⏱ This OTP will expire in <strong>5 minutes</strong>.</p>
        <p style="color: #888; font-size: 12px;">If you did not request this, please ignore this email.</p>
      </div>
    `,
  });
};

module.exports = {
  sendEmail,
  sendEmailOTP,
};

