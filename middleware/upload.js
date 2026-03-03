import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Allowed file types with better organization
const ALLOWED_TYPES = {
  images: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'],
  documents: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  all: [] // Will be populated below
};
ALLOWED_TYPES.all = [...ALLOWED_TYPES.images, ...ALLOWED_TYPES.documents];

// Maximum file sizes for different types
const MAX_FILE_SIZES = {
  images: 5 * 1024 * 1024, // 5MB
  documents: 10 * 1024 * 1024, // 10MB
  default: 5 * 1024 * 1024
};

// Create upload directories if they don't exist
const createUploadDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`📁 Created upload directory: ${dirPath}`);
  }
};

// Base upload directory
const baseUploadDir = path.join(__dirname, '../uploads');

// Create subdirectories for different types and purposes
const uploadDirs = {
  users: {
    avatars: path.join(baseUploadDir, 'users/avatars'),
    resumes: path.join(baseUploadDir, 'users/resumes'),
    documents: path.join(baseUploadDir, 'users/documents')
  },
  companies: {
    logos: path.join(baseUploadDir, 'companies/logos'),
    banners: path.join(baseUploadDir, 'companies/banners'),
    documents: path.join(baseUploadDir, 'companies/documents')
  },
  jobs: {
    attachments: path.join(baseUploadDir, 'jobs/attachments')
  },
  temp: path.join(baseUploadDir, 'temp')
};

// Create all directories
Object.values(uploadDirs).forEach(dir => {
  if (typeof dir === 'string') {
    createUploadDir(dir);
  } else {
    Object.values(dir).forEach(subDir => createUploadDir(subDir));
  }
});

// Configure storage with dynamic path based on upload type
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let uploadPath = uploadDirs.temp; // default temp
    
    // Determine upload directory based on upload type and purpose
    if (req.uploadType === 'user') {
      if (req.uploadPurpose === 'avatar') {
        uploadPath = uploadDirs.users.avatars;
      } else if (req.uploadPurpose === 'resume') {
        uploadPath = uploadDirs.users.resumes;
      } else {
        uploadPath = uploadDirs.users.documents;
      }
    } else if (req.uploadType === 'company') {
      if (req.uploadPurpose === 'logo') {
        uploadPath = uploadDirs.companies.logos;
      } else if (req.uploadPurpose === 'banner') {
        uploadPath = uploadDirs.companies.banners;
      } else {
        uploadPath = uploadDirs.companies.documents;
      }
    } else if (req.uploadType === 'job') {
      uploadPath = uploadDirs.jobs.attachments;
    } else if (req.query.type === 'user') {
      uploadPath = uploadDirs.users.avatars;
    } else if (req.query.type === 'company') {
      uploadPath = uploadDirs.companies.logos;
    }
    
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Create unique filename with original extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname).toLowerCase();
    
    // Sanitize original filename (remove special characters, spaces)
    const sanitizedName = path.basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9]/g, '-')
      .toLowerCase();
    
    // Add type prefix for easier identification
    let prefix = 'file';
    if (req.uploadType === 'user') {
      prefix = req.uploadPurpose === 'avatar' ? 'user-avatar' : 'user-doc';
    } else if (req.uploadType === 'company') {
      prefix = req.uploadPurpose === 'logo' ? 'company-logo' : 'company-doc';
    } else if (req.uploadType === 'job') {
      prefix = 'job-attachment';
    } else if (req.query.type === 'user') {
      prefix = 'user-avatar';
    } else if (req.query.type === 'company') {
      prefix = 'company-logo';
    }
    
    // Combine sanitized name with unique suffix
    const filename = sanitizedName 
      ? `${prefix}-${sanitizedName}-${uniqueSuffix}${ext}`
      : `${prefix}-${uniqueSuffix}${ext}`;
    
    cb(null, filename);
  }
});

// File filter with better error messages
const fileFilter = (req, file, cb) => {
  // Check file type based on purpose
  let allowedTypes = ALLOWED_TYPES.images; // default to images
  
  if (req.uploadPurpose === 'resume' || req.uploadPurpose === 'document') {
    allowedTypes = ALLOWED_TYPES.documents;
  } else if (req.uploadPurpose === 'avatar' || req.uploadPurpose === 'logo' || req.uploadPurpose === 'banner') {
    allowedTypes = ALLOWED_TYPES.images;
  }
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const allowedExt = allowedTypes.map(t => t.split('/')[1]).join(', ');
    cb(new Error(`Invalid file type for ${req.uploadPurpose || 'upload'}. Allowed types: ${allowedExt}`), false);
  }
};

// Dynamic limits based on upload purpose
const getLimits = (req) => {
  if (req.uploadPurpose === 'resume' || req.uploadPurpose === 'document') {
    return { fileSize: MAX_FILE_SIZES.documents };
  }
  return { fileSize: MAX_FILE_SIZES.images };
};

// Create multer instance with configuration
const upload = multer({
  storage: storage,
  limits: {
    fileSize: MAX_FILE_SIZES.default,
  },
  fileFilter: fileFilter
});

// Helper to delete uploaded file if something goes wrong
export const deleteUploadedFile = (file) => {
  if (file && file.path) {
    try {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
        console.log('✅ Deleted uploaded file:', path.basename(file.path));
      }
    } catch (err) {
      console.error('❌ Error deleting file:', err.message);
    }
  }
};

// Helper to delete multiple uploaded files
export const deleteUploadedFiles = (files) => {
  if (files && Array.isArray(files)) {
    files.forEach(file => deleteUploadedFile(file));
  } else if (files) {
    deleteUploadedFile(files);
  }
};

// Helper to get file URL
export const getFileUrl = (req, filename, type = 'user', purpose = 'avatar') => {
  if (!filename) return null;
  
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  
  if (type === 'user') {
    if (purpose === 'avatar') {
      return `${baseUrl}/uploads/users/avatars/${filename}`;
    } else if (purpose === 'resume') {
      return `${baseUrl}/uploads/users/resumes/${filename}`;
    }
    return `${baseUrl}/uploads/users/documents/${filename}`;
  } else if (type === 'company') {
    if (purpose === 'logo') {
      return `${baseUrl}/uploads/companies/logos/${filename}`;
    } else if (purpose === 'banner') {
      return `${baseUrl}/uploads/companies/banners/${filename}`;
    }
    return `${baseUrl}/uploads/companies/documents/${filename}`;
  } else if (type === 'job') {
    return `${baseUrl}/uploads/jobs/attachments/${filename}`;
  }
  
  return `${baseUrl}/uploads/${filename}`;
};

// Helper to get file path for database storage
export const getFilePath = (filename, type = 'user', purpose = 'avatar') => {
  if (!filename) return null;
  
  if (type === 'user') {
    if (purpose === 'avatar') {
      return `/uploads/users/avatars/${filename}`;
    } else if (purpose === 'resume') {
      return `/uploads/users/resumes/${filename}`;
    }
    return `/uploads/users/documents/${filename}`;
  } else if (type === 'company') {
    if (purpose === 'logo') {
      return `/uploads/companies/logos/${filename}`;
    } else if (purpose === 'banner') {
      return `/uploads/companies/banners/${filename}`;
    }
    return `/uploads/companies/documents/${filename}`;
  } else if (type === 'job') {
    return `/uploads/jobs/attachments/${filename}`;
  }
  
  return `/uploads/${filename}`;
};

// Middleware to set upload type and purpose
export const setUploadType = (type, purpose = null) => {
  return (req, res, next) => {
    req.uploadType = type;
    if (purpose) {
      req.uploadPurpose = purpose;
    }
    next();
  };
};

// Middleware to handle upload errors
export const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        success: false, 
        error: `File too large. Max size is ${MAX_FILE_SIZES.default / (1024 * 1024)}MB` 
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ 
        success: false, 
        error: 'Unexpected field name' 
      });
    }
    return res.status(400).json({ success: false, error: err.message });
  } else if (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
  next();
};

// Export configured multer instance
export default upload;

// Export convenience middlewares for specific types and purposes
export const uploadUserAvatar = upload.single('avatar');
export const uploadUserResume = upload.single('resume');
export const uploadUserDocument = upload.single('document');

export const uploadCompanyLogo = upload.single('logo');
export const uploadCompanyBanner = upload.single('banner');
export const uploadCompanyDocument = upload.single('document');

export const uploadJobAttachment = upload.single('attachment');

// Export for multiple file uploads
export const uploadUserAvatars = upload.array('avatars', 5);
export const uploadUserDocuments = upload.array('documents', 10);
export const uploadCompanyLogos = upload.array('logos', 5);
export const uploadCompanyDocuments = upload.array('documents', 10);
export const uploadJobAttachments = upload.array('attachments', 5);

// Export allowed types for reference
export const allowedTypes = ALLOWED_TYPES;
export const maxFileSizes = MAX_FILE_SIZES;