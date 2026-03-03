import express from "express";
import { adminLogin } from "../controller/Admincontroller.js";
import adminAuth from "../middleware/adminAuth.js";
import { 
  getPendingCompanies,
  getApprovedCompanies,
  getRejectedCompanies,
  approveCompany,
  rejectCompany
} from "../controller/Adminscontroller.js";

const router = express.Router();

/* ===== AUTH ===== */
router.post("/login", adminLogin);

/* ===== PROTECTED ADMIN ROUTES ===== */
router.get("/companies/pending", adminAuth, getPendingCompanies);
router.get("/companies/approved", adminAuth, getApprovedCompanies);
router.get("/companies/rejected", adminAuth, getRejectedCompanies);
router.put("/companies/approve/:id", adminAuth, approveCompany);
router.put("/companies/reject/:id", adminAuth, rejectCompany);

export default router;
