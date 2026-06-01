
const express = require("express");
const {
  getDashboardData,
} = require("../controllers/dashboardcontroller");

const router = express.Router();

// GET - dashboard data
router.get("/", getDashboardData);

module.exports = router;
