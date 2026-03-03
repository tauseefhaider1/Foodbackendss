import { z } from "zod";

// Existing schemas...

export const companyApplySchema = z.object({
  companyName: z.string()
    .min(2, "Company name must be at least 2 characters")
    .max(100, "Company name cannot exceed 100 characters"),
  
  email: z.string()
    .email("Invalid email format")
    .min(5, "Email must be at least 5 characters")
    .max(100, "Email cannot exceed 100 characters"),
  
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password cannot exceed 100 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
  
  phone: z.string()
    .min(10, "Phone number must be at least 10 characters")
    .max(20, "Phone number cannot exceed 20 characters"),
  
  website: z.string()
    .url("Invalid website URL")
    .max(200, "Website URL too long")
    .optional()
    .or(z.literal('')),
  
  description: z.string()
    .min(50, "Description must be at least 50 characters")
    .max(1000, "Description cannot exceed 1000 characters"),
  
  industry: z.enum(["technology", "healthcare", "finance", "education", "retail", "other"], {
    errorMap: () => ({ message: "Please select a valid industry" })
  }),
  
  companySize: z.enum(["1-10", "11-50", "51-200", "201-500", "501+"], {
    errorMap: () => ({ message: "Please select a valid company size" })
  }),
  
  address: z.string()
    .min(10, "Address must be at least 10 characters")
    .max(200, "Address cannot exceed 200 characters")
});

// For login
export const companyLoginSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(1, "Password is required")
});