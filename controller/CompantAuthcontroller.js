// controllers/companyAuth.controller.js


import Company from "../models/companymodel.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { redisClient } from "../index.js";
import sendMail from "../Config.js/SendMail.js";
import { generateOtp, hashOtp } from "../utils/generateOtp.js";

/* =====================================================
   COMPANY EMAIL VERIFICATION (SIGNUP FINAL STEP)
===================================================== */
export const verifyCompany = async (req, res) => {
  try {
    // 1️⃣ Extract verification token & password from request
    const { token, password } = req.body;

    // 2️⃣ Fetch & delete verification data from Redis (one-time use)
    const data = await redisClient.getDel(`company-verify:${token}`);
    if (!data) {
      return res.status(400).json({ 
        success: false,
        message: "Link expired or invalid" 
      });
    }

    // 3️⃣ Parse stored company data
    const { companyId, companyName, email, fromOldCollection } = JSON.parse(data);

    // 4️⃣ Find the company (from either collection)
    let company;
    if (fromOldCollection) {
      company = await Company.findOne({ email });
    } else {
      company = await Company.findById(companyId);
    }

    if (!company) {
      return res.status(400).json({ 
        success: false,
        message: "Company not found" 
      });
    }

    // 5️⃣ Hash password securely
    const hashedPassword = await bcrypt.hash(password, 10);

    // 6️⃣ Update company with password and verification
    company.password = hashedPassword;
    company.isVerified = true;
    await company.save();

    // 7️⃣ Generate JWT token for automatic login
    const jwtToken = jwt.sign(
      { 
        id: company._id,
        email: company.email,
        role: "company"
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // 8️⃣ Success response
    res.json({ 
      success: true, 
      message: "Company verified successfully",
      token: jwtToken,
      company: {
        id: company._id,
        companyName: company.companyName,
        email: company.email,
        logo: company.logo,
        status: company.status,
        isVerified: true
      }
    });

  } catch (error) {
    console.error("Verify error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error" 
    });
  }
};

/* =====================================================
   COMPANY LOGIN (EMAIL + PASSWORD)
===================================================== */
/* =====================================================
   COMPANY LOGIN (EMAIL + PASSWORD)
===================================================== */
export const companyLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const company = await Company.findOne({ email }).select("+password");
    
    if (!company) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials"
      });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, company.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials"
      });
    }

    // Check if approved by admin
    if (company.status !== "approved") {
      return res.status(403).json({
        success: false,
        message: "Account not approved yet"
      });
    }

    // Check verification
    if (!company.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Account not verified. Please check your email for the verification link."
      });
    }

    // Generate JWT token
    const jwtToken = jwt.sign(
      { 
        id: company._id,
        email: company.email,
        role: "company"
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // ✅ SET THE COOKIE HERE - THIS WAS MISSING!
    res.cookie("companyToken", jwtToken, {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/'
    });

    // Send response
    res.status(200).json({
      success: true,
      message: "Login successful",
      token: jwtToken, // Still send token for backward compatibility
      company: {
        id: company._id,
        companyName: company.companyName,
        email: company.email,
        logo: company.logo,
        status: company.status,
        isVerified: company.isVerified
      }
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};
/* =====================================================
   SEND COMPANY LOGIN OTP
===================================================== */
export const sendCompanyOtp = async (req, res) => {
  try {
    const { email } = req.body;

    const company = await Company.findOne({ email });
    if (!company) {
      return res.status(404).json({ 
        success: false,
        message: "Company not found" 
      });
    }

    // Check if company is approved and verified
    if (company.status !== "approved") {
      return res.status(403).json({
        success: false,
        message: "Account not approved yet"
      });
    }

    if (!company.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Account not verified"
      });
    }

    // Rate limiting
    const limitKey = `company-otp-limit:${email}`;
    const requestCount = await redisClient.incr(limitKey);

    if (requestCount === 1) {
      await redisClient.expire(limitKey, 600); // 10 minutes
    }

    if (requestCount > 3) {
      return res.status(429).json({
        success: false,
        message: "Too many OTP requests. Try again later."
      });
    }

    // Generate and store OTP
    const otp = generateOtp();
    const hashedOtp = hashOtp(otp);

    await redisClient.set(
      `company-login-otp:${email}`,
      hashedOtp,
      { EX: 300 } // 5 minutes
    );

    await redisClient.set(
      `company-otp-attempt:${email}`,
      0,
      { EX: 300 }
    );

    await sendMail({
      email,
      subject: "Company Login OTP",
      html: `
        <h2>Company Login</h2>
        <p>Your OTP for login is:</p>
        <h1 style="font-size: 32px; letter-spacing: 5px;">${otp}</h1>
        <p>This OTP expires in 5 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `
    });

    res.json({ 
      success: true, 
      message: "OTP sent successfully" 
    });

  } catch (error) {
    console.error("Send OTP error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error" 
    });
  }
};

/* =====================================================
   VERIFY COMPANY OTP
===================================================== */
export const verifyCompanyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const storedHashedOtp = await redisClient.get(
      `company-login-otp:${email}`
    );

    if (!storedHashedOtp) {
      return res.status(400).json({ 
        success: false,
        message: "OTP expired or invalid" 
      });
    }

    // Check attempts
    const attemptKey = `company-otp-attempt:${email}`;
    const attempts = await redisClient.incr(attemptKey);

    if (attempts > 5) {
      await redisClient.del(`company-login-otp:${email}`);
      return res.status(429).json({
        success: false,
        message: "Too many wrong attempts. OTP blocked."
      });
    }

    // Verify OTP
    const incomingHashedOtp = hashOtp(otp);
    if (storedHashedOtp !== incomingHashedOtp) {
      return res.status(401).json({ 
        success: false,
        message: "Invalid OTP" 
      });
    }

    // Clean up
    await redisClient.del(`company-login-otp:${email}`);
    await redisClient.del(attemptKey);

    // Fetch company
    const company = await Company.findOne({ email });

    // Generate JWT
    const token = jwt.sign(
      { 
        id: company._id, 
        email: company.email,
        role: "company" 
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({ 
      success: true, 
      token,
      company: {
        id: company._id,
        companyName: company.companyName,
        email: company.email,
        logo: company.logo,
        status: company.status,
        isVerified: company.isVerified
      }
    });

  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error" 
    });
  }
};


/* =====================================================
   COMPANY LOGOUT
===================================================== */
export const companyLogout = async (req, res) => {
  try {
    // Clear the cookie
    res.clearCookie("companyToken", {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: '/'
    });

    res.status(200).json({
      success: true,
      message: "Logged out successfully"
    });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};// controllers/CompantAuthcontroller.js

// Add this function if it doesn't exist
export const getCompanyProfile = async (req, res) => {
  try {
    // Company is attached by companyAuth middleware
    if (!req.company) {
      return res.status(401).json({
        success: false,
        message: "Not authenticated"
      });
    }

    // Get fresh company data
    const company = await Company.findById(req.company._id)
      .select("-password -verifyToken -verifyTokenExpiry");

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found"
      });
    }

    // Get job counts
    const Job = await import("../models/Job.js").then(m => m.default);
    const totalJobs = await Job.countDocuments({ company: company._id });
    const activeJobs = await Job.countDocuments({ 
      company: company._id, 
      status: "active" 
    });

    // Format response
    const profileData = {
      ...company.toObject(),
      totalJobs,
      activeJobs,
      totalHires: 0, // You can calculate this from applications
      joinedDate: company.createdAt?.toISOString().split('T')[0]
    };

    res.json({
      success: true,
      profile: profileData
    });

  } catch (error) {
    console.error("Get company profile error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch company profile"
    });
  }
};