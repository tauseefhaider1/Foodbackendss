import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 50,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false,
    },

    // Authorization role (admin/user) - KEEP THIS
    role: {
      type: String,
      enum: ["admin", "user"],
      default: "user",
    },

    // NEW: Professional title/profession (e.g., "Web Developer")
    profession: {
      type: String,
      trim: true,
      default: "",
    },

    // NEW: Skills array
    skills: [{
      type: String,
      trim: true,
    }],

    // NEW: Bio/About section
    bio: {
      type: String,
      maxlength: 500,
      default: "",
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    avatar: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);
export default User;