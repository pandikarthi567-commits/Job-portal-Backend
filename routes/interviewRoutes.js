const express = require("express");
const router = express.Router();

const {
  createInterview,
  getRecruiterInterviews,
  getJobInterviews,
  getInterviewById,
  updateInterview,
  deleteInterview,
} = require("../controllers/interviewController");

const protectRecruiter = require("../middleware/recruiterAuthMiddleware");

router.post("/", protectRecruiter, createInterview);
router.get("/recruiter", protectRecruiter, getRecruiterInterviews);
router.get("/job/:jobId", protectRecruiter, getJobInterviews);
router.get("/:id", protectRecruiter, getInterviewById);
router.put("/:id", protectRecruiter, updateInterview);
router.delete("/:id", protectRecruiter, deleteInterview);

module.exports = router;