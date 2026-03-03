// models/Job.js
import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    jobTitle: { 
      type: String, 
      required: true 
    },
    company: { 
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true 
    },
    companyName: { 
      type: String, 
      required: true 
    },
    location: { 
      type: String, 
      required: true 
    },
    salary: { 
      type: String, 
      required: true 
    },
    jobType: {
      type: String,
      enum: ["Full Time", "Part Time", "Remote", "Internship", "Contract"],
      default: "Full Time",
    },
    description: { 
      type: String, 
      required: true 
    },
    responsibilities: [String],
    requirements: [String],
    companyInfo: String,
    status: {
      type: String,
      enum: ["active", "closed"],
      default: "active"
    }
  },
  { 
    timestamps: true 
  }
);

// Add index for search
jobSchema.index({ 
  jobTitle: "text", 
  location: "text", 
  description: "text" 
});

export default mongoose.model("Job", jobSchema);