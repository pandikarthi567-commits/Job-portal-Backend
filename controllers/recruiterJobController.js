const Job = require("../models/Job");

/* ===============================
   CREATE JOB
=============================== */

exports.createJob = async (req, res) => {
  try {
    const recruiter = req.user;
    const subscription = req.subscription;

    if (!subscription) {
      return res.status(403).json({
        message: "Active subscription required",
      });
    }

    const payload = {
      ...req.body,
      recruiter: recruiter._id,
    };

    const job = await Job.create(payload);

    res.status(201).json({
      message: "Job created successfully",
      job,
    });
  } catch (error) {
    console.error("createJob error:", error);

    res.status(500).json({
      message: "Failed to create job",
      error: error.message,
    });
  }
};

/* ===============================
   GET APPLICANTS
=============================== */

exports.getApplicants = async (req, res) => {
  try {
    const { jobId } = req.params;

    const job = await Job.findById(jobId).populate(
      "applicants",
      "name email resume"
    );

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      });
    }

    res.json(job.applicants);
  } catch (error) {
    console.error("getApplicants error:", error);

    res.status(500).json({
      message: "Failed to fetch applicants",
    });
  }
};

/* ===============================
   GET APPLICANT CONTACT
=============================== */

exports.getApplicantContact = async (req, res) => {
  try {
    const { jobId, applicantId } = req.params;

    const job = await Job.findById(jobId).populate(
      "applicants",
      "name email phone resume"
    );

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      });
    }

    const applicant = job.applicants.find(
      (a) => a._id.toString() === applicantId
    );

    if (!applicant) {
      return res.status(404).json({
        message: "Applicant not found",
      });
    }

    res.json(applicant);
  } catch (error) {
    console.error("getApplicantContact error:", error);

    res.status(500).json({
      message: "Failed to fetch applicant contact",
    });
  }
};