// import trycatch from "../middleware/trycatch.js";
// import { companyApplySchema } from "../Config.js/Nzod.js";
// import Company from "../models/companymodel.js"
// import bcrypt from "bcrypt";
// import { redisClient } from "../index.js"
// import { deleteUploadedFile, getFilePath } from "../middleware/upload.js";

// export const applyCompany = trycatch(async (req, res) => {
//   let logoPath = null;
//   let logoFilename = null;

//   // Handle uploaded logo if exists
//   if (req.file) {
//     logoFilename = req.file.filename;
//     logoPath = getFilePath(req.file.filename, 'company');
//   }

//   try {
//     // 1️⃣ Validate input
//     const validation = companyApplySchema.safeParse(req.body);

//     if (!validation.success) {
//       if (req.file) deleteUploadedFile(req.file);
      
//       const errors = validation.error.issues.map(issue => ({
//         field: issue.path[0],
//         message: issue.message,
//       }));

//       return res.status(400).json({
//         success: false,
//         errors
//       });
//     }

//     const {
//       companyName,
//       email,
//       password,
//       phone,
//       website,
//       description,
//       industry,
//       companySize,
//       address
//     } = validation.data;

//     // 2️⃣ Rate limiting
//     const clientIp = req.ip || req.connection.remoteAddress;
//     const rateLimitKey = `company-apply:${clientIp}:${email}`;

//     const rateLimit = await redisClient.get(rateLimitKey);
//     if (rateLimit) {
//       if (req.file) deleteUploadedFile(req.file);
      
//       const ttl = await redisClient.ttl(rateLimitKey);
//       return res.status(429).json({
//         success: false,
//         message: `Too many attempts. Try again in ${ttl}s`
//       });
//     }

//     // 3️⃣ Check if application already exists
//     const existingApplication = await Company.findOne({ email });
//     if (existingApplication) {
//       if (req.file) deleteUploadedFile(req.file);
      
//       return res.status(400).json({
//         success: false,
//         message: `Application already ${existingApplication.status}`
//       });
//     }

//     // Check if company name already has an application
//     const existingName = await Company.findOne({ companyName });
//     if (existingName) {
//       if (req.file) deleteUploadedFile(req.file);
      
//       return res.status(400).json({
//         success: false,
//         message: "Company name already has a pending application"
//       });
//     }

//     // 4️⃣ Hash password
//     const hashedPassword = await bcrypt.hash(password, 12);

//     // 5️⃣ Create application with all fields
//     const applicationData = {
//       companyName,
//       email,
//       password: hashedPassword,
//       phone,
//       website: website || null,
//       description,
//       industry,
//       companySize,
//       address,
//       status: 'pending',
//       isVerified: false
//     };

//     // Add logo if uploaded
//     if (logoPath) {
//       applicationData.logo = logoPath;
//     }

//     const application = await Company.create(applicationData);

//     // 6️⃣ Apply cooldown
//     await redisClient.set(rateLimitKey, "true", { EX: 60 });

//     // 7️⃣ Success response
//     return res.status(201).json({
//       success: true,
//       message: "Application submitted. Waiting for admin approval.",
//       company: {
//         id: application._id,
//         companyName: application.companyName,
//         email: application.email,
//         status: application.status
//       }
//     });

//   } catch (error) {
//     if (req.file) deleteUploadedFile(req.file);
    
//     // Handle MongoDB duplicate key error
//     if (error.code === 11000) {
//       const field = Object.keys(error.keyPattern)[0];
//       return res.status(400).json({
//         success: false,
//         message: `${field} already exists`
//       });
//     }
    
//     throw error;
//   }
// });