import express from "express";
import {
  // registerUser,
  verifyUserEmail,
  loginUser,
  verifyLoginOtp,
} from "../controller/usercontroller.js";
import  upload, { setUploadType, uploadUserAvatar }  from "../middleware/upload.js"; // Import the upload middleware

const router = express.Router();

// Add multer middleware to handle avatar upload

// ✅ CORRECT OPTION 2: If you need separate avatar upload endpoint
router.post(
  '/avatar',
  setUploadType('user'),
  uploadUserAvatar,
    // Separate function just for avatar updates
);
router.get("/verify-email", verifyUserEmail);
router.post("/login", loginUser);
router.post("/verify-login-otp", verifyLoginOtp);

export default router;