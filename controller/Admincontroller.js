import { registerschema, loginschema } from "../Config.js/Zod.js";
import { redisClient } from "../index.js";
import trycatch from "../middleware/trycatch.js";
import bcrypt from "bcrypt";
import User from "../models/usermodel.js";
import crypto from "crypto";
import sendMail from "../Config.js/SendMail.js";
import { getOtpHtml } from "../Config.js/getOtpHtml.js";
import { generateToken } from "../Config.js/generateToken.js";
import admin from "../models/Admin.model.js";
import Admin from "../models/Admin.model.js";

export const adminLogin = async (req, res) => {
  const { email, password } = req.body;

  console.log("LOGIN REQUEST:", email, password);

  const admin = await Admin.findOne({ email });
  console.log("ADMIN FROM DB:", admin);

  if (!admin) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const isMatch = await bcrypt.compare(password, admin.password);
  console.log("PASSWORD MATCH:", isMatch);

  if (!isMatch) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: admin._id, role: "admin" },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

  res.json({ success: true, token });
};






import jwt from "jsonwebtoken";

const adminAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "admin") {
      return res.status(403).json({ message: "Forbidden" });
    }

    req.admin = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: "Invalid token" });
  }
};

export default adminAuth;

