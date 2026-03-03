////////////////////////////////////////////////////
// 🏢 COMPANY AUTH CONTROLLER
////////////////////////////////////////////////////

import Company from "../models/Company.js";
import crypto from "crypto";
import { sendEmail } from "../services/emailService.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

////////////////////////////////////////////////////
// 📩 1️⃣ Verify Company Email
////////////////////////////////////////////////////
export const verifyCompanyEmail = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Verification token missing",
      });
    }

    const company = await Company.findOne({
      verifyToken: token,
      verifyTokenExpiry: { $gt: Date.now() },
    });

    if (!company) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired token. Please request a new verification email.",
      });
    }

    company.isEmailVerified = true;
    company.emailVerifiedAt = new Date();
    company.isVerified = true; // For backward compatibility
    company.verifyToken = undefined;
    company.verifyTokenExpiry = undefined;

    await company.save();

    await sendEmail({
      to: company.email,
      subject: "🎊 Welcome to Our Platform!",
      html: `
        <h2>Welcome Aboard!</h2>
        <p>Your email has been successfully verified.</p>
        <p>You can now login to your company dashboard and start posting jobs!</p>
        <a href="${process.env.CLIENT_URL}/company/login" style="background: #667eea; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Login to Dashboard</a>
      `,
    });

    res.status(200).json({
      success: true,
      message: "Email verified successfully. You can now login.",
    });

  } catch (error) {
    console.error("Email verification error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error during verification" 
    });
  }
};

////////////////////////////////////////////////////
// 🔐 2️⃣ Company Login
////////////////////////////////////////////////////
export const companyLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const company = await Company.findOne({ email: email.toLowerCase() })
      .select("+password");

    if (!company) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const isMatch = await bcrypt.compare(password, company.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    if (company.status !== "approved") {
      let message = "Account not approved yet";
      if (company.status === "pending") {
        message = "Your application is still under review";
      } else if (company.status === "rejected") {
        message = `Your application was rejected. Reason: ${company.rejectionReason || 'Not specified'}`;
      }
      return res.status(403).json({ success: false, message, status: company.status });
    }

    if (!company.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email first",
        needsVerification: true,
        email: company.email
      });
    }

    const token = jwt.sign(
      { id: company._id, email: company.email, companyName: company.companyName, role: "company" },
      process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "7d" }
    );

    const companyData = company.toObject();
    delete companyData.password;
    delete companyData.verifyToken;
    delete companyData.verifyTokenExpiry;

    // Set cookies
    res.cookie("accessToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/'
    });

    res.cookie("companyToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/'
    });

    console.log("✅ Login successful for company:", company.companyName);

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      company: {
        id: company._id,
        companyName: company.companyName,
        email: company.email,
        logo: company.logo,
        status: company.status,
        isEmailVerified: company.isEmailVerified,
        role: "company"
      }
    });

  } catch (error) {
    console.error("❌ Company login error:", error);
    res.status(500).json({ success: false, message: "Server error during login" });
  }
};

////////////////////////////////////////////////////
// 📧 3️⃣ Resend Verification Email
////////////////////////////////////////////////////
export const resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;

    const company = await Company.findOne({ email: email.toLowerCase() });

    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    if (company.isEmailVerified) {
      return res.status(400).json({ success: false, message: "Email already verified" });
    }

    const token = crypto.randomBytes(32).toString("hex");
    company.verifyToken = token;
    company.verifyTokenExpiry = Date.now() + 24 * 60 * 60 * 1000;
    await company.save();

    const verifyLink = `${process.env.CLIENT_URL}/company/verify-email?token=${token}`;
    
    await sendEmail({
      to: company.email,
      subject: "Verify Your Email",
      html: `
        <h2>Email Verification</h2>
        <p>Click the link below to verify your email:</p>
        <a href="${verifyLink}">Verify Email</a>
        <p>This link expires in 24 hours.</p>
      `,
    });

    res.status(200).json({ success: true, message: "Verification email sent" });

  } catch (error) {
    console.error("Resend verification error:", error);
    res.status(500).json({ success: false, message: "Failed to send verification email" });
  }
};

////////////////////////////////////////////////////
// 🚪 4️⃣ Company Logout
////////////////////////////////////////////////////
export const companyLogout = async (req, res) => {
  try {
    res.clearCookie("accessToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: '/'
    });
    
    res.clearCookie("companyToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: '/'
    });

    res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

////////////////////////////////////////////////////
// 👤 5️⃣ Get Company Profile
////////////////////////////////////////////////////
export const getCompanyProfile = async (req, res) => {
  try {
    if (!req.company) {
      return res.status(401).json({ success: false, message: "Not authenticated" });
    }

    res.status(200).json({
      success: true,
      company: {
        id: req.company._id,
        companyName: req.company.companyName,
        email: req.company.email,
        logo: req.company.logo,
        status: req.company.status,
        isEmailVerified: req.company.isEmailVerified,
        phone: req.company.phone,
        website: req.company.website,
        description: req.company.description,
        industry: req.company.industry,
        companySize: req.company.companySize,
        address: req.company.address,
        createdAt: req.company.createdAt
      }
    });
  } catch (error) {
    console.error("Profile error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};