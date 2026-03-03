// middleware/NCmpany.js
import jwt from "jsonwebtoken";
import Company from "../models/companymodel.js";

export const companyAuth = async (req, res, next) => {
  try {
    console.log("🔐 Company Auth Middleware");
    console.log("Cookies:", req.cookies);
    
    // ✅ Try to get token from cookies - check BOTH possible names
    let token = req.cookies?.companyToken || req.cookies?.accessToken;
    
    // If no cookie, try Authorization header as fallback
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

    console.log("🔑 Token found, length:", token.length);

    let decoded;
    let secretUsed = '';

    // Try with JWT_SECRET first
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
      secretUsed = 'JWT_SECRET';
      console.log(`✅ Token verified with ${secretUsed}`);
    } catch (err) {
      console.log(`❌ Failed with JWT_SECRET: ${err.message}`);
      
      // Try with ACCESS_TOKEN_SECRET as fallback
      try {
        decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        secretUsed = 'ACCESS_TOKEN_SECRET';
        console.log(`✅ Token verified with ${secretUsed}`);
      } catch (err2) {
        console.log(`❌ Failed with ACCESS_TOKEN_SECRET: ${err2.message}`);
        
        // Try with no secret (not recommended, but for debugging)
        try {
          decoded = jwt.decode(token);
          console.log("📝 Decoded token without verification:", decoded);
        } catch (e) {
          // Ignore
        }
        
        throw new Error('Invalid token with both secrets');
      }
    }

    console.log("✅ Token decoded:", { id: decoded.id, role: decoded.role });

    // Check role
    if (decoded.role !== "company") {
      console.log("❌ Wrong role:", decoded.role);
      return res.status(403).json({
        success: false,
        message: "Access denied. Company role required.",
      });
    }

    // Get company from database
    const company = await Company.findById(decoded.id).select("-password");
    
    if (!company) {
      console.log("❌ Company not found for id:", decoded.id);
      return res.status(401).json({
        success: false,
        message: "Company not found",
      });
    }

    console.log("🏢 Company found:", company.companyName);

    // Check if company is approved
    if (company.status !== "approved") {
      console.log("❌ Company not approved:", company.status);
      return res.status(403).json({
        success: false,
        message: "Company account not approved yet",
      });
    }

    // Check if company is verified - using isEmailVerified field
    if (!company.isEmailVerified && !company.isVerified) {
      console.log("❌ Company not verified");
      return res.status(403).json({
        success: false,
        message: "Company account not verified",
      });
    }

    req.company = company;
    console.log("✅ Company authenticated successfully");
    next();

  } catch (error) {
    console.error("❌ Auth error:", error.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};
export const authenticateCompany = async (req, res, next) => {
  try {
    // Your company authentication logic here
    const token = req.cookies.companyToken || req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Find company
    const company = await Company.findById(decoded.id);
    if (!company) {
      return res.status(401).json({ success: false, message: 'Company not found' });
    }
    
    req.company = company;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};