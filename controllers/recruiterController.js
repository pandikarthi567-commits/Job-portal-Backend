const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const Recruiter = require("../models/Recruiter");
const EmailOtp = require("../models/EmailOtp");
const {
  PLAN_CONFIG,
  normalizePlanKey,
  applyPlanToRecruiter,
} = require("../utils/planAccess");
const { validateRecruiterEmail } = require("../utils/recruiterEmailValidation");

const sanitizeRecruiter = async (recruiterId) => {
  return Recruiter.findById(recruiterId).select("-password");
};

const validatePincode = (pincode = "") => /^\d{6}$/.test(String(pincode).trim());

const validatePassword = (password = "") => {
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter";
  }
  if (!/\d/.test(password)) {
    return "Password must include at least one number";
  }
  return "";
};

/* ================= REGISTER ================= */

exports.registerRecruiter = async (req, res) => {
  try {
    const {
      accountType,
      fullName,
      email,
      password,
      hiringFor,
      companyName,
      industry,
      employeesRange,
      designation,
      pincode,
      companyAddress,
    } = req.body;

    if (
      !accountType ||
      !fullName ||
      !email ||
      !password ||
      !hiringFor ||
      !companyName ||
      !industry ||
      !employeesRange ||
      !designation ||
      !pincode ||
      !companyAddress
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const trimmedAccountType = String(accountType).trim();
    const trimmedFullName = String(fullName).trim();
    const normalizedEmail = String(email).trim().toLowerCase();
    const trimmedHiringFor = String(hiringFor).trim();
    const trimmedCompanyName = String(companyName).trim();
    const trimmedIndustry = String(industry).trim();
    const trimmedEmployeesRange = String(employeesRange).trim();
    const trimmedDesignation = String(designation).trim();
    const trimmedPincode = String(pincode).trim();
    const trimmedCompanyAddress = String(companyAddress).trim();

    if (!["company/business", "individual/proprietor"].includes(trimmedAccountType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type",
      });
    }

    const emailError = validateRecruiterEmail(
      normalizedEmail,
      trimmedAccountType
    );
    if (emailError) {
      return res.status(400).json({
        success: false,
        message: emailError,
      });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    if (!["your company", "a consultancy"].includes(trimmedHiringFor)) {
      return res.status(400).json({
        success: false,
        message: "Invalid hiring type",
      });
    }

    if (!validatePincode(trimmedPincode)) {
      return res.status(400).json({
        success: false,
        message: "Enter valid 6 digit pincode",
      });
    }

    const existingRecruiter = await Recruiter.findOne({
      email: normalizedEmail,
    });

    if (existingRecruiter) {
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }

    const verifiedOtp = await EmailOtp.findOne({
      email: normalizedEmail,
      verified: true,
    });

    if (!verifiedOtp) {
      return res.status(400).json({
        success: false,
        message: "Email is not verified",
      });
    }

    const recruiter = new Recruiter({
      accountType: trimmedAccountType,
      fullName: trimmedFullName,
      email: normalizedEmail,
      password,
      hiringFor: trimmedHiringFor,
      companyName: trimmedCompanyName,
      industry: trimmedIndustry,
      employeesRange: trimmedEmployeesRange,
      designation: trimmedDesignation,
      pincode: trimmedPincode,
      companyAddress: trimmedCompanyAddress,
    });

    applyPlanToRecruiter(recruiter, "free");

    await recruiter.save();
    await EmailOtp.findOneAndDelete({ email: normalizedEmail });

    const token = jwt.sign(
      { id: recruiter._id, role: "recruiter" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const recruiterData = await sanitizeRecruiter(recruiter._id);

    return res.status(201).json({
      success: true,
      message: "Recruiter registered successfully",
      token,
      recruiter: recruiterData,
    });
  } catch (error) {
    console.error("registerRecruiter error:", error);

    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

/* ================= LOGIN ================= */

exports.loginRecruiter = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const recruiter = await Recruiter.findOne({ email: normalizedEmail });

    if (!recruiter) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isMatch = await recruiter.comparePassword(password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      { id: recruiter._id, role: "recruiter" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const recruiterData = await sanitizeRecruiter(recruiter._id);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      recruiter: recruiterData,
    });
  } catch (error) {
    console.error("loginRecruiter error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

/* ================= PROFILE ================= */

exports.getProfile = async (req, res) => {
  try {
    const recruiter = await Recruiter.findById(req.user._id).select("-password");

    if (!recruiter) {
      return res.status(404).json({
        success: false,
        message: "Recruiter not found",
      });
    }

    return res.status(200).json({
      success: true,
      recruiter,
    });
  } catch (error) {
    console.error("getProfile error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const allowedFields = [
      "fullName",
      "companyName",
      "designation",
      "employeesRange",
      "pincode",
      "companyAddress",
      "industry",
      "hiringFor",
      "accountType",
    ];

    const updateData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined && req.body[field] !== "") {
        updateData[field] =
          typeof req.body[field] === "string"
            ? req.body[field].trim()
            : req.body[field];
      }
    });

    if (
      updateData.accountType &&
      !["company/business", "individual/proprietor"].includes(updateData.accountType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type",
      });
    }

    if (
      updateData.hiringFor &&
      !["your company", "a consultancy"].includes(updateData.hiringFor)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid hiring type",
      });
    }

    if (updateData.pincode && !validatePincode(updateData.pincode)) {
      return res.status(400).json({
        success: false,
        message: "Enter valid 6 digit pincode",
      });
    }

    if (req.file) {
      updateData.logo = `/uploads/logos/${req.file.filename}`;
    }

    const recruiter = await Recruiter.findByIdAndUpdate(
      req.user._id,
      { $set: updateData },
      {
        new: true,
        runValidators: true,
      }
    ).select("-password");

    if (!recruiter) {
      return res.status(404).json({
        success: false,
        message: "Recruiter not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      recruiter,
    });
  } catch (error) {
    console.error("updateProfile error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

/* ================= PLAN APIs ================= */

exports.getRecruiterPlans = async (req, res) => {
  try {
    const plans = Object.values(PLAN_CONFIG).map((plan) => ({
      name: plan.name,
      key: plan.key,
      price: plan.price,
      locations: plan.locationLimit,
      applicants:
        plan.applicantsLimit === Infinity ? "Unlimited" : plan.applicantsLimit,
      contact: plan.canViewContacts ? "Yes" : "No",
      aiScore: plan.canViewAiScore ? "Yes" : "No",
      aiDescription: plan.canUseAiDescription ? "Yes" : "No",
    }));

    return res.status(200).json({
      success: true,
      plans,
    });
  } catch (error) {
    console.error("getRecruiterPlans error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch plans",
      error: error.message,
    });
  }
};

exports.upgradeRecruiterPlan = async (req, res) => {
  try {
    const { planKey } = req.body;

    const normalizedKey = normalizePlanKey(planKey);

    if (!PLAN_CONFIG[normalizedKey]) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan key",
      });
    }

    const recruiter = await Recruiter.findById(req.user._id);

    if (!recruiter) {
      return res.status(404).json({
        success: false,
        message: "Recruiter not found",
      });
    }

    applyPlanToRecruiter(recruiter, normalizedKey);
    await recruiter.save();

    const recruiterData = await sanitizeRecruiter(recruiter._id);

    return res.status(200).json({
      success: true,
      message: `${recruiter.planName} plan activated successfully`,
      recruiter: recruiterData,
    });
  } catch (error) {
    console.error("upgradeRecruiterPlan error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to upgrade plan",
      error: error.message,
    });
  }
};

/* ================= COMPANIES ================= */

exports.getCompanies = async (req, res) => {
  try {
    const companies = await Recruiter.find({})
      .select(
        "_id companyName logo industry employeesRange rating reviews companyAddress pincode fullName designation email accountType hiringFor planKey planName createdAt updatedAt"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      companies,
    });
  } catch (error) {
    console.error("getCompanies error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching companies",
      error: error.message,
    });
  }
};

exports.getCompanyById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid company ID",
      });
    }

    const company = await Recruiter.findById(id).select(
      "_id companyName logo industry employeesRange rating reviews companyAddress pincode fullName designation email accountType hiringFor planKey planName createdAt updatedAt"
    );

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found",
      });
    }

    return res.status(200).json({
      success: true,
      company,
    });
  } catch (error) {
    console.error("getCompanyById error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching company details",
      error: error.message,
    });
  }
};

exports.getIndustries = async (req, res) => {
  try {
    const industries = await Recruiter.aggregate([
      {
        $match: {
          industry: { $exists: true, $ne: "" },
        },
      },
      {
        $group: {
          _id: "$industry",
          count: { $sum: 1 },
        },
      },
      {
        $sort: { count: -1, _id: 1 },
      },
    ]);

    const formatted = industries.map((item) => ({
      industry: item._id,
      count: item.count,
    }));

    return res.status(200).json({
      success: true,
      industries: formatted,
    });
  } catch (error) {
    console.error("getIndustries error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching industries",
      error: error.message,
    });
  }
};

exports.getCompaniesByIndustry = async (req, res) => {
  try {
    const { industry } = req.query;

    if (!industry || !industry.trim()) {
      return res.status(400).json({
        success: false,
        message: "Industry required",
      });
    }

    const escapedIndustry = industry
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const companies = await Recruiter.find({
      industry: { $regex: new RegExp(`^${escapedIndustry}$`, "i") },
    })
      .select(
        "_id companyName logo industry employeesRange rating reviews companyAddress pincode fullName designation email accountType hiringFor planKey planName createdAt updatedAt"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      companies,
    });
  } catch (error) {
    console.error("getCompaniesByIndustry error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching companies",
      error: error.message,
    });
  }
};