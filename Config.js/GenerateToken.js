import jwt from "jsonwebtoken";
import { redisClient } from "../index.js";

export const generateToken = async (id, res) => {
  // Get the secrets from environment variables with fallbacks
  const accessTokenSecret = process.env.ENV_SECRET || process.env.JWT_SECRET;
  const refreshTokenSecret = process.env.REFRESH_ENV_SECRET || process.env.JWT_REFRESH_SECRET;

  // DEBUG LOGS
  console.log("=== DEBUG: generateToken called ===");
  console.log("User ID:", id);
  console.log("ENV_SECRET exists:", !!process.env.ENV_SECRET);
  console.log("ENV_SECRET value length:", process.env.ENV_SECRET?.length || 0);
  console.log("REFRESH_ENV_SECRET exists:", !!process.env.REFRESH_ENV_SECRET);
  console.log("REFRESH_ENV_SECRET value length:", process.env.REFRESH_ENV_SECRET?.length || 0);
  console.log("JWT_SECRET exists:", !!process.env.JWT_SECRET);
  console.log("JWT_REFRESH_SECRET exists:", !!process.env.JWT_REFRESH_SECRET);
  console.log("accessTokenSecret:", accessTokenSecret ? "SET" : "NOT SET");
  console.log("refreshTokenSecret:", refreshTokenSecret ? "SET" : "NOT SET");
  console.log("accessTokenSecret type:", typeof accessTokenSecret);
  console.log("refreshTokenSecret type:", typeof refreshTokenSecret);
  console.log("================================");

  if (!accessTokenSecret || !refreshTokenSecret) {
    console.error("ERROR: One or both secrets are missing!");
    console.error("accessTokenSecret:", accessTokenSecret);
    console.error("refreshTokenSecret:", refreshTokenSecret);
    throw new Error("JWT secrets are not configured properly");
  }

  try {
    // 1️⃣ Access Token
    console.log("Creating access token...");
    const accessToken = jwt.sign(
      { id },
      accessTokenSecret,
      { expiresIn: "15m" }
    );
    console.log("Access token created successfully");

    // 2️⃣ Refresh Token
    console.log("Creating refresh token...");
    const refreshToken = jwt.sign(
      { id },
      refreshTokenSecret,
      { expiresIn: "7d" }
    );
    console.log("Refresh token created successfully");

    // 3️⃣ Store refresh token in Redis
    const refreshTokenKey = `refresh_token:${id}`;
    console.log("Storing in Redis with key:", refreshTokenKey);
    await redisClient.setEx(
      refreshTokenKey,
      7 * 24 * 60 * 60, // 7 days
      refreshToken
    );
    console.log("Stored in Redis successfully");

    // 4️⃣ Set cookies
    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "none",
      maxAge: 15 * 60 * 1000,
    });

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "none",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    console.log("Tokens generated and cookies set successfully");
    return accessToken;
    
  } catch (error) {
    console.error("ERROR in generateToken:", error.message);
    console.error("Stack trace:", error.stack);
    throw error;
  }
};