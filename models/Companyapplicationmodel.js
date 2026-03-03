import mongoose from "mongoose";

const companyApplicationSchema = new mongoose.Schema(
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
      required: true // Hashed password stored here temporarily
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
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },
    approvedAt: {
      type: Date
    },
    rejectedAt: {
      type: Date
    },
    rejectionReason: {
      type: String
    }
  },
  { timestamps: true }
);

export default mongoose.model("CompanyApplication", companyApplicationSchema);