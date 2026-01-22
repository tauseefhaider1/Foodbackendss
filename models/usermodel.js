import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    unique: true, // recommended for auth
  },
  phone: {
    type: String, // phone numbers should be string
    required: true,
    trim: true,
  },
  password: {
    type: String, // store hashed password
    required: true,
    trim: true,
  },
  confirmPassword: {
    type: String, // store hashed password or remove in DB after validation
    required: true,
    trim: true,
  },
  role: {
    type: String,
    required: true,
    trim: true,
    enum: ["admin", "user"],
    default: "user",
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, { timestamps: true }); // optional: adds createdAt & updatedAt

const user = mongoose.model("User", userSchema);
export default user;
