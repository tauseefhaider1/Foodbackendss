
import { registerschema } from "../Config.js/Zod.js";
import trycatch from "../middleware/trycatch.js";
import bcrypt from "bcrypt";

export const registerUser = trycatch(async (req, res) => {
  // 1️⃣ Validate input
  const validation = registerschema.safeParse(req.body);

  if (!validation.success) {
    const errors = validation.error.issues.map(issue => ({
      field: issue.path[0],
      message: issue.message,
    }));

    return res.status(400).json({
      success: false,
      errors,
    });
  }

  const { name, email, password } = validation.data;

  // 2️⃣ Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // TODO: Save user to DB here using parameterized queries / ORM
  // await db.query("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", [name, email, hashedPassword]);

  // 4️⃣ Success response
  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: {
      name,
      email,
    },
  });
});

