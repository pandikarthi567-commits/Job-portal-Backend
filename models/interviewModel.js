const mongoose = require("mongoose");

const interviewSchema = new mongoose.Schema(
  {
    recruiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Recruiter",
      required: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
      default: null,
    },
    applicantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    candidateName: {
      type: String,
      required: true,
      trim: true,
    },
    candidateEmail: {
      type: String,
      default: "",
      trim: true,
    },
    candidatePhone: {
      type: String,
      default: "",
      trim: true,
    },
    jobTitle: {
      type: String,
      default: "",
      trim: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    time: {
      type: String,
      required: true,
      trim: true,
    },
    mode: {
      type: String,
      enum: ["Online", "Offline", "Telephonic"],
      default: "Online",
    },
    round: {
      type: String,
      default: "HR Round",
      trim: true,
    },
    status: {
      type: String,
      enum: ["Scheduled", "Upcoming", "Rescheduled", "Completed", "Cancelled"],
      default: "Scheduled",
    },
    meetingLink: {
      type: String,
      default: "",
      trim: true,
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Interview", interviewSchema);