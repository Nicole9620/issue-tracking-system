// Smoke test against an in-memory DB: node test.js
process.env.DB_PATH = ':memory:';
process.env.ADMIN_EMAIL = 'admin@test.io';
process.env.ADMIN_PASSWORD = 'AdminPass123';
const assert = require('assert');
// Tests always use the in-memory PGlite database, never Supabase. The value must be set to '' (not deleted):
// server.js loads .env.local with dotenv, which would otherwise fill DATABASE_URL back in.
process.env.DATABASE_URL = '';
const app = require('./server');
const db = require('./db');
(async () => {
  await db.ready;
  const srv = app.listen(0);
  const base = `http://localhost:${srv.address().port}/api`;
  const call = async (m, p, body, t) => {
    const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t && { Authorization: 'Bearer ' + t }) }, body: body && JSON.stringify(body) });
    return { s: r.status, j: r.status === 204 ? null : await r.json() };
  };
  const admin = (await call('POST', '/admin/login', { email: 'admin@test.io', password: 'AdminPass123' })).j;
  assert(admin.token, 'admin login');
  const u = (await call('POST', '/auth/register', { name: 'Ann', email: 'ann@test.io', password: 'password1' })).j;
  assert.equal((await call('POST', '/admin/login', { email: 'ann@test.io', password: 'password1' })).s, 403);
  const i = (await call('POST', '/issues', { title: 'Bug', assignee_id: u.user.id }, admin.token)).j;
  assert.equal(i.status, 'Open');
  assert.equal((await call('PUT', `/issues/${i.id}`, { status: 'In Progress' }, u.token)).j.status, 'In Progress');
  assert.equal((await call('PUT', `/issues/${i.id}`, { title: 'x' }, u.token)).j.title, 'x'); // anyone can edit
  assert.equal((await call('POST', `/issues/${i.id}/comments`, { body: 'hi' }, u.token)).s, 201);
  assert.equal((await call('GET', `/issues/${i.id}`, null, u.token)).j.comments.length, 1);
  const d = (await call('GET', '/dashboard', null, u.token)).j;
  assert.equal(d.byStatus['In Progress'], 1); assert.equal(d.assignedToMe, 1);
  const o=(await call('POST','/auth/register',{name:'O',email:'o@test.io',password:'password1'})).j;
  assert.equal((await call('PUT', `/issues/${i.id}`, { status: 'Closed' }, o.token)).j.status, 'Closed');
  assert.equal((await call('PUT', `/issues/${i.id}`, { title: 'y' }, o.token)).j.title, 'y');
  assert.equal((await call('DELETE', `/issues/${i.id}`, null, u.token)).s, 403);
  assert.equal((await call('DELETE', `/issues/${i.id}`, null, admin.token)).s, 204);
  // New fields, attachments, tag suggestions
  const n = (await call('POST', '/issues', { title: 'Full', issue_type: 'Task', labels: ['a', 'a', 'b'], affects_versions: ['1.0'],
    environment: 'win', secondary_assignee_id: u.user.id, reporter_id: u.user.id, description: '<b>hi</b>' }, admin.token)).j;
  assert.equal(n.priority, 'Medium'); assert.deepEqual(n.labels, ['a', 'b']);
  assert.equal(n.reporter_name, 'Ann'); assert.equal(n.secondary_assignee_name, 'Ann');
  assert.equal((await call('POST', '/issues', { title: 'x', issue_type: 'Nope' }, admin.token)).s, 400);
  const att = await call('POST', `/issues/${n.id}/attachments`, { filename: '../a.txt', mime: 'text/plain', data: Buffer.from('hello').toString('base64') }, u.token);
  assert.equal(att.s, 201); assert.equal(att.j.filename, 'a.txt');
  const dl = await fetch(base + `/attachments/${att.j.id}`, { headers: { Authorization: 'Bearer ' + u.token } });
  assert.equal(await dl.text(), 'hello');
  assert.equal((await call('GET', `/issues/${n.id}`, null, u.token)).j.attachments.length, 1);
  assert.equal((await call('DELETE', `/attachments/${att.j.id}`, null, o.token)).s, 403);
  assert.equal((await call('DELETE', `/attachments/${att.j.id}`, null, u.token)).s, 204);
  assert.deepEqual((await call('GET', '/meta', null, u.token)).j.labels, ['a', 'b']);
  // Admin user management
  assert.equal((await call('GET', '/admin/users', null, u.token)).s, 403);
  assert.equal((await call('GET', '/admin/users', null, admin.token)).j.length, 3);
  assert.equal((await call('PUT', `/admin/users/${u.user.id}/role`, { role: 'admin' }, admin.token)).j.role, 'admin');
  assert.equal((await call('GET', '/admin/users', null, u.token)).s, 200); // Ann is admin now
  assert.equal((await call('PUT', `/admin/users/${admin.user.id}/role`, { role: 'user' }, admin.token)).s, 400); // not yourself
  assert.equal((await call('PUT', `/admin/users/${u.user.id}/role`, { role: 'user' }, admin.token)).j.role, 'user');
  assert.equal((await call('PUT', `/admin/users/${u.user.id}/role`, { role: 'boss' }, admin.token)).s, 400);
  assert.equal((await call('GET', '/issues')).s, 401);
  console.log('All tests passed'); srv.close(); await db.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
