const EmailOtp = require("../models/EmailOtp");
const { sendEmailOTP } = require("../utils/sendMail");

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

        const otp = generateOtp();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

        // Delete old OTPs first, then save DB record and send email in parallel
        await EmailOtp.deleteMany({ email });

        await Promise.all([
            EmailOtp.create({ email, otp, expiresAt, verified: false }),
            sendEmailOTP(email, otp),
        ]);

        console.log(`✅ OTP saved & email sent to: ${email}`);

        return res.status(200).json({
            success: true,
            message: "OTP sent successfully",
        });
    } catch (error) {
        console.error("❌ sendEmailOtp error:", error.message);

        let message = error.message || "Failed to send OTP";
        if (error.code === "ECONNECTION" || error.code === "ETIMEDOUT") {
            message = "Render free tier blocks SMTP port 465/587. Please add BREVO_API_KEY to Render Environment.";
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