const nodemailer = require("nodemailer");

const createTransporter = () => {
  return nodemailer.createTransport({
    service: "gmail"/*(SMTP)*/,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

const sendEmailOTP = async (email, otp) => {
  const transporter = createTransporter();

  const mailOptions = {
    from: `"JobPortal" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Recruiter Email Verification OTP",
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #111;">
        <h2>Email Verification</h2>
        <p>Your OTP is:</p>
        <h1 style="letter-spacing: 4px;">${otp}</h1>
        <p>This OTP expires in 5 minutes.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};

const sendEmail = async ({ to, subject, html }) => {
  const transporter = createTransporter();

  await transporter.sendMail({
    from: `"JobPortal" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  });
};

module.exports = {
  sendEmailOTP,
  sendEmail,
};