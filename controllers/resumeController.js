const mongoose = require("mongoose");
const PDFDocument = require("pdfkit");
const { Resume, allowedTemplateIds } = require("../models/Resume");

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const getDefaultResumeData = (templateId, isBlank) => {
  const baseData = {
    personalInfo: {
      fullName: "",
      jobTitle: "",
      email: "",
      phone: "",
      location: "",
      summary: "",
      linkedin: "",
      github: "",
      portfolio: "",
    },
    education: [],
    experience: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
  };

  if (isBlank || templateId === "blank") {
    return baseData;
  }

  return {
    ...baseData,
    personalInfo: {
      ...baseData.personalInfo,
      fullName: "Your Name",
      jobTitle: "Your Job Title",
      email: "yourmail@example.com",
      phone: "+91 9876543210",
      location: "Your City",
      summary: "Write a short professional summary here.",
    },
    education: [
      {
        institution: "Your College / University",
        degree: "Degree Name",
        fieldOfStudy: "Field of Study",
        startDate: "2021",
        endDate: "2025",
        description: "",
        location: "",
        score: "",
      },
    ],
    experience: [],
    skills: ["Communication", "Problem Solving", "Teamwork"],
    projects: [],
    certifications: [],
    languages: ["English"],
  };
};

const sanitizeStringArray = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean);
};

const sanitizeEducation = (education) => {
  if (!Array.isArray(education)) return [];
  return education.map((item) => ({
    institution: String(item?.institution || "").trim(),
    degree: String(item?.degree || "").trim(),
    fieldOfStudy: String(item?.fieldOfStudy || "").trim(),
    startDate: String(item?.startDate || "").trim(),
    endDate: String(item?.endDate || "").trim(),
    description: String(item?.description || "").trim(),
    location: String(item?.location || "").trim(),
    score: String(item?.score || "").trim(),
  }));
};

const sanitizeExperience = (experience) => {
  if (!Array.isArray(experience)) return [];
  return experience.map((item) => ({
    company: String(item?.company || "").trim(),
    role: String(item?.role || "").trim(),
    startDate: String(item?.startDate || "").trim(),
    endDate: String(item?.endDate || "").trim(),
    description: String(item?.description || "").trim(),
    location: String(item?.location || "").trim(),
  }));
};

const sanitizeProjects = (projects) => {
  if (!Array.isArray(projects)) return [];
  return projects.map((item) => ({
    title: String(item?.title || "").trim(),
    techStack: String(item?.techStack || "").trim(),
    description: String(item?.description || "").trim(),
    link: String(item?.link || "").trim(),
  }));
};

const sanitizePersonalInfo = (personalInfo = {}) => ({
  fullName: String(personalInfo?.fullName || "").trim(),
  jobTitle: String(personalInfo?.jobTitle || "").trim(),
  email: String(personalInfo?.email || "").trim(),
  phone: String(personalInfo?.phone || "").trim(),
  location: String(personalInfo?.location || "").trim(),
  summary: String(personalInfo?.summary || "").trim(),
  linkedin: String(personalInfo?.linkedin || "").trim(),
  github: String(personalInfo?.github || "").trim(),
  portfolio: String(personalInfo?.portfolio || "").trim(),
});

const filterAllowedUpdateFields = (body = {}) => {
  const payload = {};

  if (body.title !== undefined) {
    payload.title = String(body.title || "").trim() || "Untitled Resume";
  }

  if (body.personalInfo !== undefined) {
    payload.personalInfo = sanitizePersonalInfo(body.personalInfo);
  }

  if (body.education !== undefined) {
    payload.education = sanitizeEducation(body.education);
  }

  if (body.experience !== undefined) {
    payload.experience = sanitizeExperience(body.experience);
  }

  if (body.skills !== undefined) {
    payload.skills = sanitizeStringArray(body.skills);
  }

  if (body.projects !== undefined) {
    payload.projects = sanitizeProjects(body.projects);
  }

  if (body.certifications !== undefined) {
    payload.certifications = sanitizeStringArray(body.certifications);
  }

  if (body.languages !== undefined) {
    payload.languages = sanitizeStringArray(body.languages);
  }

  return payload;
};

exports.createResume = async (req, res) => {
  try {
    const { title, templateId, isBlank } = req.body;

    if (!req.user || !req.user._id) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    if (!templateId) {
      return res.status(400).json({
        success: false,
        message: "templateId is required",
      });
    }

    if (!allowedTemplateIds.includes(templateId)) {
      return res.status(400).json({
        success: false,
        message: `Invalid templateId: ${templateId}`,
      });
    }

    const defaultData = getDefaultResumeData(templateId, isBlank);

    const resume = await Resume.create({
      user: req.user._id,
      title: String(title || "").trim() || "Untitled Resume",
      templateId,
      isBlank: !!isBlank,
      ...defaultData,
    });

    return res.status(201).json({
      success: true,
      message: "Resume created successfully",
      resume,
    });
  } catch (error) {
    console.error("createResume error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create resume",
    });
  }
};

exports.getAllResumes = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const resumes = await Resume.find({ user: req.user._id }).sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      resumes,
    });
  } catch (error) {
    console.error("getAllResumes error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch resumes",
    });
  }
};

exports.getResumeById = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
    }

    const resume = await Resume.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
      });
    }

    return res.status(200).json({
      success: true,
      resume,
    });
  } catch (error) {
    console.error("getResumeById error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch resume",
    });
  }
};

exports.updateResume = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
    }

    const existingResume = await Resume.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!existingResume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
      });
    }

    // IMPORTANT:
    // Normal update does NOT allow templateId or isBlank changes.
    // User can only update resume content.
    const updatePayload = filterAllowedUpdateFields(req.body);

    const resume = await Resume.findByIdAndUpdate(id, updatePayload, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      message: "Resume updated successfully",
      resume,
    });
  } catch (error) {
    console.error("updateResume error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update resume",
    });
  }
};

exports.changeResumeTemplate = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    const { id } = req.params;
    const { templateId } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
    }

    if (!templateId) {
      return res.status(400).json({
        success: false,
        message: "templateId is required",
      });
    }

    if (!allowedTemplateIds.includes(templateId)) {
      return res.status(400).json({
        success: false,
        message: `Invalid templateId: ${templateId}`,
      });
    }

    const resume = await Resume.findOneAndUpdate(
      { _id: id, user: req.user._id },
      {
        templateId,
        isBlank: templateId === "blank",
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Template changed successfully",
      resume,
    });
  } catch (error) {
    console.error("changeResumeTemplate error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to change template",
    });
  }
};

exports.deleteResume = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
    }

    const resume = await Resume.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Resume deleted successfully",
    });
  } catch (error) {
    console.error("deleteResume error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete resume",
    });
  }
};

exports.duplicateResume = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
    }

    const existingResume = await Resume.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!existingResume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
      });
    }

    const duplicatedResume = await Resume.create({
      user: existingResume.user,
      title: `${existingResume.title} Copy`,
      templateId: existingResume.templateId,
      isBlank: existingResume.isBlank,
      personalInfo: existingResume.personalInfo,
      education: existingResume.education,
      experience: existingResume.experience,
      skills: existingResume.skills,
      projects: existingResume.projects,
      certifications: existingResume.certifications,
      languages: existingResume.languages,
    });

    return res.status(201).json({
      success: true,
      message: "Resume duplicated successfully",
      resume: duplicatedResume,
    });
  } catch (error) {
    console.error("duplicateResume error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to duplicate resume",
    });
  }
};

exports.generateResumePdf = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resume ID",
      });
    }

    const resume = await Resume.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
      });
    }

    const fileName = `${(resume.title || "resume")
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .toLowerCase()}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);

    const doc = new PDFDocument({
      size: "A4",
      margin: 50,
    });

    doc.pipe(res);

    const personalInfo = resume.personalInfo || {};
    const education = Array.isArray(resume.education) ? resume.education : [];
    const experience = Array.isArray(resume.experience) ? resume.experience : [];
    const skills = Array.isArray(resume.skills) ? resume.skills : [];
    const projects = Array.isArray(resume.projects) ? resume.projects : [];
    const certifications = Array.isArray(resume.certifications)
      ? resume.certifications
      : [];
    const languages = Array.isArray(resume.languages) ? resume.languages : [];

    const addSectionTitle = (title) => {
      doc.moveDown(0.8);
      doc.font("Helvetica-Bold").fontSize(14).fillColor("#0f172a").text(title);
      doc
        .moveTo(50, doc.y + 4)
        .lineTo(545, doc.y + 4)
        .strokeColor("#cbd5e1")
        .stroke();
      doc.moveDown(0.6);
      doc.fillColor("#000000");
    };

    doc
      .font("Helvetica-Bold")
      .fontSize(22)
      .text(personalInfo.fullName || "Your Name", { align: "center" });

    doc
      .moveDown(0.3)
      .font("Helvetica")
      .fontSize(12)
      .text(personalInfo.jobTitle || "Job Title", { align: "center" });

    const contactLine = [
      personalInfo.email,
      personalInfo.phone,
      personalInfo.location,
    ]
      .filter(Boolean)
      .join(" | ");

    if (contactLine) {
      doc.moveDown(0.3).fontSize(10).text(contactLine, { align: "center" });
    }

    const linksLine = [
      personalInfo.linkedin,
      personalInfo.github,
      personalInfo.portfolio,
    ]
      .filter(Boolean)
      .join(" | ");

    if (linksLine) {
      doc.moveDown(0.2).fontSize(10).text(linksLine, { align: "center" });
    }

    if (personalInfo.summary) {
      addSectionTitle("Professional Summary");
      doc.font("Helvetica").fontSize(11).text(personalInfo.summary, {
        align: "left",
      });
    }

    if (skills.length > 0) {
      addSectionTitle("Skills");
      doc.font("Helvetica").fontSize(11).text(skills.join(", "));
    }

    if (experience.length > 0) {
      addSectionTitle("Experience");
      experience.forEach((exp) => {
        doc
          .font("Helvetica-Bold")
          .fontSize(12)
          .text(`${exp.role || "Role"}${exp.company ? ` - ${exp.company}` : ""}`);

        const expMeta = [exp.startDate, exp.endDate].filter(Boolean).join(" to ");
        if (expMeta) {
          doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#475569")
            .text(expMeta);
        }

        if (exp.location) {
          doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#475569")
            .text(exp.location);
        }

        doc.fillColor("#000000");

        if (exp.description) {
          doc.moveDown(0.2).fontSize(11).text(exp.description);
        }

        doc.moveDown(0.6);
      });
    }

    if (education.length > 0) {
      addSectionTitle("Education");
      education.forEach((edu) => {
        doc
          .font("Helvetica-Bold")
          .fontSize(12)
          .text(
            `${edu.degree || "Degree"}${
              edu.fieldOfStudy ? ` - ${edu.fieldOfStudy}` : ""
            }`
          );

        const institutionLine = [edu.institution, edu.location]
          .filter(Boolean)
          .join(", ");

        if (institutionLine) {
          doc.font("Helvetica").fontSize(11).text(institutionLine);
        }

        const eduMeta = [edu.startDate, edu.endDate].filter(Boolean).join(" to ");
        if (eduMeta) {
          doc
            .fontSize(10)
            .fillColor("#475569")
            .text(eduMeta);
        }

        if (edu.score) {
          doc
            .fontSize(10)
            .fillColor("#475569")
            .text(`Score: ${edu.score}`);
        }

        doc.fillColor("#000000");

        if (edu.description) {
          doc.moveDown(0.2).fontSize(11).text(edu.description);
        }

        doc.moveDown(0.6);
      });
    }

    if (projects.length > 0) {
      addSectionTitle("Projects");
      projects.forEach((project) => {
        doc
          .font("Helvetica-Bold")
          .fontSize(12)
          .text(project.title || "Project Title");

        if (project.techStack) {
          doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#475569")
            .text(`Tech Stack: ${project.techStack}`);
        }

        doc.fillColor("#000000");

        if (project.description) {
          doc.moveDown(0.2).fontSize(11).text(project.description);
        }

        if (project.link) {
          doc
            .moveDown(0.2)
            .fillColor("#2563eb")
            .fontSize(10)
            .text(project.link, {
              link: project.link,
              underline: true,
            });
          doc.fillColor("#000000");
        }

        doc.moveDown(0.6);
      });
    }

    if (certifications.length > 0) {
      addSectionTitle("Certifications");
      certifications.forEach((cert) => {
        doc.font("Helvetica").fontSize(11).text(`• ${cert}`);
      });
    }

    if (languages.length > 0) {
      addSectionTitle("Languages");
      doc.font("Helvetica").fontSize(11).text(languages.join(", "));
    }

    doc.end();
  } catch (error) {
    console.error("generateResumePdf error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to generate PDF",
    });
  }
};