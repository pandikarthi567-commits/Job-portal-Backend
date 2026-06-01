const User = require("../models/User");
const fs = require("fs");
const path = require("path");

/* =======================================
   HELPERS
======================================= */
/*const deleteFileIfExists = (relativeFilePath = "") => {
  if (!relativeFilePath) return;

  const absolutePath = path.join(__dirname, "..", relativeFilePath);

  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }
};

const buildLocationCoordinates = (latitude, longitude) => ({
  latitude:
    latitude !== undefined && latitude !== null && !Number.isNaN(latitude)
      ? latitude
      : null,
  longitude:
    longitude !== undefined && longitude !== null && !Number.isNaN(longitude)
      ? longitude
      : null,
}); */

/* =======================================
   GET LOGGED IN USER PROFILE
   GET /api/users/me
======================================= */
exports.getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json(user);
  } catch (error) {
    console.error("getMyProfile error:", error);
    return res.status(500).json({
      message: "Failed to fetch profile",
      error: error.message,
    });
  }
};

/* =======================================
   UPDATE PROFILE
   PUT /api/users/update
======================================= */
exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const {
      fullName,
      mobile,
      city,
      location,
      experience,
      skills,
      education,
      profilePic,
      latitude,
      longitude,
    } = req.body;

    if (fullName !== undefined) user.fullName = String(fullName).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (city !== undefined) user.city = String(city).trim();
    if (location !== undefined) user.location = String(location).trim();
    if (experience !== undefined) user.experience = String(experience).trim();
    if (skills !== undefined) user.skills = String(skills).trim();
    if (education !== undefined) user.education = String(education).trim();
    if (profilePic !== undefined) user.profilePic = String(profilePic).trim();

    if (latitude !== undefined && latitude !== null && latitude !== "") {
      const parsedLatitude = Number(latitude);
      if (Number.isNaN(parsedLatitude)) {
        return res.status(400).json({ message: "Invalid latitude value" });
      }
      user.latitude = parsedLatitude;
    }

    if (longitude !== undefined && longitude !== null && longitude !== "") {
      const parsedLongitude = Number(longitude);
      if (Number.isNaN(parsedLongitude)) {
        return res.status(400).json({ message: "Invalid longitude value" });
      }
      user.longitude = parsedLongitude;
    }

    user.locationCoordinates = buildLocationCoordinates(
      user.latitude,
      user.longitude
    );

    const updatedUser = await user.save();

    return res.status(200).json({
      message: "Profile updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("updateProfile error:", error);
    return res.status(500).json({
      message: "Failed to update profile",
      error: error.message,
    });
  }
};

/* =======================================
   UPLOAD RESUME
   POST /api/users/upload-resume
======================================= */
exports.uploadResume = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No resume uploaded" });
    }

    if (user.resume) {
      deleteFileIfExists(user.resume);
    }

    user.resume = `uploads/resumes/${req.file.filename}`;
    await user.save();

    return res.status(200).json({
      message: "Resume uploaded successfully",
      resume: user.resume,
    });
  } catch (error) {
    console.error("uploadResume error:", error);
    return res.status(500).json({
      message: "Failed to upload resume",
      error: error.message,
    });
  }
};

/* =======================================
   DELETE RESUME
   DELETE /api/users/delete-resume
======================================= */
exports.deleteResume = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.resume) {
      deleteFileIfExists(user.resume);
      user.resume = "";
      await user.save();
    }

    return res.status(200).json({
      message: "Resume deleted successfully",
    });
  } catch (error) {
    console.error("deleteResume error:", error);
    return res.status(500).json({
      message: "Failed to delete resume",
      error: error.message,
    });
  }
};

/* =======================================
   UPLOAD PROFILE PICTURE
   POST /api/users/upload-profile-pic
======================================= */
exports.uploadProfilePic = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No profile picture uploaded" });
    }

    if (user.profilePic) {
      deleteFileIfExists(user.profilePic);
    }

    user.profilePic = `uploads/profilePics/${req.file.filename}`;
    await user.save();

    return res.status(200).json({
      message: "Profile picture uploaded successfully",
      profilePic: user.profilePic,
    });
  } catch (error) {
    console.error("uploadProfilePic error:", error);
    return res.status(500).json({
      message: "Failed to upload profile picture",
      error: error.message,
    });
  }
};