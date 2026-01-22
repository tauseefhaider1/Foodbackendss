import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import userRoutes from "./router/user.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// 
app.use("/api/users", userRoutes); // Note: Changed to "/api/users" for better API structure

// MongoDB connection
const mongourl = process.env.MONGO_URL;

if (!mongourl) {
  console.error("MONGO_URL is not defined in environment variables");
  process.exit(1);
}

mongoose.connect(mongourl)
  .then(() => {
    console.log('✅ MongoDB connected successfully');
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err);
  });

// Basic route for testing
app.get("/", (req, res) => {
  res.json({ 
    message: "Server is running",
    status: "OK",
    timestamp: new Date().toISOString()
  });
});

// 404 handler for undefined routes
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});



app.listen(port, () => {
  console.log(`🚀 Server is running on http://localhost:${port}`);
});