const User = require("../models/User");
const Profile = require("../models/Profile");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { sendEmail } = require("../utils/sendMail");
const geocodeLocation = require("../utils/geocodeLocation");

const signToken = (user) => {
  const secret = process.env.JWT_SECRET || "jobportal_secret_key";

  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
    },
    secret,
    { expiresIn: "7d" }
  );
};

const sanitizeUser = (user) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  mobile: user.mobile,
  role: user.role,
  city: user.city,
  experience: user.experience,
  profilePic: user.profilePic,
  provider: user.provider,
});

const validateEmail = (email = "") => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
};

const validatePassword = (password = "") => {
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter";
  }
  if (!/\d/.test(password)) {
    return "Password must include at least one number";
  }
  return "";
};

const validateMobile = (mobile = "") => {
  return /^\d{10}$/.test(String(mobile).trim());
};

exports.register = async (req, res) => {
  try {
    const { fullName, email, password, mobile, role, city, experience } =
      req.body;

    if (!fullName || !email || !password || !mobile || !role || !city) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be filled",
      });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    if (!validateMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Mobile number must be exactly 10 digits",
      });
    }

    if (!["JobSeeker", "Employer"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role",
      });
    }

    if (role === "Employer" && !String(experience || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Experience is required for Employer",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(String(password).trim(), 10);

    let geo = {
      latitude: null,
      longitude: null,
    };

    try {
      const geoResult = await geocodeLocation(String(city).trim());
      geo = {
        latitude:
          geoResult && geoResult.latitude !== undefined
            ? geoResult.latitude
            : null,
        longitude:
          geoResult && geoResult.longitude !== undefined
            ? geoResult.longitude
            : null,
      };
    } catch (geoError) {
      console.error("GEOCODE ERROR:", geoError.message);
    }

    const userData = {
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      mobile: String(mobile).trim(),
      role,
      city: String(city).trim(),
      locationName: String(city).trim(),
      latitude: geo.latitude,
      longitude: geo.longitude,
      locationCoordinates: {
        latitude: geo.latitude,
        longitude: geo.longitude,
      },
      experience: role === "Employer" ? String(experience).trim() : "",
      provider: "local",
    };

    // only set geo location if both values exist
    if (geo.latitude !== null && geo.longitude !== null) {
      userData.location = {
        type: "Point",
        coordinates: [geo.longitude, geo.latitude],
      };
    }

    const user = await User.create(userData);

    try {
      const existingProfile = await Profile.findOne({ user: user._id });

      if (!existingProfile) {
        const profileData = {
          user: user._id,
          name: user.fullName,
          email: user.email,
          mobile: user.mobile,
          location: String(city).trim(),
          latitude: geo.latitude,
          longitude: geo.longitude,
          locationCoordinates: {
            latitude: geo.latitude,
            longitude: geo.longitude,
          },
        };

        await Profile.create(profileData);
      }
    } catch (profileError) {
      console.error("PROFILE CREATE ERROR:", profileError);
    }

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      !email ||
      !String(email).trim() ||
      !password ||
      !String(password).trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select(
      "+password"
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    if (user.provider !== "local" || !user.password) {
      return res.status(401).json({
        success: false,
        socialLogin: true,
        message:
          "This account uses social login. Please continue with Google or LinkedIn.",
      });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const email = req.body?.email?.trim()?.toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await User.findOne({ email }).select(
      "+resetPasswordToken +resetPasswordExpire +password"
    );

    if (!user) {
      return res.status(200).json({
        success: true,
        message: "If this email is registered, a reset link has been sent.",
      });
    }

    if (user.provider !== "local" || !user.password) {
      return res.status(200).json({
        success: true,
        socialLogin: true,
        message:
          "This account uses social login. Please continue with Google or LinkedIn.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = Date.now() + 15 * 60 * 1000;

    await user.save({ validateBeforeSave: false });

    const frontendURL = process.env.FRONTEND_URL || "http://localhost:5173";
    const resetUrl = `${frontendURL}/reset-password/${resetToken}`;

    const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #111;">
        <h2>Password Reset Request</h2>
        <p>Hello ${user.fullName || "User"},</p>
        <p>You requested to reset your password for your JobPortal account.</p>
        <p>Click the button below to reset your password:</p>
        <p style="margin: 24px 0;">
          <a
            href="${resetUrl}"
            style="
              background: #06b6d4;
              color: white;
              padding: 12px 20px;
              text-decoration: none;
              border-radius: 8px;
              display: inline-block;
              font-weight: bold;
            "
          >
            Reset Password
          </a>
        </p>
        <p>Or copy and paste this link in your browser:</p>
        <p>${resetUrl}</p>
        <p>This link will expire in 15 minutes.</p>
        <p>If you did not request this, you can ignore this email.</p>
      </div>
    `;

    await sendEmail({
      to: user.email,
      subject: "Reset Your Password - JobPortal",
      html,
    });

    return res.status(200).json({
      success: true,
      message: "If this email is registered, a reset link has been sent.",
    });
  } catch (error) {
    console.error("FORGOT PASSWORD ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || !String(password).trim()) {
      return res.status(400).json({
        success: false,
        message: "Password is required",
      });
    }

    const passwordError = validatePassword(String(password).trim());
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    }).select("+password +resetPasswordToken +resetPasswordExpire");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset token",
      });
    }

    const hashedPassword = await bcrypt.hash(String(password).trim(), 10);

    user.password = hashedPassword;
    user.provider = "local";
    user.resetPasswordToken = "";
    user.resetPasswordExpire = null;

    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      success: true,
      message: "Password reset successful",
    });
  } catch (error) {
    console.error("RESET PASSWORD ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.oauthSuccess = async (req, res) => {
  try {
    const frontendURL = process.env.FRONTEND_URL || "http://localhost:5173";

    if (!req.user) {
      return res.redirect(`${frontendURL}/login?error=oauth_failed`);
    }

    let profile = await Profile.findOne({ user: req.user._id });

    if (!profile) {
      let geo = {
        latitude: null,
        longitude: null,
      };

      try {
        const geoResult = await geocodeLocation(req.user.city || "");
        geo = {
          latitude:
            geoResult && geoResult.latitude !== undefined
              ? geoResult.latitude
              : null,
          longitude:
            geoResult && geoResult.longitude !== undefined
              ? geoResult.longitude
              : null,
        };
      } catch (geoError) {
        console.error("OAUTH GEOCODE ERROR:", geoError.message);
      }

      try {
        profile = await Profile.create({
          user: req.user._id,
          name: req.user.fullName || "",
          email: req.user.email || "",
          mobile: req.user.mobile || "",
          location: req.user.city || "",
          latitude: geo.latitude,
          longitude: geo.longitude,
          locationCoordinates: {
            latitude: geo.latitude,
            longitude: geo.longitude,
          },
        });
      } catch (profileError) {
        console.error("OAUTH PROFILE CREATE ERROR:", profileError.message);
      }
    }

    const token = signToken(req.user);
    const user = sanitizeUser(req.user);
    const encodedUser = encodeURIComponent(JSON.stringify(user));

    return res.redirect(
      `${frontendURL}/oauth-success?token=${token}&user=${encodedUser}`
    );
  } catch (error) {
    console.error("OAUTH SUCCESS ERROR:", error);
    const frontendURL = process.env.FRONTEND_URL || "http://localhost:5173";
    return res.redirect(`${frontendURL}/login?error=server_error`);
  }
};

exports.oauthFailure = (req, res) => {
  const frontendURL = process.env.FRONTEND_URL || "http://localhost:5173";
  return res.redirect(`${frontendURL}/login?error=oauth_failed`);
};