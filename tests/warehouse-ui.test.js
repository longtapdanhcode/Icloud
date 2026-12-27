process.env.NODE_ENV = 'test';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const sharp = require('sharp');
const app = require('../src/app');
const env = require('../src/config/env');
const db = require('../src/config/db');
const images = require('../src/modules/products/images');
const dashboard = require('../src/modules/dashboard/dashboard.service');

const auth = (id, role) => 'Bearer ' + jwt.sign({ id, role, email: role.toLowerCase() + '@inventory.local' }, env.JWT_SECRET || 'test-jwt-secret-cloud-inventory', { expiresIn: '1h' });
const admin = auth(1, 'ADMIN');
const staff = auth(2, 'STAFF');
const api = request(app);
const sample = { name: 'Kiểm tra ảnh', sku: 'PHOTO-' + Date.now(), price: 15000, min_stock: 1 };
const png = () => sharp({ create: { width: 16, height: 30, channels: 3, background: '#2872de' } }).png().toBuffer();
const diskPath = url => path.join(images.directory, path.basename(url));

after(() => db.close());

test('STAFF thêm, thay, gỡ ảnh; chỉnh tên giữ ảnh; chỉ ADMIN xóa được sản phẩm', async t => {
  const file = await png();
  const res = await api.post('/api/products').set('Authorization', staff)
    .field('product', JSON.stringify(sample)).attach('image', file, 'photo.png').expect(201);
  const product = res.body.data;
  const url = '/api/products/' + product.id;
  t.after(async () => {
    const [row] = await db.query('SELECT image_public_id FROM products WHERE sku = ?', [sample.sku]);
    if (row) {
      await db.query('DELETE FROM products WHERE sku = ?', [sample.sku]);
      await images.discard(row.image_public_id);
    }
  });
  assert.match(product.image_url, /^\/product-images\/[\da-f-]+\.webp$/);
  assert.equal(product.image_public_id, undefined);
  assert.equal(product.quantity, 0);
  await api.get(product.image_url).expect('Content-Type', /webp/).expect(200);
  const edited = await api.put(url).set('Authorization', staff)
    .send({ name: 'Ảnh mới', image_url: 'invalid', image_public_id: 'other' }).expect(200);
  assert.equal(edited.body.data.image_url, product.image_url);
  const replace = () => api.put(url).set('Authorization', staff)
    .field('product', '{}').attach('image', file, 'picture.png').expect(200);
  const changed = (await replace()).body.data;
  assert.notEqual(changed.image_url, product.image_url);
  await assert.rejects(fs.access(diskPath(product.image_url)), { code: 'ENOENT' });
  const cleared = await api.put(url).set('Authorization', staff).send({ remove_image: true }).expect(200);
  assert.equal(cleared.body.data.image_url, null);
  await assert.rejects(fs.access(diskPath(changed.image_url)), { code: 'ENOENT' });
  const last = (await replace()).body.data;
  await api.delete(url).set('Authorization', staff).expect(403);
  await api.delete(url).set('Authorization', admin).expect(200);
  await assert.rejects(fs.access(diskPath(last.image_url)), { code: 'ENOENT' });
});

test('Ảnh sai nội dung, quá lớn, chưa đăng nhập không tạo sản phẩm', async () => {
  const send = bytes => api.post('/api/products').set('Authorization', admin)
    .field('product', JSON.stringify(sample)).attach('image', bytes, 'picture.png');
  await api.post('/api/products').attach('image', await png(), 'photo.png').expect(401);
  await send(Buffer.from('invalid png')).expect(400);
  await send(Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
  assert.equal((await db.query('SELECT id FROM products WHERE sku = ?', [sample.sku])).length, 0);
});

test('Bộ lọc tồn kho và thống kê áp dụng trước phân trang', async () => {
  const get = q => api.get('/api/products?' + q).set('Authorization', staff);
  await get('stock=invalid').expect(400);
  const { body } = await get('stock=alert&limit=1').expect(200);
  assert.ok(body.data.length <= 1);
  assert.equal(body.meta.total, body.meta.stats.low_count + body.meta.stats.out_count);
  assert.ok(body.data.every(row => row.quantity <= row.min_stock));
  const low = await get('stock=low').expect(200);
  assert.ok(low.body.data.every(row => row.quantity > 0 && row.quantity <= row.min_stock));
  const ok = await get('stock=ok').expect(200);
  assert.ok(ok.body.data.every(row => row.quantity > row.min_stock));
});

test('Biểu đồ chấp nhận 1, 7 hoặc 30 ngày và yêu cầu xác thực', async () => {
  const base = '/api/dashboard/movements';
  await api.get(base).expect(401);
  await api.get(base + '?days=0').set('Authorization', staff).expect(400);
  const today = await api.get(base + '?days=1').set('Authorization', staff).expect(200);
  assert.ok(today.body.data.length >= 1 && today.body.data.length <= 24);
  today.body.data.forEach((row, i) => assert.equal(row.hour, i));
  for (const days of [7, 30]) {
    const res = await api.get(base + '?days=' + days).set('Authorization', staff).expect(200);
    assert.equal(res.body.data.length, days);
    assert.ok(res.body.data.every(d => Number.isFinite(d.incoming) && Number.isFinite(d.outgoing)));
  }
});

test('Chọn ngày riêng cho ADMIN và STAFF, từ chối ngày sai và ngày tương lai', async () => {
  const base = '/api/dashboard/movements?days=1&date=';
  for (const token of [admin, staff]) {
    const { body } = await api.get(base + '2024-02-29').set('Authorization', token).expect(200);
    assert.deepEqual(body.data.map(row => row.hour), Array.from({ length: 24 }, (_, i) => i));
  }
  for (const date of ['', '2025-02-29', '2025-13-01', '9999-12-31', '2024-02-29&date=2024-03-01']) {
    await api.get(base + date).set('Authorization', staff).expect(400);
  }
  await api.get('/api/dashboard/movements?days=7&date=2024-02-29').set('Authorization', staff).expect(400);
});

test('Ngày đã qua lấy đủ 24 giờ Việt Nam và loại mốc 00:00 ngày kế tiếp', async t => {
  t.mock.method(db, 'query', async (sql, [from, until]) => {
    assert.match(sql, /t\.created_at < \?/);
    assert.equal(from.toISOString(), '2024-02-28T17:00:00.000Z');
    assert.equal(until.toISOString(), '2024-02-29T17:00:00.000Z');
    return [{ hour_index: 23, incoming: '7', outgoing: '2' }];
  });
  const rows = await dashboard.getMovements(1, Date.parse('2024-02-29T17:00:00Z'), '2024-02-29');
  assert.equal(rows.length, 24);
  assert.deepEqual(rows[0], { hour: 0, incoming: 0, outgoing: 0 });
  assert.deepEqual(rows[23], { hour: 23, incoming: 7, outgoing: 2 });
});

test('Ngày Việt Nam bắt đầu lúc 17h UTC, khoảng trống trả số 0 và cộng theo số lượng', async t => {
  t.mock.method(db, 'query', async (sql, [start, end]) => {
    assert.equal(start.toISOString(), '2026-12-25T17:00:00.000Z');
    assert.equal(end.toISOString(), '2027-01-01T17:00:00.000Z');
    return [{ day: '2026-12-31', incoming: 14, outgoing: 6 }];
  });
  const rows = await dashboard.getMovements(7, Date.parse('2026-12-31T17:10:00Z'));
  assert.deepEqual(rows[5], { day: '2026-12-31', incoming: 14, outgoing: 6 });
  assert.deepEqual(rows[6], { day: '2027-01-01', incoming: 0, outgoing: 0 });
});

test('Hôm nay tính từ 00:00 giờ Việt Nam đến giờ hiện tại, kể cả giờ trống', async t => {
  const start = Date.parse('2026-12-31T17:00:00Z');
  t.mock.method(db, 'query', async (sql, [from, until]) => {
    assert.equal(from.getTime(), start);
    if (until.getTime() === start) return [];
    assert.equal(until.getTime(), start + 7500000);
    return [{ hour_index: 1, incoming: '15', outgoing: '3' }];
  });
  const empty = { hour: 0, incoming: 0, outgoing: 0 };
  assert.deepEqual(await dashboard.getMovements(1, start), [empty]);
  assert.deepEqual(await dashboard.getMovements(1, start + 7500000), [
    empty, { hour: 1, incoming: 15, outgoing: 3 }, { ...empty, hour: 2 },
  ]);
});
