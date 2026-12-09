import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/apiError';

const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export const paymentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowed.has(file.mimetype)) {
      callback(new AppError('Only JPEG, PNG, WEBP, or PDF receipts are accepted', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    callback(null, true);
  },
}).single('receipt');
