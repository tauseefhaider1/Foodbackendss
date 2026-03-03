// routes/application.routes.js
import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { companyAuth } from "../middleware/companyAuth.js";
import { uploadResume, setUploadType } from "../middleware/uploadResume.js";
import {
  applyToJob,
  getUserApplications,
  getCompanyApplications,
  updateApplicationStatus,
  downloadResume
} from "../controllers/application.controller.js";

const router = express.Router();

// User routes
router.post(
  "/jobs/:jobId/apply",
  protect,
  setUploadType("resume"),
  uploadResume.single("resume"),
  applyToJob
);

router.get("/user/applications", protect, getUserApplications);

// Company routes
router.get("/company/applications", companyAuth, getCompanyApplications);
router.put("/applications/:id/status", companyAuth, updateApplicationStatus);

// Download resume (accessible by user or company)
router.get("/applications/:id/resume", protect, downloadResume);

export default router;