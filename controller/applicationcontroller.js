// controllers/application.controller.js
import Application from "../models/Application.js";
import Job from "../models/Job.js";
import User from "../models/usermodel.js";

// Apply to job with resume
export const applyToJob = async (req, res) => {
  try {
    const { jobId } = req.params;
    const { coverLetter } = req.body;
    const userId = req.user._id;

    // Check if job exists
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found"
      });
    }

    // Check if already applied
    const existingApplication = await Application.findOne({
      job: jobId,
      user: userId
    });

    if (existingApplication) {
      return res.status(400).json({
        success: false,
        message: "You have already applied to this job"
      });
    }

    // Handle resume file
    let resumeData = null;
    if (req.file) {
      resumeData = {
        filename: req.file.filename,
        path: req.file.path,
        originalName: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype
      };
    }

    // Create application
    const application = await Application.create({
      job: jobId,
      user: userId,
      company: job.company,
      resume: resumeData,
      coverLetter: coverLetter || "",
      status: "pending"
    });

    // Populate user and job details for response
    await application.populate([
      { path: "user", select: "name email" },
      { path: "job", select: "jobTitle companyName" }
    ]);

    res.status(201).json({
      success: true,
      message: "Application submitted successfully",
      application
    });

  } catch (error) {
    console.error("Application error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get user's applications
export const getUserApplications = async (req, res) => {
  try {
    const userId = req.user._id;
    
    const applications = await Application.find({ user: userId })
      .populate("job", "jobTitle companyName location salary jobType")
      .populate("company", "companyName logo")
      .sort({ appliedAt: -1 });

    res.json({
      success: true,
      count: applications.length,
      applications
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get applications for company's jobs
export const getCompanyApplications = async (req, res) => {
  try {
    const companyId = req.company._id;

    const applications = await Application.find({ company: companyId })
      .populate("job", "jobTitle location")
      .populate("user", "name email")
      .sort({ appliedAt: -1 });

    // Group by job
    const grouped = applications.reduce((acc, app) => {
      const jobId = app.job._id;
      if (!acc[jobId]) {
        acc[jobId] = {
          job: app.job,
          applications: []
        };
      }
      acc[jobId].applications.push(app);
      return acc;
    }, {});

    res.json({
      success: true,
      total: applications.length,
      grouped: Object.values(grouped)
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update application status (company only)
export const updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const companyId = req.company._id;

    // Find application for this company
    const application = await Application.findOne({
      _id: id,
      company: companyId
    }).populate("job", "jobTitle companyName");

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    // Update status
    application.status = status;
    await application.save();

    // Emit socket event to user
    if (application.user) {
      io.to(`user-${application.user.toString()}`).emit("status-updated", {
        applicationId: application._id,
        newStatus: status,
        jobTitle: application.job.jobTitle,
        companyName: application.job.companyName,
        timestamp: new Date()
      });
    }

    res.json({
      success: true,
      message: "Application status updated",
      application
    });

  } catch (error) {
    console.error("Update status error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
// Download resume
export const downloadResume = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id;
    const companyId = req.company?._id;

    const application = await Application.findById(id);

    if (!application || !application.resume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found"
      });
    }

    // Check permission (user who applied OR company who owns job)
    const isOwner = application.user.toString() === userId?.toString();
    const isCompany = application.company.toString() === companyId?.toString();

    if (!isOwner && !isCompany) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    res.download(application.resume.path, application.resume.originalName);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
// Company views an applicant's resume
export const viewResume = async (req, res) => {
  try {
    const { id } = req.params; // application id
    const companyId = req.company._id;

    const application = await Application.findById(id);
    if (!application || !application.resume) {
      return res.status(404).json({ success: false, message: "Resume not found" });
    }

    const job = await Job.findById(application.job);
    if (!job || job.company.toString() !== companyId.toString()) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const filePath = path.join(__dirname, "../", application.resume.path);
    const filename = application.resume.originalName || "resume.pdf";

    // Send file inline in browser
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    res.setHeader("Content-Type", application.resume.mimetype);
    res.sendFile(filePath);

  } catch (error) {
    console.error("Resume download error:", error);
    res.status(500).json({ success: false, message: "Failed to load resume" });
  }
};