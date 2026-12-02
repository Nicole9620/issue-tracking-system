// File attachments on issues (stored in the database as BYTEA, max 3 MB each (Vercel limits request bodies to ~4.5 MB))
const router = require('express').Router();
const db = require('../db');
const { MAX_ATTACHMENT_BYTES } = require('../config');
const { auth } = require('../middleware/auth');
const { wrap, bad, str, toId } = require('../middleware/helpers');

// Upload: JSON body { filename, mime, data: <base64> }
router.post('/issues/:id/attachments', auth, wrap(async (req, res) => {
  const issue = await db.one('SELECT id FROM issues WHERE id=$1', [toId(req.params.id)]);
  if (!issue) return bad(res, 'Issue not found', 404);

  const filename = str(String(req.body.filename || '').split(/[\\/]/).pop(), 200);
  if (!filename || typeof req.body.data !== 'string') return bad(res, 'filename and data are required');
  const buf = Buffer.from(req.body.data, 'base64');
  if (buf.length === 0) return bad(res, 'File is empty');
  if (buf.length > MAX_ATTACHMENT_BYTES) return bad(res, 'File is larger than 3 MB', 413);
  const mime = str(req.body.mime, 100) || 'application/octet-stream';

  const row = await db.one('INSERT INTO attachments (issue_id,user_id,filename,mime,size,data) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
    [issue.id, req.user.id, filename, mime, buf.length, buf]);
  await db.query(`UPDATE issues SET updated_at=${db.NOW} WHERE id=$1`, [issue.id]);
  res.status(201).json({ id: row.id, filename, mime, size: buf.length });
}));

// Download (always as a download, never rendered inline)
router.get('/attachments/:id', auth, wrap(async (req, res) => {
  const a = await db.one('SELECT * FROM attachments WHERE id=$1', [toId(req.params.id)]);
  if (!a) return bad(res, 'Attachment not found', 404);
  res.set({
    'Content-Type': a.mime,
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(a.filename)}`,
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(Buffer.from(a.data));
}));

// Delete (uploader or admin)
router.delete('/attachments/:id', auth, wrap(async (req, res) => {
  const a = await db.one('SELECT id,user_id FROM attachments WHERE id=$1', [toId(req.params.id)]);
  if (!a) return bad(res, 'Attachment not found', 404);
  if (req.user.role !== 'admin' && a.user_id !== req.user.id) return bad(res, 'Forbidden', 403);
  await db.query('DELETE FROM attachments WHERE id=$1', [a.id]);
  res.status(204).end();
}));

module.exports = router;
