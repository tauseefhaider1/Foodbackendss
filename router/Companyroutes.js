import express from "express";
import { applyCompany } from "../controller/companyApplicationcontroller.js";
import { 
  companyLogin, 
  sendCompanyOtp, 
  verifyCompany, 
  verifyCompanyOtp, 
  companyLogout, 
  getCompanyProfile 
} from "../controller/CompantAuthcontroller.js";
import { 
  createJob, 
  deleteJob, 
  updateJob, 
  getCompanyJobs,
  closeJob,
  getJobById 
} from "../controller/jobcontroller.js";
import upload, { setUploadType, uploadCompanyLogo } from "../middleware/upload.js";
import { companyAuth } from "../middleware/NCmpany.js";
import Company from "../models/companymodel.js"; // ✅ Import Company directly
import Job from "../models/Job.js";

const router = express.Router();

// ==================== PUBLIC ROUTES ====================
// No authentication required
router.post("/apply", 
  setUploadType('company'), 
  uploadCompanyLogo, 
  applyCompany
);

router.post("/verify", verifyCompany);
router.post("/login", companyLogin);
router.post("/login-otp", sendCompanyOtp);
router.post("/verify-otp", verifyCompanyOtp);

// ==================== PROTECTED ROUTES ====================
// All routes below require company authentication

// ✅ Check authentication status
router.get("/check-auth", companyAuth, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authenticated",
    company: {
      id: req.company._id,
      companyName: req.company.companyName,
      email: req.company.email,
      logo: req.company.logo,
      isVerified: req.company.isVerified,
      status: req.company.status
    }
  });
});

// ✅ Company profile
router.get("/profile", companyAuth, getCompanyProfile);
router.put("/profile", companyAuth, async (req, res) => {
  try {
    const updates = {
      companyName: req.body.companyName,
      description: req.body.description,
      phone: req.body.phone,
      website: req.body.website,
      industry: req.body.industry,
      companySize: req.body.companySize,
      address: req.body.address
    };

    // Remove undefined fields
    Object.keys(updates).forEach(key => 
      updates[key] === undefined && delete updates[key]
    );

    const updatedCompany = await Company.findByIdAndUpdate(
      req.company._id,
      updates,
      { new: true, runValidators: true }
    ).select("-password -verifyToken -verifyTokenExpiry");

    res.json({
      success: true,
      message: "Profile updated successfully",
      company: updatedCompany
    });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

router.post("/logout", companyAuth, companyLogout);

// ✅ JOB ROUTES - ALL PROTECTED WITH companyAuth
router.post("/jobs", companyAuth, createJob);                    // Create job
router.get("/jobs", companyAuth, getCompanyJobs);                // Get company's jobs
router.get("/jobs/:id", companyAuth, getJobById);                // Get single job
router.put("/jobs/:id", companyAuth, updateJob);                 // Update job
router.delete("/jobs/:id", companyAuth, deleteJob);              // Delete job
router.patch("/jobs/:id/close", companyAuth, closeJob);          // Close job

// ✅ Company logo upload
router.post('/logo', 
  companyAuth,
  setUploadType('company'),
  uploadCompanyLogo,
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ 
          success: false, 
          message: "No file uploaded" 
        });
      }
      
      const logoPath = `/uploads/companies/logos/${req.file.filename}`;
      
      const updatedCompany = await Company.findByIdAndUpdate(
        req.company._id, 
        { logo: logoPath },
        { new: true }
      ).select("-password");
      
      res.json({ 
        success: true, 
        message: "Logo uploaded successfully",
        logo: logoPath,
        company: updatedCompany
      });
    } catch (error) {
      console.error("Logo upload error:", error);
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }
);

// ✅ Get company stats
router.get("/stats", companyAuth, async (req, res) => {
  try {
    const [jobCount, activeJobs, closedJobs] = await Promise.all([
      Job.countDocuments({ company: req.company._id }),
      Job.countDocuments({ company: req.company._id, status: "active" }),
      Job.countDocuments({ company: req.company._id, status: "closed" })
    ]);
    
    res.json({
      success: true,
      stats: {
        totalJobs: jobCount,
        activeJobs: activeJobs,
        closedJobs: closedJobs,
        companyName: req.company.companyName,
        memberSince: req.company.createdAt,
        isVerified: req.company.isVerified,
        status: req.company.status,
        email: req.company.email,
        phone: req.company.phone
      }
    });
  } catch (error) {
    console.error("Stats error:", error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// ✅ Get all applications for company's jobs
router.get("/applications", companyAuth, async (req, res) => {
  try {
    // Get all jobs for this company
    const jobs = await Job.find({ company: req.company._id }).select("_id jobTitle");
    
    // You'll need an Application model to implement this
    // const applications = await Application.find({ 
    //   jobId: { $in: jobs.map(j => j._id) } 
    // }).populate("userId", "name email").populate("jobId", "jobTitle");
    
    res.json({
      success: true,
      // applications: applications,
      totalJobs: jobs.length
    });
  } catch (error) {
    console.error("Applications error:", error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

export default router;