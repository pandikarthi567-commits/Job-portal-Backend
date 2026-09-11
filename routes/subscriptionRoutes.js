const express = require("express");
const router = express.Router();

const recruiterAuth = require("../middleware/recruiterAuth");
const canPostJobByPlan = require("../middleware/canPostJobByPlan");
const canViewApplicantContact = require("../middleware/canViewApplicantContact");

const {
  createOrder,
  verifyPayment,
  handleCashfreeWebhook,
  getMySubscription,
  getSubscriptionHistory,
  cancelMySubscription,
  deleteSubscriptionById,
} = require("../controllers/subscriptionController");

const {
  createJob,
  getApplicants,
  getApplicantContact,
} = require("../controllers/recruiterJobController");

/* ===============================
   SUBSCRIPTION ROUTES
=============================== */

router.post("/create-order", recruiterAuth, createOrder);
router.post("/verify-payment", recruiterAuth, verifyPayment);
router.post("/webhook", handleCashfreeWebhook);
router.get("/me", recruiterAuth, getMySubscription);
router.get("/history", recruiterAuth, getSubscriptionHistory);
router.patch("/cancel", recruiterAuth, cancelMySubscription);
router.delete("/:subscriptionId", recruiterAuth, deleteSubscriptionById);

/* ===============================
   JOB POSTING ROUTES
=============================== */

router.post("/post-job", recruiterAuth, canPostJobByPlan, createJob);
router.get("/applicants/:jobId", recruiterAuth, getApplicants);
router.get(
  "/applicants/:jobId/contact/:applicantId",
  recruiterAuth,
  canViewApplicantContact,
  getApplicantContact
);

module.exports = router;