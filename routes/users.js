// List of users (used by the "Assignee" dropdown)
const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');
const { wrap } = require('../middleware/helpers');

router.get('/users', auth, wrap(async (_req, res) =>
  res.json(await db.query('SELECT id,name,email,role FROM users ORDER BY name'))));

module.exports = router;
