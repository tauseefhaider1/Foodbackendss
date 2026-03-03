////////////////////////////////////////////////////
// 🔐 ADMIN LOGIN CONTROLLER
////////////////////////////////////////////////////

import AdminModel from "../models/Admin.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

////////////////////////////////////////////////////
// 📌 Admin Login Function
////////////////////////////////////////////////////
export const adminLogin = trycatch(async (req, res) => {

  ////////////////////////////////////////////////////
  // 1️⃣ Validate Request Body
  ////////////////////////////////////////////////////
  const validation = adminLoginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid input data",
    });
  }

  ////////////////////////////////////////////////////
  // 2️⃣ Extract Email & Password
  ////////////////////////////////////////////////////
  const { email, password } = validation.data;

  ////////////////////////////////////////////////////
  // 3️⃣ Check If Admin Exists
  ////////////////////////////////////////////////////
  const existingAdmin = await AdminModel
    .findOne({ email })
    .select("+password");

  if (!existingAdmin) {
    return res.status(400).json({
      success: false,
      message: "Invalid credentials",
    });
  }

  ////////////////////////////////////////////////////
  // 4️⃣ Compare Password
  ////////////////////////////////////////////////////
  const isMatch = await bcrypt.compare(
    password,
    existingAdmin.password
  );

  if (!isMatch) {
    return res.status(400).json({
      success: false,
      message: "Invalid credentials",
    });
  }

  ////////////////////////////////////////////////////
  // 5️⃣ Generate JWT Token
  ////////////////////////////////////////////////////
  const token = jwt.sign(
    {
      id: existingAdmin._id,
      role: "admin",
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  ////////////////////////////////////////////////////
  // 6️⃣ Send Response
  ////////////////////////////////////////////////////
  res.status(200).json({
    success: true,
    token,
  });
});
