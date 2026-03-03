// middleware/companyAuth.js
// middleware/NCmpany.js
// middleware/NCmpany.js
import jwt from "jsonwebtoken";
import Company from "../models/companymodel.js";

export const companyAuth = async (req, res, next) => {
  try {
    console.log("🔐 Company Auth Middleware");
    console.log("Cookies:", req.cookies);
    console.log("Headers:", req.headers.authorization ? "Has Authorization" : "No Authorization");
    
    // ✅ Try to get token from cookies first (httpOnly cookie)
    let token = req.cookies?.companyToken;
    
    // ✅ If no cookie, try Authorization header (for backward compatibility)
    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
        console.log("📨 Using token from Authorization header");
      }
    }

    if (!token) {
      console.log("❌ No token found in cookies or headers");
      return res.status(401).json({
        success: false,
        message: "Please login first",
      });
    }

    console.log("🔑 Token found");

    // ✅ Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET);
    console.log("✅ Token decoded:", { id: decoded.id, role: decoded.role });

    // ✅ Check role
    if (decoded.role !== "company") {
      console.log("❌ Wrong role:", decoded.role);
      return res.status(403).json({
        success: false,
        message: "Access denied. Company role required.",
      });
    }

    // ✅ Get company from database
    const company = await Company.findById(decoded.id).select("-password");
    console.log("🏢 Company found:", company ? company.companyName : "Not found");

    if (!company) {
      return res.status(401).json({
        success: false,
        message: "Company not found",
      });
    }

    // ✅ Check if company is approved and verified
    if (company.status !== "approved") {
      console.log("❌ Company not approved:", company.status);
      return res.status(403).json({
        success: false,
        message: "Company account not approved yet",
      });
    }

    if (!company.isVerified) {
      console.log("❌ Company not verified");
      return res.status(403).json({
        success: false,
        message: "Company account not verified",
      });
    }

    // ✅ Attach company to request
    req.company = company;
    console.log("✅ Company authenticated successfully");
    next();

  } catch (error) {
    console.error("❌ Auth error:", error.message);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: "Token expired",
      });
    }
    
    return res.status(401).json({
      success: false,
      message: "Authentication failed",
    });
  }
};
// Optional: Combined auth that works for both
export const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies.accessToken || req.cookies.companyAccessToken;
    
    if (!token) {
      // No token, continue as guest
      return next();
    }

    try {
      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      
      if (decoded.role === "company") {
        const company = await Company.findById(decoded.id).select("-password");
        if (company && company.isActive) {
          req.company = company;
          req.user = company;
        }
      } else {
        const user = await User.findById(decoded.id).select("-password");
        if (user) {
          req.user = user;
        }
      }
    } catch (err) {
      // Token invalid, but still continue as guest
      console.log("Optional auth: Invalid token, continuing as guest");
    }
    
    next();
    
  } catch (error) {
    // Never block the request, just continue as guest
    next();
  }
};