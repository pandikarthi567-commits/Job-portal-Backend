const express = require("express");
const router = express.Router();

const recruiterController = require("../controllers/recruiterController");
const recruiterAuth = require("../middleware/recruiterAuth");
const uploadLogo = require("../middleware/uploadLogo");

router.post("/register", recruiterController.registerRecruiter);
router.post("/login", recruiterController.loginRecruiter);

router.get("/profile", recruiterAuth, recruiterController.getProfile);

router.put(
  "/profile",
  recruiterAuth,
  uploadLogo.single("logo"),
  recruiterController.updateProfile
);

/* ================= PLAN ROUTES ================= */

router.get("/plans", recruiterController.getRecruiterPlans);

router.put(
  "/upgrade-plan",
  recruiterAuth,
  recruiterController.upgradeRecruiterPlan
);

/* ================= COMPANY ROUTES ================= */

router.get("/companies", recruiterController.getCompanies);
router.get("/companies/:id", recruiterController.getCompanyById);
router.get("/industries", recruiterController.getIndustries);
router.get("/industry-companies", recruiterController.getCompaniesByIndustry);

module.exports = router;