import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createClient } from "redis";
import path from "path";
import { fileURLToPath } from "url";
import http from "http";
import fs from "fs";
import multer from "multer";

// Routes
import userRoutes from "./router/user.js";
import companyRoutes from "./router/Companyroutes.js";
import adminRoutes from "./router/Adminroutes.js";
import AuthRoutes from "./router/Authroutes.js";

// -------------------------- APP & SERVER --------------------------
const app = express();
const port = process.env.PORT || 3000;
const server = http.createServer(app);

// __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// -------------------------- REDIS --------------------------
const redisUrl = process.env.REDIS_URL;
if (!redisUrl) {
  console.error("❌ REDIS_URL is missing");
  process.exit(1);
}

export const redisClient = createClient({ url: redisUrl });
redisClient.on("error", (err) => console.error("❌ Redis Error:", err));
await redisClient.connect();
console.log("✅ Connected to Redis");

// -------------------------- MIDDLEWARES --------------------------
app.use(cookieParser());
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// -------------------------- UPLOAD DIRECTORIES --------------------------
const uploadDirs = [
  path.join(__dirname, "uploads/avatars"),
  path.join(__dirname, "uploads/resumes"),
  path.join(__dirname, "uploads/pdfs"),
];

uploadDirs.forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`📁 Created ${dir} directory`);
  }
});

// Serve uploads as static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
console.log("📁 Serving static files from:", path.join(__dirname, "uploads"));

// -------------------------- ROUTES --------------------------
app.use("/api/auth", AuthRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/company", companyRoutes);

// -------------------------- PDF TEXT VIEW ROUTE --------------------------
import Application from "./models/Application.js"; // Make sure your Application model is imported

// app.get("/api/users/applications/:applicationId/resume-text", async (req, res) => {
//   try {
//     const applicationId = req.params.applicationId;

//     const appDoc = await Application.findById(applicationId);
//     if (!appDoc || !appDoc.resume) {
//       return res.status(404).json({ success: false, message: "Resume not found" });
//     }

//     const resumePath = path.join(__dirname, "uploads/resumes", appDoc.resume);
//     if (!fs.existsSync(resumePath)) {
//       return res.status(404).json({ success: false, message: "Resume file missing" });
//     }

//     const dataBuffer = fs.readFileSync(resumePath);
//     const pdf = await import("pdf-parse");
//     const data = await pdf.default(dataBuffer);

//     res.json({ success: true, text: data.text });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ success: false, message: "Error extracting PDF text" });
//   }
// });

// -------------------------- PDF UPLOAD & EXTRACTION --------------------------
const pdfStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, "uploads/pdfs")),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const pdfUpload = multer({ storage: pdfStorage });

app.post("/api/upload/pdf", pdfUpload.single("pdf"), async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: "No file uploaded" });

  try {
    const dataBuffer = fs.readFileSync(req.file.path);
    const pdf = await import("pdf-parse");
    const data = await pdf.default(dataBuffer);

    res.json({ success: true, text: data.text });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Error reading PDF" });
  }
});

// -------------------------- MONGODB --------------------------
const mongoUrl = process.env.MONGO_URL;
if (!mongoUrl) {
  console.error("❌ MONGO_URL is missing");
  process.exit(1);
}

mongoose
  .connect(mongoUrl)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  });

// -------------------------- SOCKET.IO --------------------------
import { Server } from "socket.io";
const io = new Server(server, {
  cors: { origin: "http://localhost:5173", credentials: true },
});

io.use((socket, next) => {
  const { token, userId, userType } = socket.handshake.auth;
  if (!token || !userId) return next(new Error("Authentication required"));
  socket.userId = userId;
  socket.userType = userType;
  next();
});

io.on("connection", (socket) => {
  console.log(`🔌 Socket connected: ${socket.userId} (${socket.userType})`);
  if (socket.userId) socket.join(`user-${socket.userId}`);

  socket.on("status-updated", (data) => {
    io.to(`user-${data.userId}`).emit("status-updated", {
      applicationId: data.applicationId,
      newStatus: data.newStatus,
      jobTitle: data.jobTitle,
      companyName: data.companyName,
      timestamp: new Date(),
    });
  });

  socket.on("disconnect", () => {
    console.log(`🔌 Socket disconnected: ${socket.userId}`);
  });
});

export { io };

// -------------------------- HEALTH CHECK --------------------------
app.get("/", (req, res) => {
  res.json({ message: "Server is running", status: "OK", time: new Date().toISOString() });
});

// -------------------------- 404 HANDLER --------------------------
app.use((req, res) => res.status(404).json({ success: false, message: "Route not found" }));

// -------------------------- START SERVER --------------------------
server.listen(port, () => {
  console.log(`🚀 Server running at http://localhost:${port}`);
  console.log("🔌 Socket.IO ready for real-time updates");
  console.log(`📁 Uploads directory: ${path.join(__dirname, "uploads")}`);
});