const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Writable } = require('node:stream');
const sharp = require('sharp');
const { uploader } = require('cloudinary').v2;

test('Cloudinary nhận WebP, trả URL và xóa đúng ảnh thuộc kho', async t => {
  const env = require('../src/config/env');
  const config = {
    CLOUDINARY_CLOUD_NAME: 'demo',
    CLOUDINARY_API_KEY: 'mock-key',
    CLOUDINARY_API_SECRET: 'mock-value',
  };
  const previous = { ...process.env };
  const isTest = env.isTest;
  t.after(() => {
    env.isTest = isTest;
    for (const name of Object.keys(config)) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
    delete require.cache[require.resolve('../src/modules/products/images')];
  });
  Object.assign(process.env, config);
  env.isTest = false;
  const images = require('../src/modules/products/images');
  const buffer = await sharp({ create: { width: 1000, height: 60, channels: 3, background: 'green' } }).png().toBuffer();
  const upload = t.mock.method(uploader, 'upload_stream', (options, done) => {
    return new Writable({
      write(data, encoding, cb) {
        assert.equal(data.toString('ascii', 8, 12), 'WEBP');
        done(null, { public_id: options.public_id, secure_url: 'https://res.cloudinary.com/demo/sample.webp' });
        cb();
      },
    });
  });
  const destroy = t.mock.method(uploader, 'destroy', async () => ({ result: 'ok' }));
  const samples = require('../src/modules/products/sample-images.json');
  for (const image of Object.values(samples)) await images.discard(image.key);
  assert.equal(destroy.mock.calls.length, 0);
  const result = await images.save({ mimetype: 'image/png', buffer });
  assert.equal(upload.mock.calls[0].arguments[0].cloud_name, 'demo');
  assert.match(result.key, /^inventory\/[a-f0-9-]{36}$/);
  assert.equal(result.url, 'https://res.cloudinary.com/demo/sample.webp');
  await images.discard(result.key);
  assert.equal(destroy.mock.calls[0].arguments[0], result.key);
  upload.mock.mockImplementation(() => { throw new Error('offline'); });
  await assert.rejects(images.save({ mimetype: 'image/png', buffer }), { status: 502, code: 'IMAGE_UPLOAD' });
});
