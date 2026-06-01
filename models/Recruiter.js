const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const recruiterSchema = new mongoose.Schema(
  {
    accountType: {
      type: String,
      enum: ["company/business", "individual/proprietor"],
      required: true,
      default: "company/business",
      trim: true,
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
    },

    hiringFor: {
      type: String,
      enum: ["your company", "a consultancy"],
      required: true,
      trim: true,
    },

    companyName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    industry: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    employeesRange: {
      type: String,
      required: true,
      trim: true,
    },

    designation: {
      type: String,
      required: true,
      trim: true,
    },

    pincode: {
      type: String,
      required: true,
      trim: true,
    },

    companyAddress: {
      type: String,
      required: true,
      trim: true,
    },

    logo: {
      type: String,
      default: "",
      trim: true,
    },

    rating: {
      type: Number,
      default: 4,
      min: 0,
      max: 5,
    },

    reviews: {
      type: Number,
      default: 0,
      min: 0,
    },

    planKey: {
      type: String,
      enum: ["free", "standard", "classified", "hot-vacancy"],
      default: "free",
      trim: true,
      index: true,
    },

    planName: {
      type: String,
      default: "Free",
      trim: true,
    },

    planPrice: {
      type: Number,
      default: 0,
      min: 0,
    },

    planLocationsLimit: {
      type: Number,
      default: 1,
      min: 1,
    },

    planApplicantsLimit: {
      type: mongoose.Schema.Types.Mixed,
      default: 50,
    },

    planContactAccess: {
      type: Boolean,
      default: false,
    },

    planAiScoreAccess: {
      type: Boolean,
      default: false,
    },

    planAiDescriptionAccess: {
      type: Boolean,
      default: false,
    },

    planStatus: {
      type: String,
      enum: ["active", "expired", "cancelled", "pending"],
      default: "active",
    },

    planActivatedAt: {
      type: Date,
      default: Date.now,
    },

    planExpiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

recruiterSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

recruiterSchema.methods.comparePassword = async function (password) {
  return bcrypt.compare(password, this.password);
};

module.exports = mongoose.model("Recruiter", recruiterSchema);