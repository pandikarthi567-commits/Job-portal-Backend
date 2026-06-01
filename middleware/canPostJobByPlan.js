module.exports = (req, res, next) => {
  try {
    const sub = req.subscription;

    if (!sub) {
      return res.status(403).json({
        success: false,
        message: "No active subscription",
      });
    }

    const plan = sub.planDetails;

    const description = req.body.description || "";
    const locations = req.body.locations || [];

    if (
      plan.descriptionType === "Upto 250 character job description" &&
      description.length > 250
    ) {
      return res.status(403).json({
        success: false,
        message: "Description must be under 250 characters",
      });
    }

    if (locations.length > plan.locationLimit) {
      return res.status(403).json({
        success: false,
        message: `Your plan allows only ${plan.locationLimit} locations`,
      });
    }

    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Plan validation failed",
    });
  }
};