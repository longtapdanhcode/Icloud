process.env.NODE_ENV = 'test';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const request = require('supertest')(require('../src/app'));
const db = require('../src/config/db');
const parse = require('superagent').parse['application/octet-stream'];

after(() => db.close());

async function login(email, password) {
  const response = await request.post('/api/auth/login').send({ email, password }).expect(200);
  return 'Bearer ' + response.body.data.token;
}

async function account(t, role) {
  const email = role + '-' + Date.now() + '@example.test';
  const password = 'Profile-Test-123';
  const result = await db.query(
    "INSERT INTO users (full_name,email,password_hash,role,status) VALUES (?,?,?,?,'ACTIVE')",
    ['Test Profile', email.toLowerCase(), await bcrypt.hash(password, 10), role]);
  t.after(() => db.query('DELETE FROM users WHERE id = ?', [result.insertId]));
  return { email: email.toLowerCase(), password, token: await login(email, password) };
}

test('STAFF updates own profile and reauthenticates after changing credentials', async t => {
  let { email, password, token } = await account(t, 'STAFF');
  const me = '/api/auth/me';
  const update = body => request.put(me).set('Authorization', token).send(body);
  const change = body => request.put(me + '/password').set('Authorization', token).send(body);
  const profile = { full_name: 'Nhân viên', email, role: 'ADMIN', id: 1 };
  const { body } = await update(profile).expect(200);
  assert.equal(body.data.user.full_name, profile.full_name);
  assert.equal(body.data.user.role, 'STAFF');
  assert.equal(body.data.user.password_hash, undefined);
  profile.email = 'new-' + email;
  await update(profile).expect(400);
  await update({ ...profile, current_password: password }).expect(200);
  await request.get(me).set('Authorization', token).expect(401);
  token = await login(profile.email, password);
  await change({ current_password: 'wrong', new_password: password + '1' }).expect(400);
  await change({ current_password: password, new_password: 'short' }).expect(400);
  await change({ current_password: password, new_password: password }).expect(400);
  await change({ current_password: password, new_password: password + '1' }).expect(200);
  await request.get(me).set('Authorization', token).expect(401);
  await login(profile.email, password + '1');
});

for (const role of ['ADMIN', 'STAFF']) {
  test(role + ' can export spreadsheets and print saved receipts', async t => {
    const { token } = await account(t, role);
    const stock = '/api/stock-transactions';
    const get = url => request.get(url).set('Authorization', token).buffer(true).parse(parse);
    for (const url of ['/api/products?stock=alert&format=xlsx', stock + '?format=xlsx&limit=1']) {
      await request.get(url).expect(401);
      const file = await get(url).expect(200).expect('Content-Type', /spreadsheetml/);
      assert.equal(file.body.toString('ascii', 0, 2), 'PK');
    }
    await request.get(stock + '/1/pdf').expect(401);
    await get(stock + '/0/pdf').expect(400);
    const rows = await db.query('SELECT MIN(id) AS id FROM stock_transactions GROUP BY type');
    for (const row of rows) {
      const pdf = await get(stock + '/' + row.id + '/pdf').expect(200).expect('Content-Type', /pdf/);
      assert.equal(pdf.body.toString('ascii', 0, 4), '%PDF');
    }
  });
}
