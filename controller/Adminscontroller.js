// controllers/adminCompany.controller.js

import Company from "../models/companymodel.js";
import crypto from "crypto";
import bcrypt from "bcrypt"; // ✅ ADD MISSING IMPORT
import jwt from "jsonwebtoken"; // ✅ ADD MISSING IMPORT
import { redisClient } from "../index.js";
import sendMail from "../Config.js/SendMail.js";

/* =====================================================
   APPROVE COMPANY APPLICATION
===================================================== */
export const approveCompany = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find company by ID
    const company = await Company.findById(id);
    
    if (!company) {
      return res.status(404).json({ 
        success: false,
        message: "Company not found" 
      });
    }

    /* Check status */
    if (company.status === "approved") {
      return res.status(400).json({ 
        success: false,
        message: "Company already approved" 
      });
    }

    if (company.status === "rejected") {
      return res.status(400).json({ 
        success: false,
        message: "Rejected company cannot be approved" 
      });
    }

    /* Generate verification token */
    const token = crypto.randomBytes(32).toString("hex");

    /* Store verification data in Redis */
    await redisClient.set(
      `company-verify:${token}`,
      JSON.stringify({
        companyId: company._id,
        companyName: company.companyName,
        email: company.email
      }),
      { EX: 600 } // 10 minutes
    );

    /* Build login URL */
    const link = `${process.env.FRONTEND_URL}/company/login?token=${token}`;

    /* Send approval email */
    await sendMail({
      email: company.email,
      subject: "Company Application Approved",
      html: `
        <h2>Congratulations 🎉</h2>
        <p>Your company application has been approved.</p>
        <p>Click the link below to login to your account:</p>
        <a href="${link}" style="display: inline-block; padding: 10px 20px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 5px;">
          Login to Your Account
        </a>
        <p><b>Note:</b> This link expires in 10 minutes.</p>
      `
    });

    /* Update company status */
    company.status = "approved";
    company.isVerified = true;
    company.isEmailVerified = true; // For consistency
    company.approvedAt = new Date();
    await company.save();

    res.json({
      success: true,
      message: "Company approved and login link sent to email"
    });

  } catch (error) {
    console.error("Approve company error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error" 
    });
  }
};

/* =====================================================
   GET ALL APPROVED COMPANIES
===================================================== */
export const getApprovedCompanies = async (req, res) => {
  try {
    const companies = await Company.find({ status: "approved" })
      .select("-password")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: companies.length,
      data: companies
    });

  } catch (error) {
    console.error("Get approved companies error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch approved companies"
    });
  }
};

/* =====================================================
   GET PENDING COMPANY APPLICATIONS
===================================================== */
export const getPendingCompanies = async (req, res) => {
  try {
    const companies = await Company.find({ status: "pending" })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: companies.length,
      data: companies
    });

  } catch (error) {
    console.error("Get pending companies error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pending companies"
    });
  }
};

/* =====================================================
   REJECT COMPANY APPLICATION
===================================================== */
export const rejectCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const company = await Company.findById(id);

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found"
      });
    }

    /* Prevent invalid state changes */
    if (company.status === "rejected") {
      return res.status(400).json({
        success: false,
        message: "Company already rejected"
      });
    }

    if (company.status === "approved") {
      return res.status(400).json({
        success: false,
        message: "Approved company cannot be rejected"
      });
    }

    /* Update company status */
    company.status = "rejected";
    company.rejectedAt = new Date();
    company.rejectionReason = reason || "No reason provided";
    await company.save();

    /* Notify company via email */
    await sendMail({
      email: company.email,
      subject: "Company Application Update",
      html: `
        <h2>Application Status</h2>
        <p>Thank you for applying.</p>
        <p>Unfortunately, your company application was not approved.</p>
        ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
        <p>You may contact support for further details.</p>
      `
    });

    res.json({
      success: true,
      message: "Company application rejected"
    });

  } catch (error) {
    console.error("Reject company error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error" 
    });
  }
};

/* =====================================================
   GET REJECTED COMPANY APPLICATIONS
===================================================== */
export const getRejectedCompanies = async (req, res) => {
  try {
    const companies = await Company.find({ status: "rejected" })
      .sort({ updatedAt: -1 });

    res.json({
      success: true,
      count: companies.length,
      data: companies
    });

  } catch (error) {
    console.error("Get rejected companies error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch rejected companies"
    });
  }
};

/* =====================================================
   COMPANY LOGIN - THIS BELONGS IN AUTH CONTROLLER, NOT HERE!
   MOVING TO companyAuth.controller.js
===================================================== */
// REMOVE THIS FUNCTION FROM HERE - It belongs in companyAuth.controller.js