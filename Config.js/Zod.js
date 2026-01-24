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
});

