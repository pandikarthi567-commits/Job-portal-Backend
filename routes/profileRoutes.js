const express = require("express");
const router = express.Router();
const nodemailer = require("nodemailer");
const Profile = require("../models/Profile");
const upload = require("../middleware/upload");
const auth = require("../middleware/authMiddleware");
const geocodeLocation = require("../utils/geocodeLocation");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const getOrCreateProfile = async (userId) => {
  let profile = await Profile.findOne({ user: userId });
  if (!profile) {
    profile = await Profile.create({ user: userId });
  }
  return profile;
};

const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const normalizeArray = (value) => {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item !== undefined && item !== null);
};

const normalizeAchievements = (achievements) => {
  if (!Array.isArray(achievements)) return [];
  return achievements.map((item) =>
    typeof item === "string"
      ? { title: item, description: "", year: "" }
      : {
          title: item?.title || "",
          description: item?.description || "",
          year: item?.year || "",
        }
  );
};

const normalizePreferences = (preferences = {}) => ({
  types: Array.isArray(preferences?.types) ? preferences.types : [],
  availability: preferences?.availability || "",
  locations: Array.isArray(preferences?.locations)
    ? preferences.locations
    : [],
});

const buildSafeProfilePayload = async (payload = {}) => {
  const updateData = { ...payload };

  updateData.name = updateData.name || "";
  updateData.email = String(updateData.email || "").trim().toLowerCase();
  updateData.mobile = updateData.mobile || "";
  updateData.location = String(updateData.location || "").trim();
  updateData.dob = updateData.dob || "";
  updateData.gender = updateData.gender || "";
  updateData.degree = updateData.degree || "";
  updateData.college = updateData.college || "";
  updateData.profileSummary = updateData.profileSummary || "";

  updateData.skills = normalizeArray(updateData.skills);
  updateData.languages = normalizeArray(updateData.languages);
  updateData.education = normalizeArray(updateData.education);
  updateData.internships = normalizeArray(updateData.internships);
  updateData.projects = normalizeArray(updateData.projects);
  updateData.employments = normalizeArray(updateData.employments);
  updateData.competitiveExams = normalizeArray(updateData.competitiveExams);
  updateData.achievements = normalizeAchievements(updateData.achievements);
  updateData.preferences = normalizePreferences(updateData.preferences);

  if (!updateData.profileImage || typeof updateData.profileImage !== "object") {
    updateData.profileImage = { url: "", public_id: "" };
  } else {
    updateData.profileImage = {
      url: updateData.profileImage.url || "",
      public_id: updateData.profileImage.public_id || "",
    };
  }

  if (!updateData.resume || typeof updateData.resume !== "object") {
    updateData.resume = {
      name: "",
      url: "",
      public_id: "",
      uploadedAt: null,
    };
  } else {
    updateData.resume = {
      name: updateData.resume.name || "",
      url: updateData.resume.url || "",
      public_id: updateData.resume.public_id || "",
      uploadedAt: updateData.resume.uploadedAt || null,
    };
  }

  if (updateData.location) {
    const geo = await geocodeLocation(updateData.location);
    updateData.latitude = geo?.latitude ?? null;
    updateData.longitude = geo?.longitude ?? null;
    updateData.locationCoordinates = {
      latitude: geo?.latitude ?? null,
      longitude: geo?.longitude ?? null,
    };
  } else {
    updateData.latitude = null;
    updateData.longitude = null;
    updateData.locationCoordinates = {
      latitude: null,
      longitude: null,
    };
  }

  return updateData;
};

router.get("/me", auth, async (req, res) => {
  try {
    const profile = await getOrCreateProfile(req.user.id);

    return res.status(200).json({
      success: true,
      profile,
    });
  } catch (error) {
    console.error("GET /api/profile/me error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
    });
  }
});

router.post("/save", auth, async (req, res) => {
  try {
    const existing = await getOrCreateProfile(req.user.id);

    const mergedPayload = {
      ...existing.toObject(),
      ...req.body,
    };

    const updateData = await buildSafeProfilePayload(mergedPayload);

    const profile = await Profile.findOneAndUpdate(
      { user: req.user.id },
      { $set: updateData },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Profile saved successfully",
      profile,
    });
  } catch (error) {
    console.error("POST /api/profile/save error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

router.put("/basic", auth, async (req, res) => {
  try {
    const existing = await getOrCreateProfile(req.user.id);

    const merged = {
      ...existing.toObject(),
      ...req.body,
    };

    const updateData = await buildSafeProfilePayload(merged);

    const profile = await Profile.findOneAndUpdate(
      { user: req.user.id },
      { $set: updateData },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Basic profile updated successfully",
      profile,
    });
  } catch (error) {
    console.error("PUT /api/profile/basic error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

router.post("/send-email-otp", auth, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({ message: "Email is required" });
    }

    const profile = await getOrCreateProfile(req.user.id);
    const otp = generateOtp();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    profile.emailOtp = otp;
    profile.emailOtpExpires = otpExpiry;
    await profile.save();

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Your Email OTP Verification Code",
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>Email Verification</h2>
          <p>Your OTP for email verification is:</p>
          <h1 style="letter-spacing: 4px;">${otp}</h1>
          <p>This OTP is valid for 10 minutes.</p>
        </div>
      `,
    });

    return res.status(200).json({ message: "OTP sent successfully" });
  } catch (error) {
    console.error("POST /api/profile/send-email-otp error:", error);
    return res.status(500).json({ message: "Failed to send OTP" });
  }
});

router.post("/verify-email-otp", auth, async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const profile = await getOrCreateProfile(req.user.id);

    if (!profile.emailOtp || !profile.emailOtpExpires) {
      return res.status(400).json({
        message: "No OTP found. Please request OTP first",
      });
    }

    if (new Date() > new Date(profile.emailOtpExpires)) {
      return res.status(400).json({
        message: "OTP expired. Please request a new OTP",
      });
    }

    if (profile.emailOtp !== otp.toString().trim()) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    profile.email = String(email).trim().toLowerCase();
    profile.emailVerified = true;
    profile.emailOtp = "";
    profile.emailOtpExpires = null;

    await profile.save();

    return res.status(200).json({
      message: "Email verified successfully",
      email: profile.email,
      emailVerified: true,
    });
  } catch (error) {
    console.error("POST /api/profile/verify-email-otp error:", error);
    return res.status(500).json({ message: "OTP verification failed" });
  }
});

router.post(
  "/upload-profile-image",
  auth,
  upload.single("image"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const profile = await getOrCreateProfile(req.user.id);

      profile.profileImage = {
        url: `/uploads/${req.file.filename}`,
        public_id: "",
      };

      await profile.save();

      return res.status(200).json({
        success: true,
        message: "Profile image uploaded successfully",
        profileImage: profile.profileImage,
        profile,
      });
    } catch (error) {
      console.error("POST /api/profile/upload-profile-image error:", error);
      return res.status(500).json({ message: "Upload failed" });
    }
  }
);

router.post("/upload-resume", auth, upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const profile = await getOrCreateProfile(req.user.id);

    profile.resume = {
      name: req.file.originalname || "",
      url: `/uploads/${req.file.filename}`,
      public_id: "",
      uploadedAt: new Date(),
    };

    await profile.save();

    return res.status(200).json({
      success: true,
      message: "Resume uploaded successfully",
      resume: profile.resume,
    });
  } catch (error) {
    console.error("POST /api/profile/upload-resume error:", error);
    return res.status(500).json({ message: "Resume upload failed" });
  }
});

router.delete("/resume", auth, async (req, res) => {
  try {
    const profile = await getOrCreateProfile(req.user.id);

    profile.resume = {
      name: "",
      url: "",
      public_id: "",
      uploadedAt: null,
    };

    await profile.save();

    return res.status(200).json({
      success: true,
      message: "Resume removed successfully",
    });
  } catch (error) {
    console.error("DELETE /api/profile/resume error:", error);
    return res.status(500).json({ message: "Failed to delete resume" });
  }
});

module.exports = router;