// Comments on issues
const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');
const { wrap, bad, str, toId } = require('../middleware/helpers');

const COMMENT_SQL = 'SELECT c.*, u.name AS author FROM comments c JOIN users u ON u.id=c.user_id WHERE c.id=$1';

// Add a comment (any logged-in user)
router.post('/issues/:id/comments', auth, wrap(async (req, res) => {
  const issue = await db.one('SELECT id FROM issues WHERE id=$1', [toId(req.params.id)]);
  if (!issue) return bad(res, 'Issue not found', 404);
  const body = str(req.body.body, 2000);
  if (!body) return bad(res, 'Comment cannot be empty');

  const row = await db.one('INSERT INTO comments (issue_id,user_id,body) VALUES ($1,$2,$3) RETURNING id', [issue.id, req.user.id, body]);
  await db.query(`UPDATE issues SET updated_at=${db.NOW} WHERE id=$1`, [issue.id]);
  res.status(201).json(await db.one(COMMENT_SQL, [row.id]));
}));

// Delete a comment (its author or an admin)
router.delete('/comments/:id', auth, wrap(async (req, res) => {
  const comment = await db.one('SELECT * FROM comments WHERE id=$1', [toId(req.params.id)]);
  if (!comment) return bad(res, 'Comment not found', 404);
  if (req.user.role !== 'admin' && comment.user_id !== req.user.id) return bad(res, 'Forbidden', 403);
  await db.query('DELETE FROM comments WHERE id=$1', [comment.id]);
  res.status(204).end();
}));

module.exports = router;
