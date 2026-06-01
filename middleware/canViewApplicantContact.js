module.exports = (req, res, next) => {
  try {
    const sub = req.subscription;

    if (!sub) {
      return res.status(403).json({
        success: false,
        message: "No active subscription",
      });
    }

    if (!sub.planDetails.canViewContactDetails) {
      return res.status(403).json({
        success: false,
        message:
          "Your plan does not allow viewing applicant contact details",
      });
    }

    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Permission validation failed",
    });
  }
};