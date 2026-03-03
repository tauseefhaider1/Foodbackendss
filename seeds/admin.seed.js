import mongoose from "mongoose";
import bcrypt from "bcrypt";
import dotenv from "dotenv";
import Admin from "../models/Admin.model.js";

dotenv.config();

await mongoose.connect(process.env.MONGO_URL);
console.log("DB connected");

const createAdmin = async () => {
  const hashed = await bcrypt.hash("123456", 10);

  await Admin.create({
    email: "admin@gmail.com",
    password: hashed,
    role: "admin",
  });

  console.log("Admin created successfully");
  process.exit(0);
};

createAdmin();
