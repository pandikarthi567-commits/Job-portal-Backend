const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");

const PYTHON_MATCHER_URL =
  process.env.PYTHON_MATCHER_URL || "http://127.0.0.1:8000/match";

const client = axios.create({
  timeout: 20000,
  maxContentLength: Infinity,
  maxBodyLength: Infinity,
});

/**
 * Call Python Resume Screening service with resume file path or stream and job description.
 * @param {string|Stream|Buffer} resumeInput - File path on disk, or stream/text
 * @param {string} jobDescription - Full text of the job description
 * @returns {Promise<Object>} Screening analysis object
 */
const matchResume = async (resumeInput, jobDescription) => {
  try {
    if (!resumeInput || !jobDescription) {
      return {
        match_score: 0,
        result: "Rejected",
        matched_skills: [],
        missing_skills: [],
        similarity_score: 0,
        skills_score: 0,
      };
    }

    // If resumeInput is a string path to an existing file
    if (typeof resumeInput === "string" && fs.existsSync(resumeInput)) {
      const form = new FormData();
      form.append("resume", fs.createReadStream(resumeInput), {
        filename: path.basename(resumeInput),
      });
      form.append("job", jobDescription);

      const res = await client.post(PYTHON_MATCHER_URL, form, {
        headers: form.getHeaders(),
      });

      return {
        match_score: Number(res.data?.match_score || 0),
        result: res.data?.result || "Rejected",
        matched_skills: res.data?.matched_skills || [],
        missing_skills: res.data?.missing_skills || [],
        skills_score: Number(res.data?.skills_score || res.data?.skill_score || 0),
        similarity_score: Number(res.data?.similarity_score || 0),
      };
    }

    // If resumeInput is text directly
    const res = await client.post(
      PYTHON_MATCHER_URL,
      {
        resume: String(resumeInput),
        job: String(jobDescription),
      },
      {
        headers: { "Content-Type": "application/json" },
      }
    );

    return {
      match_score: Number(res.data?.match_score || 0),
      result: res.data?.result || "Rejected",
      matched_skills: res.data?.matched_skills || [],
      missing_skills: res.data?.missing_skills || [],
      skills_score: Number(res.data?.skills_score || res.data?.skill_score || 0),
      similarity_score: Number(res.data?.similarity_score || 0),
    };
  } catch (error) {
    console.error(
      "aiService matchResume error:",
      error.response?.data || error.message
    );
    return {
      match_score: 0,
      result: "Rejected",
      matched_skills: [],
      missing_skills: [],
      similarity_score: 0,
      skills_score: 0,
      error: error.message,
    };
  }
};

module.exports = {
  matchResume,
  PYTHON_MATCHER_URL,
};
