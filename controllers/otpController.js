const nodemailer = require("nodemailer");
const EmailOtp = require("../models/EmailOtp");

const generateOtp = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

exports.sendEmailOtp = async (req, res) => {
    try {
        let { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Email is required",
            });
        }

        email = email.toLowerCase().trim();

        // ✅ Check env variables are available
        const emailUser = process.env.EMAIL_USER;
        const emailPass = process.env.EMAIL_PASS;

        if (!emailUser || !emailPass) {
            console.error("❌ EMAIL_USER or EMAIL_PASS not set in environment variables");
            return res.status(500).json({
                success: false,
                message: "Email service not configured. Please contact support.",
            });
        }

        // ✅ Create transporter inside function so env vars are always fresh
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: emailUser,
                pass: emailPass,
            },
        });

        const otp = generateOtp();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

        // Delete old OTP entries for same email
        await EmailOtp.deleteMany({ email });

        // Save new OTP in database
        const otpEntry = new EmailOtp({
            email,
            otp,
            expiresAt,
            verified: false,
        });

        await otpEntry.save();
        console.log(`✅ OTP saved in DB for: ${email}`);

        // Send OTP email
        await transporter.sendMail({
            from: `"Job Portal" <${emailUser}>`,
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

        console.log(`✅ OTP email sent to: ${email}`);

        return res.status(200).json({
            success: true,
            message: "OTP sent successfully",
        });
    } catch (error) {
        console.error("❌ sendEmailOtp error:", error.message);
        console.error("Error code:", error.code);
        console.error("Error response:", error.response);

        // Specific Gmail error messages
        let message = "Failed to send OTP";
        if (error.code === "EAUTH") {
            message = "Email authentication failed. Check EMAIL_USER and EMAIL_PASS on Render.";
        } else if (error.code === "ECONNECTION" || error.code === "ETIMEDOUT") {
            message = "Could not connect to email server. Check network or Gmail settings.";
        }

        return res.status(500).json({
            success: false,
            message,
            error: error.message,
        });
    }
};

exports.verifyEmailOtp = async (req, res) => {
    try {
        let { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                message: "Email and OTP are required",
            });
        }

        email = email.toLowerCase().trim();
        otp = otp.toString().trim();

        const otpDoc = await EmailOtp.findOne({ email, otp });

        if (!otpDoc) {
            return res.status(400).json({
                success: false,
                message: "Invalid OTP",
            });
        }

        if (otpDoc.expiresAt < new Date()) {
            await EmailOtp.findByIdAndDelete(otpDoc._id);
            return res.status(400).json({
                success: false,
                message: "OTP expired. Please request a new one.",
            });
        }

        otpDoc.verified = true;
        await otpDoc.save();

        return res.status(200).json({
            success: true,
            message: "Email verified successfully",
        });
    } catch (error) {
        console.error("❌ verifyEmailOtp error:", error.message);
        return res.status(500).json({
            success: false,
            message: "OTP verification failed",
            error: error.message,
        });
    }
};