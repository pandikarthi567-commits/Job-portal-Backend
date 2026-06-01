const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const authMiddleware = require("../middleware/authMiddleware");
const userController = require("../controllers/userController");

/* ================= MULTER CONFIG ================= */

const ensureUploadDir = (dirPath) => {
  fs.mkdirSync(dirPath, { recursive: true });
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    let uploadPath;

    if (file.fieldname === "profilePic") {
      uploadPath = path.join(__dirname, "..", "uploads", "profilePics");
    } else if (file.fieldname === "resume") {
      uploadPath = path.join(__dirname, "..", "uploads", "resumes");
    } else {
      uploadPath = path.join(__dirname, "..", "uploads", "others");
    }

    ensureUploadDir(uploadPath);
    cb(null, uploadPath);
  },

  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${req.user.id}-${Date.now()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === "profilePic") {
    const allowedImageTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
    ];

    if (!allowedImageTypes.includes(file.mimetype)) {
      return cb(
        new Error("Only JPG, JPEG, PNG, and WEBP files are allowed for profile picture")
      );
    }
  }

  if (file.fieldname === "resume") {
    const allowedResumeTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedResumeTypes.includes(file.mimetype)) {
      return cb(new Error("Only PDF, DOC, and DOCX files are allowed for resume"));
    }
  }

  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});

/* ================= ROUTES ================= */

router.get("/me", authMiddleware, userController.getMyProfile);

router.put("/update", authMiddleware, userController.updateProfile);

router.post(
  "/upload-resume",
  authMiddleware,
  upload.single("resume"),
  userController.uploadResume
);

router.delete("/delete-resume", authMiddleware, userController.deleteResume);

router.post(
  "/upload-profile-pic",
  authMiddleware,
  upload.single("profilePic"),
  userController.uploadProfilePic
);

/* ================= MULTER ERROR HANDLER ================= */
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message: error.message,
    });
  }

  if (error) {
    return res.status(400).json({
      message: error.message || "File upload error",
    });
  }

  next();
});

module.exports = router;