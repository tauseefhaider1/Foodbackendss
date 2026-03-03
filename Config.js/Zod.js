import { z } from 'zod';

export const registerschema = z.object({
  name: z.string()
    .trim()
    .min(3, "Name must be at least 3 characters")
    .max(50, "Name is too long")
    .regex(/^[a-zA-Z0-9 ]+$/, "Name can only contain letters and numbers"),

  email: z.string()
    .trim()
    .toLowerCase()
    .email("Invalid email address"),

  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number")
    .regex(/[@$!%*?&]/, "Password must contain a special character")
    .regex(/^\S*$/, "Password must not contain spaces")
    .refine(pwd => !["password", "12345678", "qwerty"].includes(pwd.toLowerCase()), {
      message: "Password is too common",
    }),

  // ✅ NEW: Profession field
  profession: z.string()
    .trim()
    .max(100, "Profession is too long")
    .optional()
    .default(""),

  // ✅ NEW: Bio field
  bio: z.string()
    .trim()
    .max(500, "Bio must be less than 500 characters")
    .optional()
    .default(""),

  // ✅ NEW: Skills array
  skills: z.array(z.string().trim())
    .max(20, "Too many skills")
    .optional()
    .default([])
});

export const loginschema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .email("Invalid email address"),

  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number")
    .regex(/[@$!%*?&]/, "Password must contain a special character")
    .regex(/^\S*$/, "Password must not contain spaces")
    .refine(pwd => !["password", "12345678", "qwerty"].includes(pwd.toLowerCase()), {
      message: "Password is too common",
    }),
});

export const companyApplySchema = z.object({
  companyName: z
    .string()
    .min(2, "Company name must be at least 2 characters")
    .max(100, "Company name too long")
    .trim(),

  email: z
    .string()
    .email("Invalid email format")
    .toLowerCase()
    .trim(),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(50, "Password too long")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain uppercase, lowercase and a number"
    ),

  phone: z
    .string()
    .max(20, "Phone number too long")
    .optional(),

  website: z
    .string()
    .url("Invalid website URL")
    .optional()
    .or(z.literal("")),

  description: z
    .string()
    .max(1000, "Description too long")
    .optional()
});