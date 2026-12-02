const jwt = require('jsonwebtoken');
const db = require('../db');
const { SECRET } = require('../config');
const { bad } = require('./helpers');

// Requires a valid "Authorization: Bearer <token>" header; sets req.user
async function auth(req, res, next) {
  let payload;
  try {
    payload = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), SECRET);
  } catch {
    return bad(res, 'Unauthorized', 401);
  }
  try {
    const user = await db.one('SELECT id,name,email,role FROM users WHERE id=$1', [payload.id]);
    if (!user) return bad(res, 'Unauthorized', 401);
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

// Creates a login token valid for 8 hours
const signToken = (user) => jwt.sign({ id: user.id }, SECRET, { expiresIn: '8h' });

// Use after auth: only admins may continue
const requireAdmin = (req, res, next) =>
  req.user.role === 'admin' ? next() : bad(res, 'Admin access required', 403);

module.exports = { auth, requireAdmin, signToken };
