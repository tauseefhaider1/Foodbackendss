import { registerschema, loginschema } from "../Config.js/Zod.js";
import { redisClient } from "../index.js";
import trycatch from "../middleware/trycatch.js";
import bcrypt from "bcrypt";
import User from "../models/usermodel.js";
import crypto from "crypto";
import sendMail from "../Config.js/SendMail.js";
import { getOtpHtml } from "../Config.js/getOtpHtml.js";
import { generateToken } from "../Config.js/generateToken.js";
import jwt from "jsonwebtoken"; // Add this import
import generateTokens from "../utils/generatetoken.js";

import { deleteUploadedFile, getFilePath } from "../middleware/upload.js";

////////////////////////////////////
// REGISTER USER
////////////////////////////////////
export const registerUser = trycatch(async (req, res) => {
  let avatarPath = null;
  let avatarFilename = null;

  // Handle uploaded file if exists
  if (req.file) {
    avatarFilename = req.file.filename;
    avatarPath = getFilePath(req.file.filename, 'user');
    console.log('📸 Avatar uploaded:', avatarPath);
  }

  try {
    // Parse skills if they were sent as JSON string
    let skills = [];
    if (req.body.skills) {
      try {
        skills = JSON.parse(req.body.skills);
      } catch (e) {
        skills = req.body.skills ? [req.body.skills] : [];
      }
    }

    // 1️⃣ Validate incoming request body
    const validation = registerschema.safeParse({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
      profession: req.body.profession,
      bio: req.body.bio,
      skills: skills
    });

    if (!validation.success) {
      if (req.file) deleteUploadedFile(req.file);
      
      const errors = validation.error.issues.map(issue => ({
        field: issue.path[0],
        message: issue.message,
      }));
      return res.status(400).json({ success: false, errors });
    }

    // 2️⃣ Extract validated user input
    const { name, email, password, profession, bio } = validation.data;

    // 3️⃣ Apply rate limiting
    const clientIp = req.ip || req.connection.remoteAddress;
    const rateLimitKey = `register-rate-limit:${clientIp}:${email}`;
    const rateLimit = await redisClient.get(rateLimitKey);
    
    if (rateLimit) {
      if (req.file) deleteUploadedFile(req.file);
      
      const ttl = await redisClient.ttl(rateLimitKey);
      return res.status(429).json({ 
        message: `Too many requests, try again in ${ttl} seconds`,
        retryAfter: ttl 
      });
    }

    // 4️⃣ Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      if (req.file) deleteUploadedFile(req.file);
      
      return res.status(400).json({ 
        success: false, 
        message: "User already exists. Please login instead." 
      });
    }

    // 5️⃣ Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 6️⃣ Generate verification token
    const verifyToken = crypto.randomBytes(32).toString("hex");
    const verifyKey = `user:verify:${verifyToken}`;

    // 7️⃣ Store user data in Redis with all fields
    const dataToStore = JSON.stringify({ 
      name, 
      email, 
      password: hashedPassword,
      profession: profession || '',
      bio: bio || '',
      skills: skills || [],
      avatar: avatarPath,
      avatarFilename: avatarFilename, // Store filename for potential cleanup
      createdAt: new Date().toISOString()
    });
    
    await redisClient.set(verifyKey, dataToStore, { EX: 300 });

    // 8️⃣ Create verification link
    const verifyLink = `${process.env.FRONTEND_URL}/verify-email?token=${verifyToken}&type=user`;

    // 9️⃣ Send verification email
    const subject = "Verify your email";
    const html = `
      <h2>Email Verification</h2>
      <p>Hello ${name},</p>
      <p>Click the button below to verify your email:</p>
      <a href="${verifyLink}" style="display: inline-block; padding: 10px 20px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 5px;">Verify Email</a>
      <p>This link will expire in 5 minutes.</p>
      ${profession ? `<p>💼 Profession: ${profession}</p>` : ''}
      ${skills.length > 0 ? `<p>🛠️ Skills: ${skills.join(', ')}</p>` : ''}
      ${avatarPath ? '<p>📸 Profile picture uploaded</p>' : ''}
    `;

    try {
      await sendMail({ email, subject, html });
    } catch (error) {
      await redisClient.del(verifyKey);
      if (req.file) deleteUploadedFile(req.file);
      
      return res.status(500).json({
        success: false,
        message: "Failed to send verification email. Please try again."
      });
    }

    // 1️⃣0️⃣ Apply cooldown
    await redisClient.set(rateLimitKey, "true", { EX: 60 });

    // 1️⃣1️⃣ Respond success
    res.status(201).json({
      success: true,
      message: "Verification email sent",
    });

  } catch (error) {
    if (req.file) deleteUploadedFile(req.file);
    throw error;
  }
});

////////////////////////////////////
// VERIFY USER EMAIL
////////////////////////////////////
export const verifyUserEmail = trycatch(async (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).json({ message: "Token required" });
  }

  const verifyKey = `user:verify:${token}`;
  const storedData = await redisClient.get(verifyKey);

  if (!storedData) {
    return res.json({
      success: true,
      message: "Email already verified or link expired"
    });
  }

  // Parse all user data
  const userData = JSON.parse(storedData);
  const { name, email, password, profession, bio, skills, avatar, avatarFilename } = userData;
  
  console.log('📝 Processing user verification for:', { 
    email, 
    name, 
    profession,
    skillsCount: skills?.length || 0,
    hasAvatar: !!avatar
  });

  // Check if user already exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    await redisClient.del(verifyKey);
    
    // Clean up orphaned avatar file
    if (avatarFilename) {
      deleteUploadedFile({ path: path.join(process.cwd(), 'uploads', 'users', 'avatars', avatarFilename) });
    }
    
    return res.json({
      success: true,
      message: "Email already verified"
    });
  }

  // Create user with all fields
  const userToCreate = {
    name,
    email,
    password,
    profession: profession || '',
    bio: bio || '',
    skills: skills || [],
    isVerified: true,
    isActive: true,
    role: 'user',
  };

  if (avatar) {
    userToCreate.avatar = avatar;
  }

  try {
    const newUser = await User.create(userToCreate);
    console.log('✅ User created successfully:', {
      id: newUser._id,
      email: newUser.email,
      name: newUser.name
    });

    await redisClient.del(verifyKey);

    res.json({
      success: true,
      message: "Email verified successfully",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        profession: newUser.profession,
        skills: newUser.skills,
        avatar: newUser.avatar,
        isVerified: newUser.isVerified
      }
    });

  } catch (dbError) {
    console.error('❌ Error creating user:', dbError);
    
    // Clean up avatar on error
    if (avatarFilename) {
      deleteUploadedFile({ path: path.join(process.cwd(), 'uploads', 'users', 'avatars', avatarFilename) });
    }
    
    return res.status(500).json({
      success: false,
      message: "Failed to create user account. Please try again."
    });
  }
});
////////////////////////////////////
// LOGIN USER (SEND OTP)
////////////////////////////////////

export const loginUser = trycatch(async (req, res) => {

  // 1️⃣ Validate input
  const validation = loginschema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid input",
    });
  }

  const { email, password } = validation.data;

  // 2️⃣ Rate limit (safe)
  const clientIp = req.ip || req.connection?.remoteAddress;
  const rateLimitKey = `login-rate:${clientIp}:${email}`;

  if (redisClient?.isOpen) {
    const rateLimit = await redisClient.get(rateLimitKey);
    if (rateLimit) {
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Try later.",
      });
    }
  }

  // 3️⃣ Find user (IMPORTANT FIX)
  const existingUser = await User.findOne({ email }).select("+password");
  if (!existingUser) {
    return res.status(400).json({
      success: false,
      message: "Invalid credentials",
    });
  }

  // 4️⃣ Compare password
  const isMatch = await bcrypt.compare(password, existingUser.password);
  if (!isMatch) {
    return res.status(400).json({
      success: false,
      message: "Invalid credentials",
    });
  }

  // 5️⃣ Email verification
  if (!existingUser.isVerified) {
    return res.status(400).json({
      success: false,
      message: "Please verify your email first",
    });
  }

  // 6️⃣ Generate OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const hashedOtp = crypto
    .createHash("sha256")
    .update(otp)
    .digest("hex");

  // 7️⃣ Store OTP in Redis (safe)
  if (redisClient?.isOpen) {
    await redisClient.set(`otp:${email}`, hashedOtp, { EX: 300 });
    await redisClient.set(rateLimitKey, "true", { EX: 60 });
  }

  // 8️⃣ Send OTP email
  await sendMail({
    email,
    subject: "Your Login OTP",
    html: getOtpHtml({ otp }),
  });

  // 9️⃣ Response
  res.status(200).json({
    success: true,
    message: "OTP sent to email",
    email,
  });
});

////////////////////////////////////
// VERIFY LOGIN OTP
////////////////////////////////////
export const verifyLoginOtp = trycatch(async (req, res) => {

  // 1️⃣ Extract email and OTP
  const { email, otp } = req.body;
  console.log('🔍 [1] Verifying OTP for:', email);
  console.log('🔍 [1] Request headers:', req.headers);
  console.log('🔍 [1] Request cookies:', req.cookies);

  // 2️⃣ Validate input
  if (!email || !otp) {
    console.log('❌ [2] Missing data');
    return res.status(400).json({ message: "Missing data" });
  }
  console.log('✅ [2] Input validated');

  // 3️⃣ Fetch OTP from Redis
  const otpKey = `otp:${email}`;
  const storedOtp = await redisClient.get(otpKey);
  console.log('🔍 [3] Stored OTP exists:', !!storedOtp);

  // 4️⃣ OTP expired or invalid
  if (!storedOtp) {
    console.log('❌ [4] OTP expired for:', email);
    return res.status(400).json({ message: "OTP expired" });
  }
  console.log('✅ [4] OTP found in Redis');

  // 5️⃣ Hash input OTP and compare
  const hashedInputOtp = crypto.createHash("sha256").update(otp).digest("hex");
  const otpValid = hashedInputOtp === storedOtp;
  console.log('🔍 [5] OTP valid:', otpValid);
  
  if (!otpValid) {
    console.log('❌ [5] Invalid OTP for:', email);
    return res.status(400).json({ message: "Invalid OTP" });
  }
  console.log('✅ [5] OTP verified successfully');

  // 6️⃣ Clear OTP after success
  await redisClient.del(otpKey);
  console.log('✅ [6] OTP cleared from Redis');

  // 7️⃣ Fetch user from DB
  const existingUser = await User.findOne({ email });
  console.log('🔍 [7] User found:', existingUser ? existingUser._id : 'NO USER');
  
  if (!existingUser) {
    console.log('❌ [7] User not found for:', email);
    return res.status(400).json({ message: "User not found" });
  }
  console.log('✅ [7] User fetched:', existingUser._id);

  // 8️⃣ Generate JWT + cookie
  console.log('🔍 [8] About to generate token for user:', existingUser._id);
  console.log('🔍 [8] ACCESS_TOKEN_SECRET exists:', !!process.env.ACCESS_TOKEN_SECRET);
  
  try {
    const token = await generateTokens(existingUser._id, res);
    console.log('✅ [8] Token generated successfully:', token ? 'Token created' : 'No token');
    
    // Check what cookies were set
    const setCookieHeader = res.getHeaders()['set-cookie'];
    console.log('🔍 [8] Set-Cookie headers:', setCookieHeader);
    
    if (setCookieHeader) {
      console.log('✅ [8] Cookie headers present:', setCookieHeader);
    } else {
      console.log('❌ [8] NO COOKIE HEADERS SET!');
      console.log('🔍 [8] All response headers:', res.getHeaders());
    }
  } catch (tokenError) {
    console.error('❌ [8] Error generating token:', tokenError);
    return res.status(500).json({ success: false, message: "Error generating token" });
  }

  // 9️⃣ Respond success
  console.log('✅ [9] Sending success response');
  console.log('🔍 [9] Final response headers before send:', res.getHeaders());
  
  res.json({ success: true });
});
////////////////////////////////////
// LOGOUT USER
////////////////////////////////////
export const logoutUser = trycatch(async (req, res) => {
  // Get tokens from cookies
  const accessToken = req.cookies.accessToken;
  const refreshToken = req.cookies.refreshToken;
  
  // Clear cookies
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "none"
  });
  
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "none"
  });
  
  // Optional: Add refresh token to blacklist (if using)
  if (refreshToken) {
    try {
      // Decode refresh token to get user ID and expiry
      const decoded = jwt.decode(refreshToken);
      if (decoded && decoded.id) {
        const blacklistKey = `blacklist:refresh:${decoded.id}`;
        const expiresIn = decoded.exp ? decoded.exp - Math.floor(Date.now() / 1000) : 604800; // 7 days default
        
        if (expiresIn > 0) {
          await redisClient.setEx(blacklistKey, expiresIn, refreshToken);
          console.log(`Refresh token blacklisted for user ${decoded.id}`);
        }
      }
    } catch (error) {
      console.log("Error blacklisting refresh token:", error.message);
    }
  }
  
  // Optional: Clear any user session data
  if (req.user && req.user.id) {
    const userSessionKey = `user:session:${req.user.id}`;
    await redisClient.del(userSessionKey);
  }
  
  res.json({
    success: true,
    message: "Logged out successfully"
  });
});

////////////////////////////////////
// RESEND OTP
////////////////////////////////////
export const resendOtp = trycatch(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({
      success: false,
      message: "Email is required"
    });
  }

  // Rate limiting for resend
  const resendKey = `resend:${email}`;
  const resendCount = await redisClient.get(resendKey);
  
  if (resendCount && parseInt(resendCount) >= 3) {
    const ttl = await redisClient.ttl(resendKey);
    return res.status(429).json({
      success: false,
      message: `Maximum resend attempts reached. Try again in ${ttl} seconds.`
    });
  }

  // Check if user exists
  const existingUser = await User.findOne({ email });
  if (!existingUser) {
    return res.status(400).json({
      success: false,
      message: "User not found"
    });
  }

  // Generate new OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  console.log(`Resend OTP for ${email}: ${otp}`); // Remove in production

  // Hash and store
  const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
  const otpKey = `otp:${email}`;
  await redisClient.set(otpKey, hashedOtp, { EX: 300 });
  
  // Update resend counter
  await redisClient.incr(resendKey);
  await redisClient.expire(resendKey, 900); // 15 minutes window

  // Send email
  await sendMail({
    email,
    subject: "Your New Login OTP",
    html: getOtpHtml({ email, otp })
  });

  res.json({
    success: true,
    message: "New OTP sent to your email",
    expiresIn: "5 minutes"
  });
});

////////////////////////////////////
// GET CURRENT USER (Optional - for frontend)
////////////////////////////////////
export const getCurrentUser = trycatch(async (req, res) => {
  // This assumes you have auth middleware that sets req.user
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Not authenticated"
    });
  }
  
  const user = await User.findById(req.user.id).select('-password');
  
  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found"
    });
  }
  
  res.json({
    success: true,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      isVerified: user.isVerified,
      createdAt: user.createdAt
    }
  });
});