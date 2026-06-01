const express = require("express");
const router = express.Router();

const Admin = require("../models/Admin");
const adminController = require("../controllers/adminController");
const adminAuth = require("../middleware/adminAuth");

// ================= ADMIN LOGIN =================
router.post("/login", adminController.adminLogin);

// ================= DASHBOARD =================
router.get("/stats", adminAuth, adminController.getStats);
router.get("/dashboard", adminAuth, adminController.getDashboard);

// ================= USERS =================
router.get("/users", adminAuth, adminController.getUsers);
router.delete("/users/:id", adminAuth, adminController.deleteUser);

// ================= RECRUITERS =================
router.get("/recruiters", adminAuth, adminController.getRecruiters);
router.delete("/recruiters/:id", adminAuth, adminController.deleteRecruiter);

// ================= JOBS =================
router.get("/jobs", adminAuth, adminController.getJobs);
router.put("/jobs/approve/:id", adminAuth, adminController.approveJob);
router.put("/jobs/reject/:id", adminAuth, adminController.rejectJob);
router.delete("/jobs/:id", adminAuth, adminController.deleteJob);

// ================= SUBSCRIPTIONS =================
router.get(
  "/recruiter-subscriptions",
  adminAuth,
  adminController.getRecruiterSubscriptions
);

// ================= PAYMENTS =================
router.get(
  "/recruiter-payments",
  adminAuth,
  adminController.getRecruiterPayments
);

// ================= ADMIN REGISTER =================
router.post("/register", async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    const existing = await Admin.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const admin = await Admin.create({ fullName, email, password });

    return res.status(201).json({
      message: "Admin created successfully",
      admin: {
        id: admin._id,
        fullName: admin.fullName,
        email: admin.email,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;