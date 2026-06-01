const Subscription = require("../models/Subscription");

module.exports = async (req, res, next) => {
  const sub = await Subscription.findOne({
    recruiter: req.user._id,
    status: "active",
    endDate: { $gt: new Date() },
  });

  if (!sub) {
    return res.status(403).json({
      message: "Recruiter subscription required",
    });
  }

  next();
};