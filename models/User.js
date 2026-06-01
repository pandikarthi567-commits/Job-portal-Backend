const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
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
      default: "",
      select: false,
    },

    mobile: {
      type: String,
      trim: true,
      default: "",
    },

    role: {
      type: String,
      enum: ["JobSeeker", "Employer"],
      required: true,
      default: "JobSeeker",
    },

    city: {
      type: String,
      default: "",
      trim: true,
    },

    // plain text address / place name
    locationName: {
      type: String,
      default: "",
      trim: true,
    },

    // GeoJSON location
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: undefined,
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },

    latitude: {
      type: Number,
      default: null,
    },

    longitude: {
      type: Number,
      default: null,
    },

    locationCoordinates: {
      latitude: {
        type: Number,
        default: null,
      },
      longitude: {
        type: Number,
        default: null,
      },
    },

    experience: {
      type: String,
      default: "",
    },

    skills: {
      type: String,
      default: "",
    },

    education: {
      type: String,
      default: "",
    },

    resume: {
      type: String,
      default: "",
    },

    profilePic: {
      type: String,
      default: "",
    },

    provider: {
      type: String,
      enum: ["local", "google", "linkedin"],
      default: "local",
    },

    googleId: {
      type: String,
      default: "",
      sparse: true,
    },

    linkedinId: {
      type: String,
      default: "",
      sparse: true,
    },

    resetPasswordToken: {
      type: String,
      default: "",
      select: false,
    },

    resetPasswordExpire: {
      type: Date,
      default: null,
      select: false,
    },
  },
  { timestamps: true }
);

// geo index
userSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("User", userSchema);