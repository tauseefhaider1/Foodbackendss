import express from "express";
import path from "path";
import { fileURLToPath } from "url";

import { getAllJobs, getJob, searchJobs } from "../controller/jobcontroller.js";
import { getMyProfile } from "../controller/Profilecontroller.js";
import { auth } from "../middleware/auth.js";
import {
  applyToJob,
 downloadResume,
  getCompanyApplications,
  getUserApplications,
  updateApplicationStatus,
} from "../controller/applicationcontroller.js";
import { companyAuth } from "../middleware/NCmpany.js";
import { setUploadType, uploadResume } from "../middleware/uploadResume.js";

import Application from "../models/Application.js";
import Job from "../models/Job.js";
import { authenticateCompany } from "../middleware/NCmpany.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const router = express.Router();

/* -------------------- JOB ROUTES -------------------- */
router.get("/jobs", getAllJobs);
router.get("/jobs/search", searchJobs);
router.get("/jobs/:id", getJob);

/* -------------------- USER PROFILE -------------------- */
router.get("/me", auth, getMyProfile);

/* -------------------- APPLY TO JOB -------------------- */
router.post(
  "/jobs/:jobId/apply",
  auth,
  setUploadType("resume"),
  uploadResume.single("resume"),
  applyToJob
);

/* -------------------- USER APPLICATIONS -------------------- */
router.get("/user/applications", auth, getUserApplications);

/* -------------------- COMPANY APPLICATIONS -------------------- */
router.get("/company/applications", companyAuth, getCompanyApplications);
router.put("/applications/:id/status", companyAuth, updateApplicationStatus);

/* -------------------- COMPANY RESUME DOWNLOAD -------------------- */
// router.get("/applications/:id/resume", authenticateCompany, async (req, res) => {
//   try {
//     const application = await Application.findById(req.params.id);
//     if (!application || !application.resume) {
//       return res.status(404).json({ message: "Resume not found" });
//     }

//     const job = await Job.findById(application.job);
//     if (!job || job.company.toString() !== req.company._id.toString()) {
//       return res.status(403).json({ message: "Unauthorized" });
//     }

//     const filePath = path.join(__dirname, "../", application.resume.path);

//     res.setHeader(
//       "Content-Disposition",
//       `inline; filename="${application.resume.originalName}"`
//     );
//     res.setHeader("Content-Type", application.resume.mimetype);

//     res.sendFile(filePath);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: "Failed to load resume" });
//   }
// });
/* -------------------- USER RESUME DOWNLOAD -------------------- */
router.get("/applications/:id/resume", authenticateCompany, downloadResume);

export default router;