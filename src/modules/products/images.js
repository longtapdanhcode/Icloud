const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const multer = require('multer');
const sharp = require('sharp');
const cloudinary = require('cloudinary').v2;
const env = require('../../config/env');
const AppError = require('../../utils/AppError');
const sharedImages = new Set(Object.values(require('./sample-images.json')).map(image => image.key));

const directory = path.resolve(__dirname, '../../../.local-product-images');
const cloud = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
};
const configured = !env.isTest && Object.values(cloud).every(Boolean);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, fields: 1, fieldSize: 8192, files: 1 },
}).single('image');

function parsePhoto(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  upload(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError(413, 'IMAGE_SIZE', 'Ảnh không được vượt quá 5 MB.'));
    }
    try {
      if (err || !req.file) throw new Error();
      const product = JSON.parse(req.body.product);
      if (!product || typeof product !== 'object' || Array.isArray(product)) throw new Error();
      req.body = product;
    } catch {
      return next(AppError.badRequest('Kiểm tra lại ảnh và thông tin sản phẩm.'));
    }
    next();
  });
}

async function save(file) {
  if (!configured && env.isProduction) {
    throw new AppError(503, 'IMAGE_STORAGE', 'Chưa cấu hình lưu ảnh. Bỏ ảnh để lưu sản phẩm hoặc liên hệ quản trị viên.');
  }
  let bytes;
  try {
    const photo = sharp(file.buffer, { limitInputPixels: 25000000, failOn: 'error' });
    const { format, pages } = await photo.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format) || pages > 1 || file.mimetype !== 'image/' + format) {
      throw new Error();
    }
    bytes = await photo.rotate().resize(960, 960, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer();
  } catch {
    throw AppError.badRequest('Chọn ảnh JPG, PNG hoặc WebP hợp lệ, tối đa 25 megapixel.');
  }
  const id = randomUUID();
  if (!configured) {
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, id + '.webp'), bytes, { flag: 'wx' });
    return { url: '/product-images/' + id + '.webp', key: 'local/' + id };
  }
  try {
    const options = { ...cloud, public_id: 'inventory/' + id, overwrite: false, timeout: 30000 };
    const asset = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(options, (err, result) => err ? reject(err) : resolve(result))
        .on('error', reject).end(bytes);
    });
    return { url: asset.secure_url, key: asset.public_id };
  } catch {
    throw new AppError(502, 'IMAGE_UPLOAD', 'Không tải được ảnh lên. Hãy thử lại hoặc bỏ ảnh.');
  }
}

async function discard(key) {
  if (!key || sharedImages.has(key)) return;
  try {
    if (!env.isProduction && /^local\/[a-f0-9-]{36}$/.test(key)) {
      await fs.rm(path.join(directory, key.slice(6) + '.webp'), { force: true });
    } else if (configured && /^inventory\/[a-f0-9-]{36}$/.test(key)) {
      await cloudinary.uploader.destroy(key, { ...cloud, invalidate: true, timeout: 10000 });
    } else {
      throw new Error();
    }
  } catch {
    console.warn('[product-images] Cannot remove unused asset', key);
  }
}

module.exports = { directory, parsePhoto, save, discard };
