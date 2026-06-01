const Interview = require("../models/interviewModel");
const Application = require("../models/Application");
const Job = require("../models/Job");
const Profile = require("../models/Profile");
const Recruiter = require("../models/Recruiter");
const User = require("../models/User");
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendMailSafe = async (mailOptions, label = "mail") => {
  try {
    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error(`${label} error:`, error?.message || error, error?.stack || "");
    return { success: false, error: error?.message || "Mail send failed" };
  }
};

const formatInterviewDateTime = (date, time) => {
  if (!date && !time) return "Not scheduled";

  try {
    const raw = time ? `${date}T${time}` : date;
    const parsed = new Date(raw);

    if (Number.isNaN(parsed.getTime())) {
      return `${date || ""} ${time || ""}`.trim() || "Not scheduled";
    }

    return parsed.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (error) {
    return `${date || ""} ${time || ""}`.trim() || "Not scheduled";
  }
};

const buildInterviewEmailHtml = ({
  candidateName,
  jobTitle,
  companyName,
  date,
  time,
  mode,
  round,
  meetingLink,
  location,
  notes,
  status,
}) => {
  const formattedDateTime = formatInterviewDateTime(date, time);

  return `
    <div style="font-family: Arial, sans-serif; padding: 20px; color: #111827;">
      <h2 style="color: #0f766e; margin-bottom: 16px;">
        Interview ${status === "Rescheduled" ? "Rescheduled" : "Scheduled"}
      </h2>

      <p>Hello <strong>${candidateName || "Candidate"}</strong>,</p>

      <p>
        Your interview has been ${
          status === "Rescheduled" ? "rescheduled" : "scheduled"
        } successfully. Please find the details below:
      </p>

      <div style="border: 1px solid #e5e7eb; padding: 16px; border-radius: 12px; margin-top: 14px; background: #f9fafb;">
        <p><strong>Job Title:</strong> ${jobTitle || "N/A"}</p>
        <p><strong>Company:</strong> ${companyName || "N/A"}</p>
        <p><strong>Date & Time:</strong> ${formattedDateTime}</p>
        <p><strong>Mode:</strong> ${mode || "Online"}</p>
        <p><strong>Round:</strong> ${round || "HR Round"}</p>
        ${
          mode === "Online" && meetingLink
            ? `<p><strong>Meeting Link:</strong> <a href="${meetingLink}" target="_blank" rel="noopener noreferrer">${meetingLink}</a></p>`
            : ""
        }
        ${
          mode !== "Online" && location
            ? `<p><strong>Location:</strong> ${location}</p>`
            : ""
        }
        ${
          notes
            ? `<p><strong>Notes:</strong> ${notes}</p>`
            : ""
        }
        <p><strong>Status:</strong> <span style="color:#0f766e; font-weight:bold;">${status || "Scheduled"}</span></p>
      </div>

      <p style="margin-top: 16px;">
        Please be available on time and keep the required documents ready.
      </p>

      <p style="margin-top: 24px;">
        Regards,<br />
        <strong>Job Portal Team</strong>
      </p>
    </div>
  `;
};

const buildRecruiterInterviewEmailHtml = ({
  recruiterName,
  candidateName,
  candidateEmail,
  candidatePhone,
  jobTitle,
  companyName,
  date,
  time,
  mode,
  round,
  meetingLink,
  location,
  notes,
  status,
}) => {
  const formattedDateTime = formatInterviewDateTime(date, time);

  return `
    <div style="font-family: Arial, sans-serif; padding: 20px; color: #111827;">
      <h2 style="color: #2563eb; margin-bottom: 16px;">
        Interview ${status === "Rescheduled" ? "Rescheduled" : "Scheduled"}
      </h2>

      <p>Hello <strong>${recruiterName || "Recruiter"}</strong>,</p>

      <p>
        The interview has been ${
          status === "Rescheduled" ? "rescheduled" : "scheduled"
        } successfully for the following candidate:
      </p>

      <div style="border: 1px solid #e5e7eb; padding: 16px; border-radius: 12px; margin-top: 14px; background: #f9fafb;">
        <p><strong>Candidate Name:</strong> ${candidateName || "N/A"}</p>
        <p><strong>Candidate Email:</strong> ${candidateEmail || "N/A"}</p>
        <p><strong>Candidate Phone:</strong> ${candidatePhone || "N/A"}</p>
        <p><strong>Job Title:</strong> ${jobTitle || "N/A"}</p>
        <p><strong>Company:</strong> ${companyName || "N/A"}</p>
        <p><strong>Date & Time:</strong> ${formattedDateTime}</p>
        <p><strong>Mode:</strong> ${mode || "Online"}</p>
        <p><strong>Round:</strong> ${round || "HR Round"}</p>
        ${
          mode === "Online" && meetingLink
            ? `<p><strong>Meeting Link:</strong> <a href="${meetingLink}" target="_blank" rel="noopener noreferrer">${meetingLink}</a></p>`
            : ""
        }
        ${
          mode !== "Online" && location
            ? `<p><strong>Location:</strong> ${location}</p>`
            : ""
        }
        ${
          notes
            ? `<p><strong>Notes:</strong> ${notes}</p>`
            : ""
        }
        <p><strong>Status:</strong> <span style="color:#2563eb; font-weight:bold;">${status || "Scheduled"}</span></p>
      </div>

      <p style="margin-top: 24px;">
        Regards,<br />
        <strong>Job Portal Team</strong>
      </p>
    </div>
  `;
};

const getCandidateDetails = async ({
  applicantId,
  applicationId,
  candidateName,
  candidateEmail,
  candidatePhone,
}) => {
  let finalName = candidateName || "";
  let finalEmail = candidateEmail || "";
  let finalPhone = candidatePhone || "";
  let application = null;

  if (applicationId) {
    application = await Application.findById(applicationId)
      .populate("applicant")
      .populate("job");

    if (application?.applicant?._id) {
      applicantId = application.applicant._id;
    }
  }

  if (applicantId) {
    const profile = await Profile.findOne({ user: applicantId });
    const user = await User.findById(applicantId).select("fullName email mobile city location");

    finalName =
      finalName ||
      profile?.name ||
      user?.fullName ||
      "Candidate";

    finalEmail =
      finalEmail ||
      profile?.email ||
      user?.email ||
      "";

    finalPhone =
      finalPhone ||
      profile?.mobile ||
      user?.mobile ||
      "";
  }

  return {
    finalName,
    finalEmail,
    finalPhone,
    application,
    applicantId: applicantId || null,
  };
};

const getJobAndRecruiterDetails = async (jobId, recruiterId, fallbackJobTitle = "") => {
  const job = await Job.findById(jobId).populate("recruiter");
  const recruiter = await Recruiter.findById(recruiterId).select("fullName name email");

  return {
    job,
    recruiter,
    jobTitle: job?.title || fallbackJobTitle || "",
    companyName: job?.companyName || job?.consultancyName || "",
    recruiterName: recruiter?.fullName || recruiter?.name || "Recruiter",
    recruiterEmail: recruiter?.email || job?.recruiter?.email || "",
  };
};

const sendInterviewEmails = async ({
  recruiterName,
  recruiterEmail,
  candidateName,
  candidateEmail,
  candidatePhone,
  jobTitle,
  companyName,
  date,
  time,
  mode,
  round,
  meetingLink,
  location,
  notes,
  status,
}) => {
  let mailWarning = null;

  if (candidateEmail) {
    const candidateMailResult = await sendMailSafe(
      {
        from: process.env.EMAIL_USER,
        to: candidateEmail,
        subject: `Interview ${status === "Rescheduled" ? "Rescheduled" : "Scheduled"} - ${jobTitle || "Job"}`,
        html: buildInterviewEmailHtml({
          candidateName,
          jobTitle,
          companyName,
          date,
          time,
          mode,
          round,
          meetingLink,
          location,
          notes,
          status,
        }),
      },
      "candidate interview mail"
    );

    if (!candidateMailResult.success) {
      mailWarning = "Interview saved, but candidate email notification failed";
    }
  }

  if (recruiterEmail) {
    const recruiterMailResult = await sendMailSafe(
      {
        from: process.env.EMAIL_USER,
        to: recruiterEmail,
        subject: `Interview ${status === "Rescheduled" ? "Rescheduled" : "Scheduled"} - ${candidateName || "Candidate"}`,
        html: buildRecruiterInterviewEmailHtml({
          recruiterName,
          candidateName,
          candidateEmail,
          candidatePhone,
          jobTitle,
          companyName,
          date,
          time,
          mode,
          round,
          meetingLink,
          location,
          notes,
          status,
        }),
      },
      "recruiter interview mail"
    );

    if (!recruiterMailResult.success && !mailWarning) {
      mailWarning = "Interview saved, but recruiter email notification failed";
    }
  }

  return mailWarning;
};

const createInterview = async (req, res) => {
  try {
    const recruiterId = req.user?._id || req.user?.id;

    const {
      jobId,
      applicationId,
      applicantId,
      candidateName,
      candidateEmail,
      candidatePhone,
      jobTitle,
      date,
      time,
      mode,
      round,
      status,
      meetingLink,
      location,
      notes,
    } = req.body;

    if (!recruiterId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized recruiter",
      });
    }

    if (!jobId || !date || !time) {
      return res.status(400).json({
        success: false,
        message: "jobId, date and time are required",
      });
    }

    const candidateData = await getCandidateDetails({
      applicantId,
      applicationId,
      candidateName,
      candidateEmail,
      candidatePhone,
    });

    const {
      job,
      recruiter,
      jobTitle: finalJobTitle,
      companyName,
      recruiterName,
      recruiterEmail,
    } = await getJobAndRecruiterDetails(jobId, recruiterId, jobTitle);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    if (!candidateData.finalName) {
      return res.status(400).json({
        success: false,
        message: "Candidate name is required",
      });
    }

    const interview = await Interview.create({
      recruiter: recruiterId,
      jobId,
      applicationId: applicationId || candidateData.application?._id || null,
      applicantId: candidateData.applicantId || null,
      candidateName: candidateData.finalName,
      candidateEmail: candidateData.finalEmail || "",
      candidatePhone: candidateData.finalPhone || "",
      jobTitle: finalJobTitle || "",
      date,
      time,
      mode: mode || "Online",
      round: round || "HR Round",
      status: status || "Scheduled",
      meetingLink: mode === "Online" ? meetingLink || "" : "",
      location: mode !== "Online" ? location || "" : "",
      notes: notes || "",
    });

    if (candidateData.application) {
      if (
        candidateData.application.status === "Applied" ||
        candidateData.application.status === "Under Review"
      ) {
        candidateData.application.status = "Shortlisted";
        await candidateData.application.save();
      }
    }

    const mailWarning = await sendInterviewEmails({
      recruiterName,
      recruiterEmail,
      candidateName: candidateData.finalName,
      candidateEmail: candidateData.finalEmail,
      candidatePhone: candidateData.finalPhone,
      jobTitle: finalJobTitle,
      companyName,
      date,
      time,
      mode: mode || "Online",
      round: round || "HR Round",
      meetingLink: mode === "Online" ? meetingLink || "" : "",
      location: mode !== "Online" ? location || "" : "",
      notes: notes || "",
      status: status || "Scheduled",
    });

    return res.status(201).json({
      success: true,
      message: mailWarning || "Interview scheduled successfully and email sent",
      interview,
      mailWarning,
    });
  } catch (error) {
    console.error("createInterview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to schedule interview",
      error: error.message,
    });
  }
};

const getRecruiterInterviews = async (req, res) => {
  try {
    const recruiterId = req.user?._id || req.user?.id;

    const interviews = await Interview.find({ recruiter: recruiterId }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      interviews,
    });
  } catch (error) {
    console.error("getRecruiterInterviews error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch interviews",
      error: error.message,
    });
  }
};

const getJobInterviews = async (req, res) => {
  try {
    const recruiterId = req.user?._id || req.user?.id;
    const { jobId } = req.params;

    const interviews = await Interview.find({
      recruiter: recruiterId,
      jobId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      interviews,
    });
  } catch (error) {
    console.error("getJobInterviews error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch job interviews",
      error: error.message,
    });
  }
};

const getInterviewById = async (req, res) => {
  try {
    const recruiterId = req.user?._id || req.user?.id;
    const { id } = req.params;

    const interview = await Interview.findOne({
      _id: id,
      recruiter: recruiterId,
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
      });
    }

    return res.status(200).json({
      success: true,
      interview,
    });
  } catch (error) {
    console.error("getInterviewById error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch interview",
      error: error.message,
    });
  }
};

const updateInterview = async (req, res) => {
  try {
    const recruiterId = req.user?._id || req.user?.id;
    const { id } = req.params;

    const interview = await Interview.findOne({
      _id: id,
      recruiter: recruiterId,
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
      });
    }

    const fields = [
      "jobId",
      "applicationId",
      "applicantId",
      "candidateName",
      "candidateEmail",
      "candidatePhone",
      "jobTitle",
      "date",
      "time",
      "mode",
      "round",
      "status",
      "meetingLink",
      "location",
      "notes",
    ];

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        interview[field] = req.body[field];
      }
    });

    if (interview.mode === "Online") {
      interview.location = "";
    } else {
      interview.meetingLink = "";
    }

    await interview.save();

    const {
      job,
      jobTitle,
      companyName,
      recruiterName,
      recruiterEmail,
    } = await getJobAndRecruiterDetails(
      interview.jobId,
      recruiterId,
      interview.jobTitle
    );

    const mailWarning = await sendInterviewEmails({
      recruiterName,
      recruiterEmail,
      candidateName: interview.candidateName,
      candidateEmail: interview.candidateEmail,
      candidatePhone: interview.candidatePhone,
      jobTitle,
      companyName,
      date: interview.date,
      time: interview.time,
      mode: interview.mode,
      round: interview.round,
      meetingLink: interview.meetingLink,
      location: interview.location,
      notes: interview.notes,
      status: interview.status || "Rescheduled",
    });

    return res.status(200).json({
      success: true,
      message: mailWarning || "Interview updated successfully and email sent",
      interview,
      mailWarning,
    });
  } catch (error) {
    console.error("updateInterview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update interview",
      error: error.message,
    });
  }
};

const deleteInterview = async (req, res) => {
  try {
    const recruiterId = req.user?._id || req.user?.id;
    const { id } = req.params;

    const interview = await Interview.findOneAndDelete({
      _id: id,
      recruiter: recruiterId,
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Interview deleted successfully",
    });
  } catch (error) {
    console.error("deleteInterview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete interview",
      error: error.message,
    });
  }
};

module.exports = {
  createInterview,
  getRecruiterInterviews,
  getJobInterviews,
  getInterviewById,
  updateInterview,
  deleteInterview,
};