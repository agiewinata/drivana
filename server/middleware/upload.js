const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'application/pdf': '.pdf',
};

const DISPUTE_EXT = {
  ...EXT,
  'image/webp': '.webp',
  'text/plain': '.txt',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

const uploadsDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

function makeStorage(extMap) {
  return multer.diskStorage({
    destination: uploadsDir,
    filename(_req, file, cb) {
      cb(null, crypto.randomUUID() + extMap[file.mimetype]);
    },
  });
}

function makeFilter(extMap) {
  return function fileFilter(_req, file, cb) {
    if (extMap[file.mimetype]) {
      cb(null, true);
    } else {
      const err = new Error('Unsupported file type');
      err.status = 400;
      cb(err, false);
    }
  };
}

const docUpload = multer({
  storage: makeStorage(EXT),
  fileFilter: makeFilter(EXT),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const disputeUpload = multer({
  storage: makeStorage(DISPUTE_EXT),
  fileFilter: makeFilter(DISPUTE_EXT),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
});

const singleUpload = docUpload.single('file');

singleUpload.disputeFiles = function optionalDisputeFiles(req, res, next) {
  if (req.is('multipart/form-data')) {
    return disputeUpload.array('files', 5)(req, res, next);
  }
  next();
};

module.exports = singleUpload;
