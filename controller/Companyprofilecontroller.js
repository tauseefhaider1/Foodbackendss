// // // controllers/companyProfile.controller.js
// // import Company from "../models/companymodel.js"; // Adjust path as needed

// // export const getMyCompanyProfile = async (req, res) => {
// //   try {
// //     // Get company ID from authenticated user (req.company or req.user)
// //     // This depends on how you set up your authentication middleware
// //     const companyId = req.company?.id || req.user?.id;
    
// //     if (!companyId) {
// //       return res.status(401).json({ 
// //         success: false, 
// //         message: "Not authenticated" 
// //       });
// //     }

// //     // Find company and exclude password
// //     const company = await Company.findById(companyId)
// //       .select("-password") // Exclude password
// //       .lean(); // Convert to plain JavaScript object for better performance

// //     if (!company) {
// //       return res.status(404).json({ 
// //         success: false, 
// //         message: "Company profile not found" 
// //       });
// //     }

// //     // You might want to add additional computed fields
// //     const profileData = {
// //       ...company,
// //       // Add any computed fields here
// //       fullAddress: company.address ? company.address : null,
// //       isActive: company.isActive ?? true,
// //       // Format dates if needed
// //       joinedDate: company.createdAt?.toISOString().split('T')[0],
// //       lastActive: company.updatedAt?.toISOString().split('T')[0]
// //     };

// //     res.json({
// //       success: true,
// //       profile: profileData
// //     });

// //   } catch (error) {
// //     console.error("Error fetching company profile:", error);
    
// //     res.status(500).json({ 
// //       success: false, 
// //       message: "Failed to fetch company profile",
// //       error: process.env.NODE_ENV === 'development' ? error.message : undefined
// //     });
// //   }
// // };

// // // Optional: Get company profile by ID (for public viewing)
// // export const getCompanyProfileById = async (req, res) => {
// //   try {
// //     const { companyId } = req.params;

// //     const company = await Company.findById(companyId)
// //       .select("-password -__v -rejectionReason -approvedBy") // Exclude sensitive data
// //       .lean();

// //     if (!company) {
// //       return res.status(404).json({ 
// //         success: false, 
// //         message: "Company not found" 
// //       });
// //     }

// //     // For public profile, only show verified companies or specific fields
// //     if (!company.isVerified) {
// //       return res.status(403).json({ 
// //         success: false, 
// //         message: "Company profile not available" 
// //       });
// //     }

//     // Remove sensitive information for public view
//     const publicProfile = {
//       companyName: company.companyName,
//       description: company.description,
//       industry: company.industry,
//       companySize: company.companySize,
//       website: company.website,
//       avatar: company.avatar,
//       address: company.address,
//       isVerified: company.isVerified,
//       totalJobsPosted: company.totalJobsPosted || 0,
//       activeJobs: company.activeJobs || 0,
//       joinedDate: company.createdAt?.toISOString().split('T')[0]
//     };

//     res.json({
//       success: true,
//       profile: publicProfile
//     });

//   } catch (error) {
//     console.error("Error fetching company profile:", error);
    
//     res.status(500).json({ 
//       success: false, 
//       message: "Failed to fetch company profile" 
//     });
//   }
// };

// // Update company profile
// export const updateCompanyProfile = async (req, res) => {
//   try {
//     const companyId = req.company?.id || req.user?.id;
    
//     // Fields that can be updated
//     const allowedUpdates = [
//       'companyName',
//       'description',
//       'phone',
//       'website',
//       'industry',
//       'companySize',
//       'address',
//       'avatar'
//     ];

//     // Filter only allowed fields from request body
//     const updates = {};
//     Object.keys(req.body).forEach(key => {
//       if (allowedUpdates.includes(key) && req.body[key] !== undefined) {
//         updates[key] = req.body[key];
//       }
//     });

//     // If there's a new avatar file
//     if (req.file) {
//       updates.avatar = `/uploads/companies/logos/${req.file.filename}`;
//     }

//     const updatedCompany = await Company.findByIdAndUpdate(
//       companyId,
//       updates,
//       { 
//         new: true, // Return updated document
//         runValidators: true, // Run schema validations
//         select: '-password' // Exclude password
//       }
//     );

//     if (!updatedCompany) {
//       return res.status(404).json({ 
//         success: false, 
//         message: "Company not found" 
//       });
//     }

//     res.json({
//       success: true,
//       message: "Profile updated successfully",
//       profile: updatedCompany
//     });

//   } catch (error) {
//     console.error("Error updating company profile:", error);
    
//     res.status(500).json({ 
//       success: false, 
//       message: "Failed to update profile" 
//     });
//   }
// };

// // Check if company can post jobs
// export const checkCompanyStatus = async (req, res) => {
//   try {
//     const companyId = req.company?.id || req.user?.id;

//     const company = await Company.findById(companyId)
//       .select('isVerified isActive totalJobsPosted activeJobs');

//     if (!company) {
//       return res.status(404).json({ 
//         success: false, 
//         message: "Company not found" 
//       });
//     }

//     res.json({
//       success: true,
//       data: {
//         isVerified: company.isVerified,
//         isActive: company.isActive,
//         canPostJobs: company.isVerified && company.isActive,
//         totalJobsPosted: company.totalJobsPosted || 0,
//         activeJobs: company.activeJobs || 0,
//         remainingJobSlots: company.isVerified ? (company.activeJobs < 10 ? 10 - company.activeJobs : 0) : 0
//       }
//     });

//   } catch (error) {
//     console.error("Error checking company status:", error);
    
//     res.status(500).json({ 
//       success: false, 
//       message: "Failed to check company status" 
//     });
//   }
// };