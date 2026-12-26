const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  try {
    fs.mkdirSync(uploadDir, { recursive: true });
  } catch (e) {}
}

const ALLOWED_IMAGE_MIME_TYPES = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif'
};

const fileFilter = (req, file, cb) => {
  const mime = (file.mimetype || '').toLowerCase();
  if (ALLOWED_IMAGE_MIME_TYPES[mime]) {
    return cb(null, true);
  }
  const err = new Error('Only JPEG, PNG, WebP, or GIF image files are allowed.');
  err.status = 400;
  return cb(err, false);
};

const memoryStorage = multer.memoryStorage();
const rawMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter
});

const persistUploadedFile = (file) => {
  const mime = (file.mimetype || '').toLowerCase();
  const safeExt = ALLOWED_IMAGE_MIME_TYPES[mime] || '.jpg';
  const safeField = String(file.fieldname || 'image').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `${safeField}-${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`;
  file.filename = filename;

  const localPath = path.join(uploadDir, filename);
  try {
    fs.writeFileSync(localPath, file.buffer);
  } catch (e) {}

  file.dataUrl = `data:${mime || 'image/jpeg'};base64,${file.buffer.toString('base64')}`;
};

const uploadMiddleware = (fieldname) => {
  return (req, res, next) => {
    rawMulter.single(fieldname)(req, res, (err) => {
      if (err) return next(err);
      if (req.file) {
        persistUploadedFile(req.file);
      }
      return next();
    });
  };
};

const uploadAnyMiddleware = () => {
  return (req, res, next) => {
    rawMulter.any()(req, res, (err) => {
      if (err) return next(err);
      if (req.files && req.files.length > 0) {
        req.files.forEach(persistUploadedFile);
      }
      return next();
    });
  };
};

module.exports = {
  single: uploadMiddleware,
  any: uploadAnyMiddleware
};
