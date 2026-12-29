// Small multer storage engine that streams uploads straight to Cloudinary (SDK v2).
// Replaces "multer-storage-cloudinary", which only supports the old, vulnerable cloudinary v1.
// The req.file fields the app uses are unchanged:
//   path = file URL, filename = Cloudinary public_id, size = bytes
const createCloudinaryStorage = (cloudinary, options) => ({
  _handleFile(req, file, cb) {
    let done = false;
    const finish = (err, info) => {
      if (done) return;
      done = true;
      cb(err, info);
    };

    const upload = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return finish(new Error(err.message || 'File upload failed'));
      finish(null, { path: result.secure_url, filename: result.public_id, size: result.bytes });
    });

    file.stream.on('error', finish);
    file.stream.pipe(upload);
  },

  _removeFile(req, file, cb) {
    cloudinary.uploader.destroy(file.filename, { invalidate: true }).then(() => cb(null), cb);
  },
});

module.exports = createCloudinaryStorage;