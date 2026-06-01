const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const LinkedInStrategy = require("passport-linkedin-oauth2").Strategy;
const User = require("../models/User");
const Profile = require("../models/Profile");

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user || false);
  } catch (error) {
    done(error, null);
  }
});

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase() || "";
        const fullName = profile.displayName || "Google User";
        const profilePic = profile.photos?.[0]?.value || "";

        let user = await User.findOne({
          $or: [{ googleId: profile.id }, { email }],
        });

        if (!user) {
          user = await User.create({
            fullName,
            email,
            password: "",
            mobile: "",
            role: "JobSeeker",
            city: "",
            experience: "",
            provider: "google",
            googleId: profile.id,
            profilePic,
          });

          await Profile.create({
            user: user._id,
            personalDetails: {
              name: user.fullName,
              email: user.email,
              mobile: user.mobile || "",
              location: user.city || "",
            },
          });
        } else {
          user.googleId = user.googleId || profile.id;
          user.provider = "google";
          if (!user.fullName) user.fullName = fullName;
          if (!user.profilePic) user.profilePic = profilePic;
          if (!user.email) user.email = email;
          await user.save();
        }

        done(null, user);
      } catch (error) {
        done(error, null);
      }
    }
  )
);

passport.use(
  new LinkedInStrategy(
    {
      clientID: process.env.LINKEDIN_CLIENT_ID,
      clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
      callbackURL: process.env.LINKEDIN_CALLBACK_URL,
      scope: ["openid", "profile", "email"],
      state: true,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase() || "";
        const fullName =
          profile.displayName ||
          `${profile.name?.givenName || ""} ${profile.name?.familyName || ""}`.trim() ||
          "LinkedIn User";
        const profilePic = profile.photos?.[0]?.value || "";

        let user = await User.findOne({
          $or: [{ linkedinId: profile.id }, { email }],
        });

        if (!user) {
          user = await User.create({
            fullName,
            email,
            password: "",
            mobile: "",
            role: "JobSeeker",
            city: "",
            experience: "",
            provider: "linkedin",
            linkedinId: profile.id,
            profilePic,
          });

          await Profile.create({
            user: user._id,
            personalDetails: {
              name: user.fullName,
              email: user.email,
              mobile: user.mobile || "",
              location: user.city || "",
            },
          });
        } else {
          user.linkedinId = user.linkedinId || profile.id;
          user.provider = "linkedin";
          if (!user.fullName) user.fullName = fullName;
          if (!user.profilePic) user.profilePic = profilePic;
          if (!user.email) user.email = email;
          await user.save();
        }

        done(null, user);
      } catch (error) {
        done(error, null);
      }
    }
  )
);

module.exports = passport;