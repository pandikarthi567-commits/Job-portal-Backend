const PLAN_CONFIG = {
  free: {
    key: "free",
    name: "Free",
    price: 0,
    locationLimit: 1,
    applicantsLimit: 50,
    canViewContacts: false,
    canViewAiScore: false,
    canUseAiDescription: false,
  },

  standard: {
    key: "standard",
    name: "Standard",
    price: 400,
    locationLimit: 1,
    applicantsLimit: 200,
    canViewContacts: false,
    canViewAiScore: false,
    canUseAiDescription: false,
  },

  classified: {
    key: "classified",
    name: "Classified",
    price: 850,
    locationLimit: 3,
    applicantsLimit: 500,
    canViewContacts: true,
    canViewAiScore: true,
    canUseAiDescription: true,
  },

  "hot-vacancy": {
    key: "hot-vacancy",
    name: "Hot Vacancy",
    price: 1650,
    locationLimit: 5,
    applicantsLimit: Infinity,
    canViewContacts: true,
    canViewAiScore: true,
    canUseAiDescription: true,
  },
};

const clonePlan = (plan) => ({
  key: plan.key,
  name: plan.name,
  price: plan.price,
  locationLimit: plan.locationLimit,
  applicantsLimit: plan.applicantsLimit,
  canViewContacts: plan.canViewContacts,
  canViewAiScore: plan.canViewAiScore,
  canUseAiDescription: plan.canUseAiDescription,
});

const normalizePlanKey = (value) => {
  if (!value) return "free";

  const normalized = String(value).trim().toLowerCase().replace(/\s+/g, "-");

  if (!normalized) return "free";
  if (normalized.includes("hot")) return "hot-vacancy";
  if (normalized.includes("classified")) return "classified";
  if (normalized.includes("standard")) return "standard";
  if (normalized.includes("free")) return "free";

  return "free";
};

const getRecruiterPlan = (recruiter) => {
  if (!recruiter) {
    return clonePlan(PLAN_CONFIG.free);
  }

  const possiblePlanValues = [
    recruiter.planKey,
    recruiter.planName,
    recruiter.plan,
    recruiter.currentPlan,
    recruiter.subscriptionPlan,
    recruiter.subscription?.planKey,
    recruiter.subscription?.key,
    recruiter.subscription?.plan,
    recruiter.subscription?.name,
  ];

  let resolvedKey = "free";

  for (const value of possiblePlanValues) {
    const normalizedKey = normalizePlanKey(value);
    if (PLAN_CONFIG[normalizedKey]) {
      resolvedKey = normalizedKey;
      break;
    }
  }

  const basePlan = clonePlan(PLAN_CONFIG[resolvedKey] || PLAN_CONFIG.free);

  if (
    recruiter.planLocationsLimit !== undefined &&
    recruiter.planLocationsLimit !== null &&
    recruiter.planLocationsLimit !== ""
  ) {
    const parsedLocationLimit =
      recruiter.planLocationsLimit === "Unlimited"
        ? Infinity
        : Number(recruiter.planLocationsLimit);

    if (!Number.isNaN(parsedLocationLimit)) {
      basePlan.locationLimit = parsedLocationLimit;
    }
  }

  if (
    recruiter.planApplicantsLimit !== undefined &&
    recruiter.planApplicantsLimit !== null &&
    recruiter.planApplicantsLimit !== ""
  ) {
    const parsedApplicantsLimit =
      recruiter.planApplicantsLimit === "Unlimited"
        ? Infinity
        : Number(recruiter.planApplicantsLimit);

    if (!Number.isNaN(parsedApplicantsLimit)) {
      basePlan.applicantsLimit = parsedApplicantsLimit;
    }
  }

  if (typeof recruiter.planContactAccess === "boolean") {
    basePlan.canViewContacts = recruiter.planContactAccess;
  }

  if (typeof recruiter.planAiScoreAccess === "boolean") {
    basePlan.canViewAiScore = recruiter.planAiScoreAccess;
  }

  if (typeof recruiter.planAiDescriptionAccess === "boolean") {
    basePlan.canUseAiDescription = recruiter.planAiDescriptionAccess;
  }

  if (typeof recruiter.planPrice === "number") {
    basePlan.price = recruiter.planPrice;
  }

  if (typeof recruiter.planName === "string" && recruiter.planName.trim()) {
    basePlan.name = recruiter.planName.trim();
  }

  if (typeof recruiter.planKey === "string" && recruiter.planKey.trim()) {
    basePlan.key = normalizePlanKey(recruiter.planKey);
  }

  return basePlan;
};

const applyPlanToRecruiter = (recruiter, planKey, options = {}) => {
  const normalizedKey = normalizePlanKey(planKey);
  const plan = PLAN_CONFIG[normalizedKey] || PLAN_CONFIG.free;

  recruiter.planKey = plan.key;
  recruiter.planName = plan.name;
  recruiter.planPrice = plan.price;
  recruiter.planLocationsLimit =
    plan.locationLimit === Infinity ? "Unlimited" : plan.locationLimit;
  recruiter.planApplicantsLimit =
    plan.applicantsLimit === Infinity ? "Unlimited" : plan.applicantsLimit;
  recruiter.planContactAccess = plan.canViewContacts;
  recruiter.planAiScoreAccess = plan.canViewAiScore;
  recruiter.planAiDescriptionAccess = plan.canUseAiDescription;
  recruiter.planStatus = options.status || "active";
  recruiter.planActivatedAt = options.activatedAt || new Date();
  recruiter.planExpiresAt =
    options.expiresAt !== undefined ? options.expiresAt : null;

  return recruiter;
};

module.exports = {
  PLAN_CONFIG,
  normalizePlanKey,
  getRecruiterPlan,
  applyPlanToRecruiter,
};