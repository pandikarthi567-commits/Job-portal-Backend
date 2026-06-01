const Job = require("../models/Job");
const BOOST_RULES = require("../utils/boostRules");

exports.boostJob = async (req, res) => {

  try {

    const { jobId } = req.params;
    const subscription = req.subscription;

    const rule = BOOST_RULES[subscription.plan];

    if (!rule.canBoost) {
      return res.status(403).json({
        message: "Your plan does not allow job boosting"
      });
    }

    const job = await Job.findById(jobId);

    if (!job) {
      return res.status(404).json({
        message: "Job not found"
      });
    }

    job.isBoosted = true;
    job.boostLevel = rule.boostLevel;
    job.featuredTag = rule.featuredTag;

    job.boostStartDate = new Date();
    job.boostEndDate = new Date();
    job.boostEndDate.setDate(job.boostEndDate.getDate() + rule.boostDays);

    await job.save();

    res.json({
      message: "Job boosted successfully"
    });

  } catch (error) {

    res.status(500).json({
      message: error.message
    });

  }

};