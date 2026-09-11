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

const activateSubscriptionForOrder = async ({ orderId, paymentId }) => {
  const subscription = await Subscription.findOne({ orderId });
  if (!subscription) {
    console.warn(`Subscription record not found for orderId: ${orderId}`);
    return null;
  }

  const recruiter = await Recruiter.findById(subscription.recruiter);
  if (!recruiter) {
    console.warn(`Recruiter not found for subscription ${subscription._id}`);
    return null;
  }

  if (subscription.status === "active") {
    const syncedRecruiter = await syncRecruiterPlan(recruiter._id);
    return { alreadyActivated: true, subscription, recruiter: syncedRecruiter };
  }

  const normalizedPlan = normalizePlanKey(subscription.plan);
  const planConfig = SUBSCRIPTION_PLAN_CONFIG[normalizedPlan];
  const duration = planConfig?.duration || 30;

  const startDate = new Date();
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + duration);

  await Subscription.updateMany(
    { recruiter: recruiter._id, status: "active" },
    { $set: { status: "expired" } }
  );

  subscription.status = "active";
  subscription.paymentId = String(paymentId || orderId);
  subscription.startDate = startDate;
  subscription.endDate = endDate;
  if (planConfig?.features) {
    subscription.planDetails = planConfig.features;
  }
  await subscription.save();

  applyPlanToRecruiter(recruiter, normalizedPlan, {
    status: "active",
    activatedAt: startDate,
    expiresAt: endDate,
  });

  await recruiter.save();
  const syncedRecruiter = await syncRecruiterPlan(recruiter._id);

  return { alreadyActivated: false, subscription, recruiter: syncedRecruiter };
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

    const result = await activateSubscriptionForOrder({
      orderId,
      paymentId: orderData.cf_order_id || orderData.order_id || orderId,
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Subscription record not found for this order",
      });
    }

    const currentRecruiter = result.recruiter;

    return res.status(200).json({
      success: true,
      message: result.alreadyActivated
        ? "Subscription already activated"
        : "Subscription activated",
      subscription: result.subscription,
      recruiter: {
        _id: currentRecruiter._id,
        planKey: currentRecruiter.planKey,
        planName: currentRecruiter.planName,
        planPrice: currentRecruiter.planPrice,
        planLocationsLimit: currentRecruiter.planLocationsLimit,
        planApplicantsLimit: currentRecruiter.planApplicantsLimit,
        planContactAccess: currentRecruiter.planContactAccess,
        planAiScoreAccess: currentRecruiter.planAiScoreAccess,
        planAiDescriptionAccess: currentRecruiter.planAiDescriptionAccess,
        planStatus: currentRecruiter.planStatus,
        planActivatedAt: currentRecruiter.planActivatedAt,
        planExpiresAt: currentRecruiter.planExpiresAt,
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

exports.handleCashfreeWebhook = async (req, res) => {
  try {
    const signature = req.headers["x-webhook-signature"];
    const timestamp = req.headers["x-webhook-timestamp"];
    const rawBody = req.rawBody || JSON.stringify(req.body);

    console.log("🔔 Cashfree Webhook received:", {
      type: req.body?.type,
      signature: signature ? "present" : "missing",
      timestamp,
    });

    // Verify webhook signature if header is present
    if (signature && timestamp && rawBody) {
      try {
        cashfree.PGVerifyWebhookSignature(signature, rawBody, timestamp);
        console.log("✅ Cashfree webhook signature verified");
      } catch (sigErr) {
        console.error("❌ Cashfree webhook signature error:", sigErr.message);
        return res.status(400).json({
          success: false,
          message: "Invalid webhook signature",
        });
      }
    }

    const event = req.body;
    const eventType = event?.type;
    const orderData = event?.data?.order;
    const paymentData = event?.data?.payment;

    const orderId = orderData?.order_id || event?.data?.order_id;
    const paymentId = paymentData?.cf_payment_id || event?.data?.payment_id || orderId;

    if (!orderId) {
      console.warn("⚠️ Webhook missing orderId:", event);
      return res.status(200).json({ received: true });
    }

    const isSuccess =
      eventType === "PAYMENT_SUCCESS_WEBHOOK" ||
      paymentData?.payment_status === "SUCCESS" ||
      orderData?.order_status === "PAID";

    if (isSuccess) {
      console.log(`💰 Webhook: Activating subscription for orderId: ${orderId}`);
      await activateSubscriptionForOrder({ orderId, paymentId });
    } else if (
      eventType === "PAYMENT_FAILED_WEBHOOK" ||
      paymentData?.payment_status === "FAILED"
    ) {
      console.log(`⚠️ Webhook: Payment failed for orderId: ${orderId}`);
      await Subscription.findOneAndUpdate(
        { orderId },
        { $set: { status: "failed" } }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Webhook processed successfully",
    });
  } catch (error) {
    console.error("❌ handleCashfreeWebhook error:", error);
    return res.status(200).json({
      success: false,
      message: error.message,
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