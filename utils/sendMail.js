const nodemailer = require("nodemailer");

const createTransporter = async () => {
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false, // true for port 465, false for 587
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });

  // Verify SMTP connection
  await transporter.verify();
  console.log("✅ Gmail SMTP Connected");

  return transporter;
};

const sendEmailOTP = async (email, otp) => {
  try {
    const transporter = await createTransporter();

    const mailOptions = {
      from: `"JobPortal" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Recruiter Email Verification OTP",
      html: `
        <div style="font-family: Arial, sans-serif; padding:20px;">
          <h2>Email Verification</h2>
          <p>Your OTP is:</p>
          <h1 style="letter-spacing:5px;">${otp}</h1>
          <p>This OTP will expire in 5 minutes.</p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);

    console.log("Email Sent:", info.response);

    return info;
  } catch (error) {
    console.error("Email Send Error:", error);
    throw error;
  }
};

const sendEmail = async ({ to, subject, html }) => {
  try {
    const transporter = await createTransporter();

    const info = await transporter.sendMail({
      from: `"JobPortal" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });

    console.log("Email Sent:", info.response);

    return info;
  } catch (error) {
    console.error("Email Send Error:", error);
    throw error;
  }
};

module.exports = {
  sendEmailOTP,
  sendEmail,
};
