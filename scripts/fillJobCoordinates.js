const mongoose = require("mongoose");
const Job = require("../models/Job");
const geocodeLocation = require("../utils/geocodeLocation");

const MONGO_URI = process.env.MONGO_URI || "your_mongodb_connection_string";

const run = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("MongoDB connected");

    const jobs = await Job.find({
      location: { $exists: true, $ne: "" },
      $or: [
        { latitude: null },
        { longitude: null },
        { latitude: { $exists: false } },
        { longitude: { $exists: false } },
      ],
    });

    console.log(`Found ${jobs.length} jobs to update`);

    for (const job of jobs) {
      const geo = await geocodeLocation(job.location);

      job.latitude = geo.latitude;
      job.longitude = geo.longitude;
      job.locationCoordinates = {
        latitude: geo.latitude,
        longitude: geo.longitude,
      };

      await job.save();

      console.log(`Updated: ${job.title} -> ${job.location}`);
    }

    console.log("Done");
    process.exit(0);
  } catch (error) {
    console.error("Migration error:", error);
    process.exit(1);
  }
};

run();