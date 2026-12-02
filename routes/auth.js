// Registration, user login, admin login, "who am I"
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth, signToken } = require('../middleware/auth');
const { wrap, bad, str } = require('../middleware/helpers');

router.post('/auth/register', wrap(async (req, res) => {
  const name = str(req.body.name, 100);
  const email = str(req.body.email, 200).toLowerCase();
  const password = req.body.password;
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return bad(res, 'Valid name and email required');
  if (typeof password !== 'string' || password.length < 8) return bad(res, 'Password must be at least 8 characters');
  if (await db.one('SELECT 1 FROM users WHERE email=$1', [email])) return bad(res, 'Email already registered', 409);

  try {
    const row = await db.one("INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'user') RETURNING id",
      [name, email, bcrypt.hashSync(password, 10)]);
    const user = { id: row.id, name, email, role: 'user' };
    res.status(201).json({ token: signToken(user), user });
  } catch (e) {
    if (e.code === '23505') return bad(res, 'Email already registered', 409); // two sign-ups at the same moment
    throw e;
  }
}));

// Shared by user and admin login; adminOnly rejects non-admin accounts
const login = (adminOnly) => wrap(async (req, res) => {
  const email = str(req.body.email, 200).toLowerCase();
  const row = await db.one('SELECT * FROM users WHERE email=$1', [email]);
  if (!row || typeof req.body.password !== 'string' || !bcrypt.compareSync(req.body.password, row.password_hash))
    return bad(res, 'Invalid credentials', 401);
  if (adminOnly && row.role !== 'admin') return bad(res, 'Admin access required', 403);
  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  res.json({ token: signToken(user), user });
});

router.post('/auth/login', login(false));
router.post('/admin/login', login(true));
router.get('/auth/me', auth, (req, res) => res.json(req.user));

module.exports = router;
