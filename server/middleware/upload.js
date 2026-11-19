const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'application/pdf': '.pdf',
};

const uploadsDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename(_req, file, cb) {
    cb(null, crypto.randomUUID() + EXT[file.mimetype]);
  },
});

function fileFilter(_req, file, cb) {
  if (EXT[file.mimetype]) {
    cb(null, true);
  } else {
    const err = new Error('Unsupported file type');
    err.status = 400;
    cb(err, false);
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

module.exports = upload.single('file');
