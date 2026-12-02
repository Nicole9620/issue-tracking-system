// Admin-only user management: list users, promote / demote admins
const router = require('express').Router();
const db = require('../db');
const { auth, requireAdmin } = require('../middleware/auth');
const { wrap, bad, toId } = require('../middleware/helpers');

router.get('/admin/users', auth, requireAdmin, wrap(async (_req, res) => {
  res.json(await db.query(`SELECT u.id, u.name, u.email, u.role, u.created_at,
      (SELECT COUNT(*)::int FROM issues WHERE assignee_id=u.id AND status<>'Closed') AS open_assigned
    FROM users u ORDER BY u.role DESC, u.name`));
}));

router.put('/admin/users/:id/role', auth, requireAdmin, wrap(async (req, res) => {
  const role = req.body.role;
  if (!['user', 'admin'].includes(role)) return bad(res, 'Role must be user or admin');
  const target = await db.one('SELECT id, role FROM users WHERE id=$1', [toId(req.params.id)]);
  if (!target) return bad(res, 'User not found', 404);
  if (target.id === req.user.id) return bad(res, 'You cannot change your own role');
  if (target.role === 'admin' && role === 'user' &&
      (await db.one("SELECT COUNT(*)::int AS n FROM users WHERE role='admin'")).n <= 1)
    return bad(res, 'At least one admin is required');

  await db.query('UPDATE users SET role=$1 WHERE id=$2', [role, target.id]);
  res.json(await db.one('SELECT id, name, email, role, created_at FROM users WHERE id=$1', [target.id]));
}));

module.exports = router;
