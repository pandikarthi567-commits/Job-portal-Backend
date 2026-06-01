const Profile = require("../models/Profile");
const geocodeLocation = require("../utils/geocodeLocation");

exports.getMyProfile = async (req, res) => {
  try {
    const profile = await Profile.findOne({ user: req.user.id });

    return res.status(200).json({
      success: true,
      profile: profile || null,
    });
  } catch (error) {
    console.error("GET PROFILE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
    });
  }
};

exports.upsertMyProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      name,
      email,
      mobile,
      location,
      dob,
      gender,
      languages,
      profileSummary,
      skills,
      preferences,
      education,
      internships,
      projects,
      employments,
      competitiveExams,
      achievements,
      profileImage,
      resume,
    } = req.body;

    let latitude = null;
    let longitude = null;

    if (location && String(location).trim()) {
      const geo = await geocodeLocation(location);
      latitude = geo.latitude;
      longitude = geo.longitude;
    }

    const updatedProfile = await Profile.findOneAndUpdate(
      { user: userId },
      {
        $set: {
          name: name || "",
          email: String(email || "").trim().toLowerCase(),
          mobile: mobile || "",
          location: location || "",
          latitude,
          longitude,
          locationCoordinates: {
            latitude,
            longitude,
          },
          dob: dob || "",
          gender: gender || "",
          languages: Array.isArray(languages) ? languages : [],
          profileSummary: profileSummary || "",
          skills: Array.isArray(skills) ? skills : [],
          preferences:
            preferences && typeof preferences === "object"
              ? {
                  types: Array.isArray(preferences.types)
                    ? preferences.types
                    : [],
                  availability: preferences.availability || "",
                  locations: Array.isArray(preferences.locations)
                    ? preferences.locations
                    : [],
                }
              : {
                  types: [],
                  availability: "",
                  locations: [],
                },
          education: Array.isArray(education) ? education : [],
          internships: Array.isArray(internships) ? internships : [],
          projects: Array.isArray(projects) ? projects : [],
          employments: Array.isArray(employments) ? employments : [],
          competitiveExams: Array.isArray(competitiveExams)
            ? competitiveExams
            : [],
          achievements: Array.isArray(achievements) ? achievements : [],
          profileImage:
            profileImage && typeof profileImage === "object"
              ? profileImage
              : { url: "", public_id: "" },
          resume:
            resume && typeof resume === "object"
              ? {
                  name: resume.name || "",
                  url: resume.url || "",
                  public_id: resume.public_id || "",
                  uploadedAt: resume.uploadedAt || null,
                }
              : {
                  name: "",
                  url: "",
                  public_id: "",
                  uploadedAt: null,
                },
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Profile saved successfully",
      profile: updatedProfile,
    });
  } catch (error) {
    console.error("UPSERT PROFILE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save profile",
    });
  }
};