const Recruiter = require("../models/Recruiter");
const Subscription = require("../models/Subscription");
const {
  normalizePlanKey,
  applyPlanToRecruiter,
} = require("./planAccess");

const syncRecruiterPlan = async (recruiterId) => {
  if (!recruiterId) return null;

  const recruiter = await Recruiter.findById(recruiterId);
  if (!recruiter) return null;

  const now = new Date();

  await Subscription.updateMany(
    {
      recruiter: recruiter._id,
      status: "active",
      endDate: { $lte: now },
    },
    {
      $set: { status: "expired" },
    }
  );

  const activeSubscription = await Subscription.findOne({
    recruiter: recruiter._id,
    status: "active",
    endDate: { $gt: now },
  }).sort({ createdAt: -1 });

  if (!activeSubscription) {
    const shouldDowngrade =
      recruiter.planKey !== "free" ||
      recruiter.planStatus !== "active" ||
      recruiter.planContactAccess !== false ||
      recruiter.planAiScoreAccess !== false ||
      recruiter.planAiDescriptionAccess !== false;

    if (shouldDowngrade) {
      applyPlanToRecruiter(recruiter, "free", {
        status: "active",
        activatedAt: new Date(),
        expiresAt: null,
      });

      await recruiter.save();
    }

    return recruiter;
  }

  const activePlanKey = normalizePlanKey(activeSubscription.plan);

  const expectedApplicantsLimit =
    activePlanKey === "hot-vacancy"
      ? "Unlimited"
      : String(activeSubscription?.planDetails?.applicantsLimit ?? "");

  const recruiterApplicantsLimit = String(recruiter.planApplicantsLimit ?? "");

  const shouldUpgradeOrRefresh =
    recruiter.planKey !== activePlanKey ||
    recruiter.planStatus !== "active" ||
    recruiter.planExpiresAt?.getTime?.() !== activeSubscription.endDate?.getTime?.() ||
    recruiterApplicantsLimit !== expectedApplicantsLimit;

  if (shouldUpgradeOrRefresh) {
    applyPlanToRecruiter(recruiter, activePlanKey, {
      status: "active",
      activatedAt: activeSubscription.startDate || new Date(),
      expiresAt: activeSubscription.endDate || null,
    });

    await recruiter.save();
  }

  return recruiter;
};

module.exports = syncRecruiterPlan;