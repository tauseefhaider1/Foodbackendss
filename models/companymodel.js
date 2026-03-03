// models/companymodel.js
import mongoose from "mongoose";

const companySchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    password: {
      type: String,
      required: true
    },
    phone: {
      type: String,
      required: true
    },
    website: {
      type: String,
      trim: true
    },
    description: {
      type: String,
      required: true
    },
    industry: {
      type: String,
      required: true,
      enum: ["technology", "healthcare", "finance", "education", "retail", "other"]
    },
    companySize: {
      type: String,
      required: true,
      enum: ["1-10", "11-50", "51-200", "201-500", "501+"]
    },
    address: {
      type: String,
      required: true
    },
    logo: {
      type: String,
      default: null
    },
    // ✅ ONE status field for everything
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },
    isVerified: {
      type: Boolean,
      default: false
    },
    approvedAt: {
      type: Date
    },
    rejectedAt: {
      type: Date
    },
    rejectionReason: {
      type: String
    },
    role: {
      type: String,
      default: "company",
      enum: ["company"]
    }
  },
  { timestamps: true }
);

export default mongoose.model("Company", companySchema);