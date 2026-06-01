const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema(
  {
    recruiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Recruiter",
      required: true,
      index: true,
    },

    plan: {
      type: String,
      enum: ["standard", "classified", "hot-vacancy"],
      required: true,
      trim: true,
      index: true,
    },

    planName: {
      type: String,
      required: true,
      trim: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    status: {
      type: String,
      enum: ["pending", "active", "expired", "failed"],
      default: "pending",
      index: true,
    },

    orderId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    paymentId: {
      type: String,
      default: "",
      trim: true,
    },

    startDate: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
      index: true,
    },

    planDetails: {
      descriptionType: {
        type: String,
        default: "",
        trim: true,
      },
      locationLimit: {
        type: Number,
        default: 1,
      },
      applicantsLimit: {
        type: Number,
        default: 0,
      },
      applicantsExpiryDays: {
        type: Number,
        default: 0,
      },
      canViewContactDetails: {
        type: Boolean,
        default: false,
      },
      canViewAiScore: {
        type: Boolean,
        default: false,
      },
      canUseAiDescription: {
        type: Boolean,
        default: false,
      },
      boostedListing: {
        type: Boolean,
        default: false,
      },
      brandingEnabled: {
        type: Boolean,
        default: false,
      },
      jobValidityDays: {
        type: Number,
        default: 0,
      },
    },
  },
  { timestamps: true }
);

subscriptionSchema.index({ recruiter: 1, status: 1, endDate: -1 });
subscriptionSchema.index({ recruiter: 1, orderId: 1 }, { unique: true });

module.exports = mongoose.model("Subscription", subscriptionSchema);