// models/Application.js
import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema({
  job: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Job",
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Company",
    required: true
  },
 resume: {
  filename: String,
  path: String,
  originalName: String,
  size: Number,
  mimetype: String
},
  coverLetter: {
    type: String,
    maxLength: 2000
  },
  status: {
    type: String,
    enum: ["pending", "reviewed", "shortlisted", "rejected", "hired"],
    default: "pending"
  },
  appliedAt: {
    type: Date,
    default: Date.now
  }
});

// Ensure one user can apply only once per job
applicationSchema.index({ job: 1, user: 1 }, { unique: true });

export default mongoose.model("Application", applicationSchema);