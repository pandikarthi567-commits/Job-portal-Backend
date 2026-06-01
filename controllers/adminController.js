const Admin = require("../models/Admin");
const User = require("../models/User");
const Recruiter = require("../models/Recruiter");
const Job = require("../models/Job");
const Subscription = require("../models/Subscription");
const jwt = require("jsonwebtoken");

// ================= ADMIN LOGIN =================
const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const admin = await Admin.findOne({ email });
    if (!admin) {
      return res.status(400).json({ message: "Invalid email" });
    }

    const isMatch = await admin.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid password" });
    }

    const token = jwt.sign(
      {
        id: admin._id,
        role: "admin",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      token,
      admin: {
        id: admin._id,
        fullName: admin.fullName,
        email: admin.email,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= BASIC DASHBOARD STATS =================
const getStats = async (req, res) => {
  try {
    const users = await User.countDocuments();
    const recruiters = await Recruiter.countDocuments();
    const jobs = await Job.countDocuments();

    return res.status(200).json({ users, recruiters, jobs });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ================= FULL DASHBOARD =================
const getDashboard = async (req, res) => {
  try {
    const [users, recruiters, jobs, subscriptions] = await Promise.all([
      User.countDocuments(),
      Recruiter.countDocuments(),
      Job.countDocuments(),
      Subscription.find().populate(
        "recruiter",
        "fullName name email companyName"
      ),
    ]);

    const now = new Date();

    const totalSubscriptions = subscriptions.length;

    const activeSubscriptions = subscriptions.filter(
      (sub) =>
        String(sub.status).toLowerCase() === "active" &&
        (!sub.endDate || new Date(sub.endDate) > now)
    ).length;

    const expiredSubscriptions = subscriptions.filter(
      (sub) =>
        String(sub.status).toLowerCase() === "expired" ||
        (sub.endDate && new Date(sub.endDate) <= now)
    ).length;

    const pendingSubscriptions = subscriptions.filter(
      (sub) => String(sub.status).toLowerCase() === "pending"
    ).length;

    const failedSubscriptions = subscriptions.filter(
      (sub) => String(sub.status).toLowerCase() === "failed"
    ).length;

    const totalRevenue = subscriptions
      .filter((sub) => String(sub.status).toLowerCase() === "active")
      .reduce((sum, sub) => sum + Number(sub.amount || 0), 0);

    const recentSubscriptions = subscriptions.slice(0, 5).map((sub, index) => ({
      _id: sub._id || `sub-${index}`,
      recruiterName:
        sub.recruiter?.fullName ||
        sub.recruiter?.name ||
        sub.recruiter?.companyName ||
        "Recruiter",
      email: sub.recruiter?.email || "—",
      planName: sub.planName || sub.plan || "Free",
      amount: Number(sub.amount || 0),
      status: sub.status || "pending",
      startDate: sub.startDate || null,
      endDate: sub.endDate || null,
      createdAt: sub.createdAt || null,
    }));

    return res.status(200).json({
      users,
      recruiters,
      jobs,
      totalSubscriptions,
      activeSubscriptions,
      expiredSubscriptions,
      pendingSubscriptions,
      failedSubscriptions,
      totalRevenue,
      recentSubscriptions,
    });
  } catch (err) {
    return res.status(500).json({
      message: "Failed to fetch dashboard data",
      error: err.message,
    });
  }
};

// ================= USERS =================
const getUsers = async (req, res) => {
  try {
    const users = await User.find({})
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({ users });
  } catch (err) {
    console.error("getUsers error:", err);
    return res.status(500).json({ message: "Failed to fetch users" });
  }
};

const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    if (!userId) {
      return res.status(400).json({ message: "User ID is required" });
    }

    const user = await User.findByIdAndDelete(userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({ message: "User deleted successfully" });
  } catch (err) {
    console.error("deleteUser error:", err);
    return res.status(500).json({ message: "Failed to delete user" });
  }
};

// ================= RECRUITERS =================
const getRecruiters = async (req, res) => {
  try {
    const recruiters = await Recruiter.find()
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json(recruiters);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch recruiters" });
  }
};

const deleteRecruiter = async (req, res) => {
  try {
    const recruiter = await Recruiter.findByIdAndDelete(req.params.id);

    if (!recruiter) {
      return res.status(404).json({ message: "Recruiter not found" });
    }

    return res.status(200).json({ message: "Recruiter deleted successfully" });
  } catch (err) {
    return res.status(500).json({ message: "Failed to delete recruiter" });
  }
};

// ================= JOBS =================
const getJobs = async (req, res) => {
  try {
    const jobs = await Job.find().sort({ createdAt: -1 });
    return res.status(200).json(jobs);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch jobs" });
  }
};

const approveJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { status: "approved" },
      { new: true }
    );

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    return res.status(200).json(job);
  } catch (err) {
    return res.status(500).json({ message: "Failed to approve job" });
  }
};

const rejectJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { status: "rejected" },
      { new: true }
    );

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    return res.status(200).json(job);
  } catch (err) {
    return res.status(500).json({ message: "Failed to reject job" });
  }
};

const deleteJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndDelete(req.params.id);

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    return res.status(200).json({ message: "Job deleted successfully" });
  } catch (err) {
    return res.status(500).json({ message: "Failed to delete job" });
  }
};

// ================= RECRUITER SUBSCRIPTIONS =================
const getRecruiterSubscriptions = async (req, res) => {
  try {
    const subscriptions = await Subscription.find()
      .populate("recruiter", "fullName name email companyName")
      .sort({ createdAt: -1 });

    const now = new Date();

    const formatted = subscriptions.map((item, index) => {
      const status =
        item.status === "active" && item.endDate && new Date(item.endDate) <= now
          ? "expired"
          : item.status || "pending";

      return {
        _id: item._id || `sub-${index}`,
        recruiterName:
          item.recruiter?.fullName ||
          item.recruiter?.name ||
          item.recruiter?.companyName ||
          "Recruiter",
        email: item.recruiter?.email || "—",
        planName: item.planName || item.plan || "Free",
        plan: item.plan || "free",
        amount: Number(item.amount || 0),
        status,
        startDate: item.startDate || item.createdAt || null,
        expiryDate: item.endDate || null,
        paymentStatus:
          item.paymentId && status === "active"
            ? "paid"
            : item.status === "failed"
            ? "failed"
            : item.status === "pending"
            ? "pending"
            : "paid",
        paymentMethod: "Online",
        orderId: item.orderId || "—",
        paymentId: item.paymentId || "—",
        createdAt: item.createdAt || null,
      };
    });

    return res.status(200).json({
      subscriptions: formatted,
      totalSubscriptions: formatted.length,
      activeSubscriptions: formatted.filter(
        (item) => String(item.status).toLowerCase() === "active"
      ).length,
      expiredSubscriptions: formatted.filter(
        (item) => String(item.status).toLowerCase() === "expired"
      ).length,
      totalRevenue: formatted
        .filter((item) => item.paymentStatus === "paid")
        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
    });
  } catch (err) {
    return res.status(500).json({
      message: "Failed to fetch recruiter subscriptions",
      error: err.message,
    });
  }
};

// ================= RECRUITER PAYMENTS =================
const getRecruiterPayments = async (req, res) => {
  try {
    const payments = await Subscription.find({
      $or: [
        { paymentId: { $exists: true, $ne: "" } },
        { status: "active" },
        { status: "expired" },
        { status: "failed" },
      ],
    })
      .populate("recruiter", "fullName name email companyName")
      .sort({ createdAt: -1 });

    const formatted = payments.map((item, index) => ({
      _id: item._id || `pay-${index}`,
      recruiterName:
        item.recruiter?.fullName ||
        item.recruiter?.name ||
        item.recruiter?.companyName ||
        "Recruiter",
      email: item.recruiter?.email || "—",
      planName: item.planName || item.plan || "Free",
      plan: item.plan || "free",
      amount: Number(item.amount || 0),
      paymentStatus:
        item.status === "failed"
          ? "failed"
          : item.status === "pending"
          ? "pending"
          : "paid",
      paymentMethod: "Online",
      transactionId: item.paymentId || "—",
      orderId: item.orderId || "—",
      paidAt: item.startDate || item.createdAt || null,
      createdAt: item.createdAt || null,
    }));

    return res.status(200).json({
      payments: formatted,
      totalPayments: formatted.length,
      totalRevenue: formatted
        .filter((item) => item.paymentStatus === "paid")
        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
    });
  } catch (err) {
    return res.status(500).json({
      message: "Failed to fetch recruiter payments",
      error: err.message,
    });
  }
};

module.exports = {
  adminLogin,
  getStats,
  getDashboard,
  getUsers,
  deleteUser,
  getRecruiters,
  deleteRecruiter,
  getJobs,
  approveJob,
  rejectJob,
  deleteJob,
  getRecruiterSubscriptions,
  getRecruiterPayments,
};