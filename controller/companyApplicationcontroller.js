// controllers/companyApplication.controller.js

import Companyapplicationmodel from "../models/Companyapplicationmodel.js";
import fs from "fs"; // For file handling
import path from "path";
import { fileURLToPath } from 'url';
import trycatch from "../middleware/trycatch.js";
import { companyApplySchema } from "../Config.js/Nzod.js";
import Company from "../models/companymodel.js"
import bcrypt from "bcrypt";
import { redisClient } from "../index.js"
import { deleteUploadedFile, getFilePath } from "../middleware/upload.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* =====================================================
   APPLY FOR COMPANY ACCOUNT
===================================================== */

export const applyCompany = trycatch(async (req, res) => {
  let logoPath = null;
  let logoFilename = null;

  // Handle uploaded logo if exists
  if (req.file) {
    logoFilename = req.file.filename;
    logoPath = getFilePath(req.file.filename, 'company');
  }

  try {
    // 1️⃣ Validate input
    const validation = companyApplySchema.safeParse(req.body);

    if (!validation.success) {
      if (req.file) deleteUploadedFile(req.file);
      
      const errors = validation.error.issues.map(issue => ({
        field: issue.path[0],
        message: issue.message,
      }));

      return res.status(400).json({
        success: false,
        errors
      });
    }

    const {
      companyName,
      email,
      password,
      phone,
      website,
      description,
      industry,
      companySize,
      address
    } = validation.data;

    // 2️⃣ Rate limiting
    const clientIp = req.ip || req.connection.remoteAddress;
    const rateLimitKey = `company-apply:${clientIp}:${email}`;

    const rateLimit = await redisClient.get(rateLimitKey);
    if (rateLimit) {
      if (req.file) deleteUploadedFile(req.file);
      
      const ttl = await redisClient.ttl(rateLimitKey);
      return res.status(429).json({
        success: false,
        message: `Too many attempts. Try again in ${ttl}s`
      });
    }

    // 3️⃣ Check if application already exists
    const existingApplication = await Company.findOne({ email });
    if (existingApplication) {
      if (req.file) deleteUploadedFile(req.file);
      
      return res.status(400).json({
        success: false,
        message: `Application already ${existingApplication.status}`
      });
    }

    // Check if company name already has an application
    const existingName = await Company.findOne({ companyName });
    if (existingName) {
      if (req.file) deleteUploadedFile(req.file);
      
      return res.status(400).json({
        success: false,
        message: "Company name already has a pending application"
      });
    }

    // 4️⃣ Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 5️⃣ Create application with all fields
    const applicationData = {
      companyName,
      email,
      password: hashedPassword,
      phone,
      website: website || null,
      description,
      industry,
      companySize,
      address,
      status: 'pending',
      isVerified: false
    };

    // Add logo if uploaded
    if (logoPath) {
      applicationData.logo = logoPath;
    }

    const application = await Company.create(applicationData);

    // 6️⃣ Apply cooldown
    await redisClient.set(rateLimitKey, "true", { EX: 60 });

    // 7️⃣ Success response
    return res.status(201).json({
      success: true,
      message: "Application submitted. Waiting for admin approval.",
      company: {
        id: application._id,
        companyName: application.companyName,
        email: application.email,
        status: application.status
      }
    });

  } catch (error) {
    if (req.file) deleteUploadedFile(req.file);
    
    // Handle MongoDB duplicate key error
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return res.status(400).json({
        success: false,
        message: `${field} already exists`
      });
    }
    
    throw error;
  }
});

/* =====================================================
   GET ALL APPLICATIONS (for admin)
===================================================== */
export const getAllApplications = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    
    // Build query
    const query = {};
    if (status) {
      query.status = status;
    }
    
    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // Get applications
    const applications = await Companyapplicationmodel
      .find(query)
      .sort({ appliedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-__v'); // Exclude version field
    
    // Get total count
    const total = await Companyapplicationmodel.countDocuments(query);
    
    res.status(200).json({
      success: true,
      data: {
        applications,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
    
  } catch (error) {
    console.error("Get applications error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch applications"
    });
  }
};

/* =====================================================
   GET SINGLE APPLICATION (for admin)
===================================================== */
export const getApplicationById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const application = await Companyapplicationmodel.findById(id);
    
    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }
    
    res.status(200).json({
      success: true,
      data: application
    });
    
  } catch (error) {
    console.error("Get application error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch application"
    });
  }
};

/* =====================================================
   APPROVE APPLICATION (admin action)
===================================================== */
export const approveApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;
    
    const application = await Companyapplicationmodel.findById(id);
    
    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }
    
    if (application.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Application is already ${application.status}`
      });
    }
    
    // Update application
    application.status = "approved";
    application.reviewedAt = new Date();
    application.reviewedBy = req.user?._id; // Assuming admin is authenticated
    application.adminNotes = adminNotes || "";
    application.approvedAt = new Date();
    
    await application.save();
    
    // TODO: Send approval email to company
    
    res.status(200).json({
      success: true,
      message: "Application approved successfully",
      data: application
    });
    
  } catch (error) {
    console.error("Approve application error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to approve application"
    });
  }
};

/* =====================================================
   REJECT APPLICATION (admin action)
===================================================== */
export const rejectApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason, adminNotes } = req.body;
    
    if (!rejectionReason) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required"
      });
    }
    
    const application = await Companyapplicationmodel.findById(id);
    
    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }
    
    if (application.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Application is already ${application.status}`
      });
    }
    
    // Update application
    application.status = "rejected";
    application.reviewedAt = new Date();
    application.reviewedBy = req.user?._id;
    application.rejectionReason = rejectionReason;
    application.adminNotes = adminNotes || "";
    
    await application.save();
    
    // TODO: Send rejection email to company
    
    res.status(200).json({
      success: true,
      message: "Application rejected",
      data: application
    });
    
  } catch (error) {
    console.error("Reject application error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to reject application"
    });
  }
};

/* =====================================================
   CHECK APPLICATION STATUS (for company)
===================================================== */
export const checkApplicationStatus = async (req, res) => {
  try {
    const { email } = req.query;
    
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required"
      });
    }
    
    const application = await Companyapplicationmodel.findOne({
      email: email.toLowerCase().trim()
    }).select('companyName status appliedAt reviewedAt rejectionReason');
    
    if (!application) {
      return res.status(404).json({
        success: false,
        message: "No application found with this email"
      });
    }
    
    res.status(200).json({
      success: true,
      data: application
    });
    
  } catch (error) {
    console.error("Check status error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to check application status"
    });
  }
};