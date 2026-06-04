// routes/upload.js

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { authorizeRoles } = require('../middleware/rbac');
const logger = require('../utils/logger');

/**
 * File Upload Routes (Documents, logos, etc.).
 */

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Invalid file type'));
  }
});

// Single file upload
router.post('/', 
  authorizeRoles('principal', 'teacher'),
  upload.single('file'),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    res.json({
      success: true,
      file: {
        filename: req.file.filename,
        path: `/uploads/${req.file.filename}`,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
  }
);

// Multiple files
router.post('/multiple', 
  authorizeRoles('principal'),
  upload.array('files', 5),
  (req, res) => {
    res.json({
      success: true,
      files: req.files.map(file => ({
        filename: file.filename,
        path: `/uploads/${file.filename}`
      }))
    });
  }
);

module.exports = router;
