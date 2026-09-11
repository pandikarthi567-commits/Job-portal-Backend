const express = require("express");
const router = express.Router();

const applicationController = require("../controllers/applicationController");
const authMiddleware = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

// Apply to job (with optional uploaded resume file)
router.post(
  "/apply",
  authMiddleware,
  upload.single("resume"),
  applicationController.applyJob
);

// Preview/test resume match score against a job before applying
router.post(
  "/preview-match",
  authMiddleware,
  upload.single("resume"),
  applicationController.previewMatch
);

router.get(
  "/my-applied-jobs",
  authMiddleware,
  applicationController.getMyAppliedJobs
);

router.get(
  "/job/:jobId/applicants",
  authMiddleware,
  applicationController.getApplicantsByJob
);

router.get(
  "/job/:jobId/all-applicants",
  authMiddleware,
  applicationController.getAllApplicantsByJob
);

router.put(
  "/:applicationId/status",
  authMiddleware,
  applicationController.updateApplicationStatus
);

module.exports = router;
