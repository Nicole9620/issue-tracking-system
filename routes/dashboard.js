// Dashboard counts
const router = require('express').Router();
const db = require('../db');
const { STATUSES } = require('../config');
const { auth } = require('../middleware/auth');
const { wrap } = require('../middleware/helpers');

router.get('/dashboard', auth, wrap(async (req, res) => {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of await db.query('SELECT status, COUNT(*)::int AS n FROM issues GROUP BY status')) byStatus[row.status] = row.n;

  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const assignedToMe = (await db.one("SELECT COUNT(*)::int AS n FROM issues WHERE assignee_id=$1 AND status<>'Closed'", [req.user.id])).n;
  const unassigned = (await db.one('SELECT COUNT(*)::int AS n FROM issues WHERE assignee_id IS NULL')).n;

  const out = { total, byStatus, assignedToMe, unassigned };
  if (req.user.role === 'admin') out.users = (await db.one('SELECT COUNT(*)::int AS n FROM users')).n; // admin-only stat
  res.json(out);
}));

module.exports = router;
