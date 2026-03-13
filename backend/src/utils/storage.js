import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { AppError } from './errors.js';

const ensureDirectory = (dirPath) => {
  if (fs.existsSync(dirPath)) return;
  fs.mkdirSync(dirPath, { recursive: true });
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Base de uploads: en producción usar UPLOADS_DIR (ej. /var/www/sistema/uploads)
const UPLOADS_BASE = process.env.UPLOADS_DIR || path.resolve(__dirname, '..', '..', 'uploads');
export const LOGOS_DIR = path.join(UPLOADS_BASE, 'logos');
export const PRODUCTOS_DIR = path.join(UPLOADS_BASE, 'productos');
export const CHEQUES_DIR = path.join(UPLOADS_BASE, 'cheques');

ensureDirectory(LOGOS_DIR);
ensureDirectory(PRODUCTOS_DIR);
ensureDirectory(CHEQUES_DIR);

const sanitizeFileName = (originalName = '', fallback = 'archivo') => {
  const baseName = originalName
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .replace(/\.(png|jpe?g|webp)$/i, '');
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1e6);
  return `${timestamp}-${random}-${baseName || fallback}`;
};

const logoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, LOGOS_DIR);
  },
  filename: (_req, file, cb) => {
    cb(null, `${sanitizeFileName(file.originalname, 'logo')}.png`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (file.mimetype !== 'image/png') {
    return cb(new AppError('Solo se permiten imágenes PNG para el logo', 400, 'INVALID_LOGO_TYPE'));
  }
  cb(null, true);
};

export const logoUpload = multer({
  storage: logoStorage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB
  },
});

const productoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, PRODUCTOS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    cb(null, `${sanitizeFileName(file.originalname, 'producto')}${ext}`);
  },
});

const productoFileFilter = (_req, file, cb) => {
  const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  if (!allowed.includes(file.mimetype)) {
    return cb(new AppError('Solo se permiten imágenes PNG, JPG o WEBP', 400, 'INVALID_PRODUCT_IMAGE_TYPE'));
  }
  cb(null, true);
};

export const productoImageUpload = multer({
  storage: productoStorage,
  fileFilter: productoFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
});

const chequeStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, CHEQUES_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.pdf';
    cb(null, `${sanitizeFileName(file.originalname, 'cheque')}${ext}`);
  },
});

const chequeFileFilter = (_req, file, cb) => {
  const allowed = [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'application/pdf'
  ];
  if (!allowed.includes(file.mimetype)) {
    return cb(
      new AppError(
        'Solo se permiten archivos PNG, JPG, WEBP o PDF para cheques',
        400,
        'INVALID_CHEQUE_FILE_TYPE'
      )
    );
  }
  cb(null, true);
};

export const chequeFileUpload = multer({
  storage: chequeStorage,
  fileFilter: chequeFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

export const deleteLogoFile = async (filename) => {
  if (!filename) return;
  const target = path.join(LOGOS_DIR, filename);
  try {
    await fsPromises.unlink(target);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`No se pudo eliminar el logo ${filename}: ${error.message}`);
    }
  }
};

export const deleteProductoImage = async (filename) => {
  if (!filename) return;
  const target = path.join(PRODUCTOS_DIR, filename);
  try {
    await fsPromises.unlink(target);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`No se pudo eliminar la imagen ${filename}: ${error.message}`);
    }
  }
};

export const deleteChequeFile = async (filename) => {
  if (!filename) return;
  const target = path.join(CHEQUES_DIR, filename);
  try {
    await fsPromises.unlink(target);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`No se pudo eliminar el archivo de cheque ${filename}: ${error.message}`);
    }
  }
};
