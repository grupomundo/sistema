import { logoUpload } from '../utils/storage.js';

const singleLogoUpload = logoUpload.single('logo');

const isMultipartRequest = (req) =>
  typeof req.headers['content-type'] === 'string' &&
  req.headers['content-type'].includes('multipart/form-data');

export const handleLogoUpload = (req, res, next) => {
  if (!isMultipartRequest(req)) {
    return next();
  }

  singleLogoUpload(req, res, (error) => {
    if (error) {
      return next(error);
    }
    if (req.file?.filename) {
      req.body = req.body || {};
      req.body.logo = req.file.filename;
    }
    return next();
  });
};

export default handleLogoUpload;

