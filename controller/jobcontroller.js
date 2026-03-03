// controllers/job.controller.js
import mongoose from "mongoose";
import Job from "../models/Job.js";

// ==============================
// HELPERS
// ==============================
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const normalizeLines = (text) => {
  if (!text) return [];
  if (Array.isArray(text)) return text;
  return text
    ?.split("\n")
    .map((t) => t.trim())
    .filter(Boolean) || [];
};

// // ==============================
// // CREATE JOB (Company Only)
// // ==============================
export const createJob = async (req, res) => {
  try {
    console.log("\n🔵 ===== CREATE JOB REQUEST STARTED =====");
    console.log("📥 Request received at:", new Date().toISOString());
    console.log("🔍 Request headers:", {
      authorization: req.headers.authorization ? "Present" : "Missing",
      'content-type': req.headers['content-type']
    });
    
    // Log the entire request body
    console.log("📦 Request body:", JSON.stringify(req.body, null, 2));

    // Log company from auth middleware
    console.log("🏢 Company from auth:", req.company ? {
      id: req.company._id,
      name: req.company.companyName,
      email: req.company.email,
      hasDescription: !!req.company.description
    } : "❌ NO COMPANY IN REQUEST");

    // Check if company exists
    if (!req.company) {
      console.log("❌ No company found in request - auth middleware failed");
      return res.status(401).json({
        success: false,
        message: "Company not authenticated"
      });
    }

    const {
      jobTitle,
      location,
      salary,
      description,
      jobType,
      responsibilities,
      requirements,
      companyInfo
    } = req.body;

    // Log extracted fields
    console.log("📊 Extracted fields:", {
      jobTitle: jobTitle || "MISSING",
      location: location || "MISSING",
      salary: salary || "MISSING",
      description: description ? `${description.substring(0, 50)}...` : "MISSING",
      jobType: jobType || "Full Time (default)",
      responsibilities: responsibilities ? "Array/Text provided" : "Not provided",
      requirements: requirements ? "Array/Text provided" : "Not provided",
      companyInfo: companyInfo || "Using company.description"
    });

    // validation
    console.log("🔍 Validating required fields...");
    if (!jobTitle || !location || !salary || !description) {
      console.log("❌ Validation failed - missing required fields:", {
        jobTitle: !!jobTitle,
        location: !!location,
        salary: !!salary,
        description: !!description
      });
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided",
      });
    }
    console.log("✅ Validation passed");

    // Get company from auth middleware
    const company = req.company;
    console.log("✅ Using company:", {
      id: company._id,
      name: company.companyName
    });

    // Prepare job data
    console.log("🔧 Preparing job data...");
    const jobData = {
      jobTitle,
      company: company._id,
      companyName: company.companyName,
      location,
      salary,
      description,
      jobType: jobType || "Full Time",
      responsibilities: responsibilities ? normalizeLines(responsibilities) : [],
      requirements: requirements ? normalizeLines(requirements) : [],
      companyInfo: companyInfo || company.description || "",
      status: "active"
    };
    
    console.log("📦 Job data to save:", JSON.stringify({
      ...jobData,
      responsibilities: jobData.responsibilities.length,
      requirements: jobData.requirements.length
    }, null, 2));

    // Try to create job
    console.log("💾 Attempting to save to database...");
    const job = await Job.create(jobData);
    console.log("✅ Job created successfully with ID:", job._id);

    res.status(201).json({
      success: true,
      message: "Job posted successfully",
      job
    });
    
    console.log("📤 Response sent successfully");
    console.log("🔵 ===== CREATE JOB REQUEST COMPLETED =====\n");

  } catch (error) {
    console.error("\n🔴 ===== CREATE JOB ERROR =====");
    console.error("❌ Error name:", error.name);
    console.error("❌ Error message:", error.message);
    console.error("❌ Error stack:", error.stack);
    
    // Check for specific error types
    if (error.name === 'ValidationError') {
      console.error("❌ Validation errors:", error.errors);
      return res.status(400).json({ 
        success: false,
        message: "Validation failed",
        errors: error.errors 
      });
    }
    
    if (error.name === 'MongoServerError' || error.name === 'MongoError') {
      console.error("❌ MongoDB error code:", error.code);
      console.error("❌ MongoDB error details:", error);
      
      if (error.code === 11000) {
        return res.status(400).json({ 
          success: false,
          message: "Duplicate key error" 
        });
      }
    }
    
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
    
    console.error("🔴 ===== CREATE JOB ERROR END =====\n");
  }
};

// // ==============================
// // GET COMPANY'S JOBS (Company Only)
// // ==============================
export const getCompanyJobs = async (req, res) => {
  try {
    console.log("\n🔵 ===== GET COMPANY JOBS REQUEST STARTED =====");
    
    // Check if company exists
    if (!req.company) {
      console.log("❌ No company found in request");
      return res.status(401).json({
        success: false,
        message: "Company not authenticated"
      });
    }

    const companyId = req.company._id;
    console.log("🏢 Fetching jobs for company:", req.company.companyName, "ID:", companyId);

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Get jobs for this company only
    const jobs = await Job.find({ company: companyId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Job.countDocuments({ company: companyId });

    console.log(`✅ Found ${jobs.length} jobs (total: ${total})`);

    res.json({
      success: true,
      count: jobs.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      jobs
    });

  } catch (error) {
    console.error("❌ Get company jobs error:", error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

// ==============================
// GET ALL JOBS (Public - for users)
// ==============================
export const getAllJobs = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const jobs = await Job.find({ status: "active" })
      .populate("company", "companyName logo") // Populate company details if needed
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Job.countDocuments({ status: "active" });

    res.json({
      success: true,
      data: jobs,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

// ==============================
// GET SINGLE JOB (Public)
// ==============================
export const getJob = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({ 
        success: false,
        message: "Invalid Job ID" 
      });
    }

    const job = await Job.findById(id)
      .populate("company", "companyName logo email phone website description");

    if (!job) {
      return res.status(404).json({ 
        success: false,
        message: "Job not found" 
      });
    }

    res.json({
      success: true,
      job
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

// // ==============================
// // UPDATE JOB (Company Only - Own Jobs)
// ==============================
export const updateJob = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!req.company) {
      return res.status(401).json({
        success: false,
        message: "Company not authenticated"
      });
    }

    const companyId = req.company._id;

    if (!isValidId(id)) {
      return res.status(400).json({ 
        success: false,
        message: "Invalid Job ID" 
      });
    }

    // Find job and ensure it belongs to this company
    const job = await Job.findOne({ _id: id, company: companyId });

    if (!job) {
      return res.status(404).json({ 
        success: false,
        message: "Job not found or you don't have permission" 
      });
    }

    // Update fields
    const {
      jobTitle,
      location,
      salary,
      description,
      jobType,
      responsibilities,
      requirements,
      companyInfo,
      status
    } = req.body;

    if (jobTitle) job.jobTitle = jobTitle;
    if (location) job.location = location;
    if (salary) job.salary = salary;
    if (description) job.description = description;
    if (jobType) job.jobType = jobType;
    if (responsibilities) job.responsibilities = normalizeLines(responsibilities);
    if (requirements) job.requirements = normalizeLines(requirements);
    if (companyInfo) job.companyInfo = companyInfo;
    if (status) job.status = status;

    await job.save();

    res.json({
      success: true,
      message: "Job updated successfully",
      job
    });
  } catch (error) {
    console.error("Update job error:", error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

// // ==============================
// // DELETE JOB (Company Only - Own Jobs)
// ==============================
export const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!req.company) {
      return res.status(401).json({
        success: false,
        message: "Company not authenticated"
      });
    }

    const companyId = req.company._id;

    if (!isValidId(id)) {
      return res.status(400).json({ 
        success: false,
        message: "Invalid Job ID" 
      });
    }

    // Find and delete job that belongs to this company
    const deletedJob = await Job.findOneAndDelete({ 
      _id: id, 
      company: companyId 
    });

    if (!deletedJob) {
      return res.status(404).json({ 
        success: false,
        message: "Job not found or you don't have permission" 
      });
    }

    res.json({ 
      success: true,
      message: "Job deleted successfully" 
    });
  } catch (error) {
    console.error("Delete job error:", error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

// ==============================
// SEARCH JOBS (Public)
// ==============================
export const searchJobs = async (req, res) => {
  try {
    const { title, location } = req.query;

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let filter = { status: "active" }; // Only show active jobs

    if (title || location) {
      filter.$text = {
        $search: `${title || ""} ${location || ""}`,
      };
    }

    const jobs = await Job.find(
      filter,
      { score: { $meta: "textScore" } }
    )
      .populate("company", "companyName logo")
      .sort({ score: { $meta: "textScore" } })
      .skip(skip)
      .limit(limit);

    const total = await Job.countDocuments(filter);

    res.json({
      success: true,
      data: jobs,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};





// Add these to your jobcontroller.js if they don't exist

export const getJobById = async (req, res) => {
  try {
    const { id } = req.params;
    const job = await Job.findOne({ 
      _id: id, 
      company: req.company._id 
    });
    
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found"
      });
    }
    
    res.json({ success: true, job });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const closeJob = async (req, res) => {
  try {
    const { id } = req.params;
    const job = await Job.findOneAndUpdate(
      { _id: id, company: req.company._id },
      { status: "closed" },
      { new: true }
    );
    
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found"
      });
    }
    
    res.json({
      success: true,
      message: "Job closed successfully",
      job
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};