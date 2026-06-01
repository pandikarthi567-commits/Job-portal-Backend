const express = require("express");
const router = express.Router();

const {
  createResume,
  getAllResumes,
  getResumeById,
  updateResume,
  changeResumeTemplate,
  deleteResume,
  duplicateResume,
  generateResumePdf,
} = require("../controllers/resumeController");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, createResume);
router.get("/", authMiddleware, getAllResumes);
router.get("/:id/pdf", authMiddleware, generateResumePdf);
router.get("/:id", authMiddleware, getResumeById);

// normal content update only
router.put("/:id", authMiddleware, updateResume);

// separate template change route
router.patch("/:id/template", authMiddleware, changeResumeTemplate);

router.delete("/:id", authMiddleware, deleteResume);
router.post("/:id/duplicate", authMiddleware, duplicateResume);

module.exports = router;