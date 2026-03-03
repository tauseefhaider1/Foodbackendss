import jwt from "jsonwebtoken";
import User from "../models/usermodel.js";

export const auth = async (req, res, next) => {
  try {
    // ✅ Read access token from cookies
    const token = req.cookies.accessToken;
console.log("Cookies:", req.cookies);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Please login first",
      });
    }

    // ✅ VERIFY WITH ACCESS TOKEN SECRET
    const decoded = jwt.verify(
      token,
      process.env.ACCESS_TOKEN_SECRET
    );

    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("AUTH ERROR:", error.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};
// middleware/auth.js