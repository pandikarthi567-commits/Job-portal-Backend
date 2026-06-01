const jwt = require("jsonwebtoken");
const Recruiter = require("../models/Recruiter");

const protectRecruiter = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";

    const token = authHeader.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No token provided",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const recruiterId = decoded.id || decoded._id;

    if (!recruiterId) {
      return res.status(401).json({
        success: false,
        message: "Invalid token payload",
      });
    }

    const recruiter = await Recruiter.findById(recruiterId).select("-password");

    if (!recruiter) {
      return res.status(401).json({
        success: false,
        message: "Recruiter not found",
      });
    }

    req.user = recruiter;
    next();
  } catch (error) {
    console.error("recruiterAuth error:", error);

    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }
};

module.exports = protectRecruiter;