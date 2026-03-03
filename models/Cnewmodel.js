import mongoose from "mongoose";

const companySchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: [true, "Company name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email format"],
      index: true
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 8,
      select: false
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 20
    },

    website: {
      type: String,
      trim: true,
      default: null
    },

    description: {
      type: String,
      maxlength: 1000,
      trim: true
    },

    logo: {
      type: String, // store cloudinary URL later
      default: null
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true
    },

    isEmailVerified: {
      type: Boolean,
      default: false
    },

    verifyToken: {
      type: String,
      select: false
    },

    verifyTokenExpiry: {
      type: Date,
      select: false
    },

    rejectedReason: {
      type: String,
      default: null
    }

  },
  { timestamps: true }
);

export default mongoose.model("Company", companySchema);
