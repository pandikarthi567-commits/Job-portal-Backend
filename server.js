const express = require("express");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const session = require("express-session");

// Load environment variables
dotenv.config();

const passport = require("./config/passport");

// Routes
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const jobRoutes = require("./routes/jobRoutes");
const dashboardRoutes = require("./routes/dashboardroutes");
const recruiterRoutes = require("./routes/recruiterRoutes");
const userRoutes = require("./routes/userRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const profileRoutes = require("./routes/profileRoutes");
const searchRoutes = require("./routes/searchRoutes");
const savedJobRoutes = require("./routes/savedJobRoutes");
const otpRoutes = require("./routes/otpRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const interviewRoutes = require("./routes/interviewRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// Fix double-slash URLs (e.g. //api/otp/... → /api/otp/...)
app.use((req, res, next) => {
  if (req.url.startsWith("//")) {
    req.url = req.url.replace(/\/\/+/g, "/");
  }
  next();
});

/* ===========================
   CORS
=========================== */

const allowedOrigins = [
  "http://localhost:5173",
  "https://jobportal-frontend-lac.vercel.app",
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow Postman, mobile apps, etc.
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

/* ===========================
   Middleware
=========================== */

app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf.toString();
    },
  })
);
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "jobportal_session_secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

/* ===========================
   API Routes
=========================== */

app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/recruiter", recruiterRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/saved-jobs", savedJobRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/otp", otpRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/interviews", interviewRoutes);

/* ===========================
   Static Folder
=========================== */

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* ===========================
   Home Route
=========================== */

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Job Portal API is running 🚀",
  });
});

/* ===========================
   404 Route
=========================== */

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

/* ===========================
   Global Error Handler
=========================== */

app.use((err, req, res, next) => {
  console.error(err);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

/* ===========================
   MongoDB Connection
=========================== */

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB Connected");

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB Connection Failed");
    console.error(err.message);
    process.exit(1);
  });
