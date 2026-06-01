const Subscription = require("../models/Subscription");
const Recruiter = require("../models/Recruiter");
const { Cashfree, CFEnvironment } = require("cashfree-pg");
const {
  normalizePlanKey,
  applyPlanToRecruiter,
} = require("../utils/planAccess");
const syncRecruiterPlan = require("../utils/syncRecruiterPlan");

const cashfree = new Cashfree(
  (process.env.CASHFREE_ENV || "sandbox").toLowerCase() === "production"
    ? CFEnvironment.PRODUCTION
    : CFEnvironment.SANDBOX,
  process.env.CASHFREE_APP_ID,
  process.env.CASHFREE_SECRET_KEY
);

const SUBSCRIPTION_PLAN_CONFIG = {
  standard: {
    name: "Standard",
    amount: 400,
    duration: 15,
    features: {
      descriptionType: "Upto 250 character job description",
      locationLimit: 1,
      applicantsLimit: 200,
      applicantsExpiryDays: 30,
      canViewContactDetails: false,
      canViewAiScore: false,
      canUseAiDescription: false,
      boostedListing: false,
      brandingEnabled: false,
      jobValidityDays: 15,
    },
  },

  classified: {
    name: "Classified",
    amount: 850,
    duration: 30,
    features: {
      descriptionType: "Upto 250 character job description",
      locationLimit: 3,
      applicantsLimit: 500,
      applicantsExpiryDays: 90,
      canViewContactDetails: true,
      canViewAiScore: true,
      canUseAiDescription: true,
      boostedListing: false,
      brandingEnabled: false,
      jobValidityDays: 30,
    },
  },

  "hot-vacancy": {
    name: "Hot Vacancy",
    amount: 1650,
    duration: 30,
    features: {
      descriptionType: "Detailed job description",
      locationLimit: 5,
      applicantsLimit: -1,
      applicantsExpiryDays: 90,
      canViewContactDetails: true,
      canViewAiScore: true,
      canUseAiDescription: true,
      boostedListing: true,
      brandingEnabled: true,
      jobValidityDays: 30,
    },
  },
};

function generateOrderId() {
  return `order_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

exports.createOrder = async (req, res) => {
  try {
    const normalizedPlan = normalizePlanKey(req.body.plan);

    if (!normalizedPlan || normalizedPlan === "free") {
      return res.status(400).json({
        success: false,
        message: "Valid paid plan is required",
      });
    }

    const planConfig = SUBSCRIPTION_PLAN_CONFIG[normalizedPlan];

    if (!planConfig) {
      return res.status(400).json({
        success: false,
        message: "Invalid recruiter plan",
      });
    }

    const recruiter = await Recruiter.findById(req.user?._id);

    if (!recruiter || !recruiter._id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    if (!recruiter.email) {
      return res.status(400).json({
        success: false,
        message: "Recruiter email is missing",
      });
    }

    await syncRecruiterPlan(recruiter._id);

    const existingActiveSubscription = await Subscription.findOne({
      recruiter: recruiter._id,
      status: "active",
      endDate: { $gt: new Date() },
    });

    if (
      existingActiveSubscription &&
      normalizePlanKey(existingActiveSubscription.plan) === normalizedPlan
    ) {
      return res.status(400).json({
        success: false,
        message: `You already have an active ${planConfig.name} plan`,
      });
    }

    const orderId = generateOrderId();

    const request = {
      order_id: orderId,
      order_amount: planConfig.amount,
      order_currency: "INR",
      customer_details: {
        customer_id: String(recruiter._id),
        customer_name:
          recruiter.fullName || recruiter.companyName || "Recruiter",
        customer_email: recruiter.email,
        customer_phone: recruiter.phone || "9999999999",
      },
      order_meta: {
        return_url: `${process.env.FRONTEND_URL}/payment-success?order_id={order_id}&plan=${normalizedPlan}&source=recruiter`,
      },
      order_note: `${planConfig.name} recruiter subscription`,
    };

    const response = await cashfree.PGCreateOrder(request);
    const paymentSessionId = response?.data?.payment_session_id;

    if (!paymentSessionId) {
      return res.status(500).json({
        success: false,
        message: "Failed to generate payment session",
      });
    }

    await Subscription.create({
      recruiter: recruiter._id,
      plan: normalizedPlan,
      planName: planConfig.name,
      amount: planConfig.amount,
      orderId,
      status: "pending",
      planDetails: planConfig.features,
    });

    return res.status(200).json({
      success: true,
      payment_session_id: paymentSessionId,
      order_id: orderId,
      amount: planConfig.amount,
      plan: normalizedPlan,
      planName: planConfig.name,
    });
  } catch (error) {
    console.error("createOrder error:", error?.response?.data || error);

    return res.status(500).json({
      success: false,
      message:
        error?.response?.data?.message || "Unable to create payment order",
    });
  }
};

exports.verifyPayment = async (req, res) => {
  try {
    const recruiterId = req.user?._id;
    const orderId = req.body.orderId;
    const normalizedPlan = normalizePlanKey(req.body.plan);

    if (!recruiterId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    if (!orderId || !normalizedPlan || normalizedPlan === "free") {
      return res.status(400).json({
        success: false,
        message: "orderId and valid paid plan are required",
      });
    }

    const planConfig = SUBSCRIPTION_PLAN_CONFIG[normalizedPlan];

    if (!planConfig) {
      return res.status(400).json({
        success: false,
        message: "Invalid recruiter plan",
      });
    }

    const recruiter = await Recruiter.findById(recruiterId);

    if (!recruiter) {
      return res.status(404).json({
        success: false,
        message: "Recruiter not found",
      });
    }

    const orderResponse = await cashfree.PGFetchOrder(orderId);
    const orderData = orderResponse?.data;

    if (!orderData || orderData.order_status !== "PAID") {
      await Subscription.findOneAndUpdate(
        { recruiter: recruiterId, orderId },
        { $set: { status: "failed" } },
        { returnDocument: "after" }
      );

      await syncRecruiterPlan(recruiterId);

      return res.status(400).json({
        success: false,
        message: "Payment not completed",
      });
    }

    const alreadyActivated = await Subscription.findOne({
      recruiter: recruiterId,
      orderId,
      status: "active",
    });

    if (alreadyActivated) {
      const syncedRecruiter = await syncRecruiterPlan(recruiterId);

      return res.status(200).json({
        success: true,
        message: "Subscription already activated",
        subscription: alreadyActivated,
        recruiter: syncedRecruiter,
      });
    }

    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + planConfig.duration);

    await Subscription.updateMany(
      { recruiter: recruiterId, status: "active" },
      { $set: { status: "expired" } }
    );

    const subscription = await Subscription.findOneAndUpdate(
      { recruiter: recruiterId, orderId },
      {
        $set: {
          status: "active",
          paymentId: String(
            orderData.cf_order_id || orderData.order_id || orderId
          ),
          startDate,
          endDate,
          planDetails: planConfig.features,
        },
      },
      { returnDocument: "after" }
    );

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription record not found for this order",
      });
    }

    applyPlanToRecruiter(recruiter, normalizedPlan, {
      status: "active",
      activatedAt: startDate,
      expiresAt: endDate,
    });

    await recruiter.save();

    return res.status(200).json({
      success: true,
      message: "Subscription activated",
      subscription,
      recruiter: {
        _id: recruiter._id,
        planKey: recruiter.planKey,
        planName: recruiter.planName,
        planPrice: recruiter.planPrice,
        planLocationsLimit: recruiter.planLocationsLimit,
        planApplicantsLimit: recruiter.planApplicantsLimit,
        planContactAccess: recruiter.planContactAccess,
        planAiScoreAccess: recruiter.planAiScoreAccess,
        planAiDescriptionAccess: recruiter.planAiDescriptionAccess,
        planStatus: recruiter.planStatus,
        planActivatedAt: recruiter.planActivatedAt,
        planExpiresAt: recruiter.planExpiresAt,
      },
    });
  } catch (error) {
    console.error("verifyPayment error:", error?.response?.data || error);

    return res.status(500).json({
      success: false,
      message:
        error?.response?.data?.message || "Payment verification failed",
    });
  }
};

exports.getMySubscription = async (req, res) => {
  try {
    const recruiterId = req.user?._id;

    if (!recruiterId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    await syncRecruiterPlan(recruiterId);

    const sub = await Subscription.findOne({
      recruiter: recruiterId,
      status: "active",
      endDate: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      subscription: sub || null,
    });
  } catch (error) {
    console.error("getMySubscription error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch subscription",
    });
  }
};

exports.getSubscriptionHistory = async (req, res) => {
  try {
    const recruiterId = req.user?._id;

    if (!recruiterId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    await syncRecruiterPlan(recruiterId);

    const history = await Subscription.find({
      recruiter: recruiterId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      history,
    });
  } catch (error) {
    console.error("getSubscriptionHistory error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch subscription history",
    });
  }
};

exports.cancelMySubscription = async (req, res) => {
  try {
    const recruiterId = req.user?._id;

    if (!recruiterId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    await Subscription.updateMany(
      {
        recruiter: recruiterId,
        status: "active",
      },
      {
        $set: {
          status: "expired",
          endDate: new Date(),
        },
      }
    );

    const recruiter = await Recruiter.findById(recruiterId);

    if (recruiter) {
      applyPlanToRecruiter(recruiter, "free", {
        status: "active",
        activatedAt: new Date(),
        expiresAt: null,
      });
      await recruiter.save();
    }

    return res.status(200).json({
      success: true,
      message: "Subscription ended. Recruiter moved to Free plan.",
    });
  } catch (error) {
    console.error("cancelMySubscription error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel subscription",
    });
  }
};

exports.deleteSubscriptionById = async (req, res) => {
  try {
    const recruiterId = req.user?._id;
    const { subscriptionId } = req.params;

    if (!recruiterId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    const subscription = await Subscription.findOne({
      _id: subscriptionId,
      recruiter: recruiterId,
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found",
      });
    }

    await Subscription.deleteOne({
      _id: subscriptionId,
      recruiter: recruiterId,
    });

    await syncRecruiterPlan(recruiterId);

    return res.status(200).json({
      success: true,
      message: "Subscription deleted and recruiter plan synced.",
    });
  } catch (error) {
    console.error("deleteSubscriptionById error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete subscription",
    });
  }
};