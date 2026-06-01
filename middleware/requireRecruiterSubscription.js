const Subscription = require("../models/Subscription");

module.exports = async (req, res, next) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    const subscription = await Subscription.findOne({
      recruiter: req.user._id,
      status: "active",
      endDate: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!subscription) {
      return res.status(403).json({
        success: false,
        message: "Active recruiter subscription required",
      });
    }

    req.subscription = subscription;
    next();
  } catch (error) {
    console.error("requireRecruiterSubscription error:", error);
    return res.status(500).json({
      success: false,
      message: "Subscription validation failed",
    });
  }
};