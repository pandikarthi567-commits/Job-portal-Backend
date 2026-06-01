const nodemailer = require("nodemailer");
const EmailOtp = require("../models/EmailOtp");

const generateOtp = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

exports.sendEmailOtp = async(req, res) => {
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
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

        // delete old OTP for same email
        await EmailOtp.deleteMany({ email });

        // save new OTP in database
        const otpEntry = new EmailOtp({
            email,
            otp,
            expiresAt,
            verified: false,
        });

        const savedOtp = await otpEntry.save();

        console.log("OTP saved in DB:", savedOtp);

        // send OTP mail
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: "Your Email OTP",
            html: `
        <div style="font-family: Arial, sans-serif;">
          <h2>Email Verification OTP</h2>
          <p>Your OTP is:</p>
          <h1 style="letter-spacing: 4px;">${otp}</h1>
          <p>This OTP will expire in 5 minutes.</p>
        </div>
      `,
        });

        return res.status(200).json({
            success: true,
            message: "OTP sent successfully",
        });
    } catch (error) {
        console.error("sendEmailOtp error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to send OTP",
            error: error.message,
        });
    }
};

exports.verifyEmailOtp = async(req, res) => {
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
                message: "OTP expired",
            });
        }

        otpDoc.verified = true;
        await otpDoc.save();

        return res.status(200).json({
            success: true,
            message: "Email verified successfully",
        });
    } catch (error) {
        console.error("verifyEmailOtp error:", error);
        return res.status(500).json({
            success: false,
            message: "OTP verification failed",
            error: error.message,
        });
    }
};