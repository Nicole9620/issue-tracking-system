// Create, read, update, delete issues (type, priority, labels, assignees, status ...)
const router = require('express').Router();
const db = require('../db');
const { STATUSES, PRIORITIES, ISSUE_TYPES, CUSTOMER_VALUES } = require('../config');
const { auth } = require('../middleware/auth');
const { wrap, bad, str, toId } = require('../middleware/helpers');

// Base query: issue + names of creator, reporter, assignee and secondary assignee
const ISSUE_SQL = `SELECT i.*, c.name AS creator_name, r.name AS reporter_name,
    a.name AS assignee_name, s.name AS secondary_assignee_name
  FROM issues i
  JOIN users c ON c.id=i.created_by
  JOIN users r ON r.id=i.reporter_id
  LEFT JOIN users a ON a.id=i.assignee_id
  LEFT JOIN users s ON s.id=i.secondary_assignee_id`;

const LIST_FIELDS = ['affects_versions', 'components', 'labels'];

// Turn a DB row into API shape: JSON text -> arrays, 0/1 -> boolean
function hydrate(row) {
  for (const f of LIST_FIELDS) row[f] = JSON.parse(row[f] || '[]');
  row.gdpr = !!row.gdpr;
  return row;
}
const getIssue = async (id) => {
  const row = await db.one(`${ISSUE_SQL} WHERE i.id=$1`, [toId(id)]);
  return row ? hydrate(row) : null;
};

// Only the creator or an admin may delete an issue
const canDelete = (user, issue) => user.role === 'admin' || issue.created_by === user.id;

// Returns user id, null (nobody) or false (user does not exist)
async function userRef(v) {
  if (v === null || v === undefined || v === '') return null;
  const u = await db.one('SELECT id FROM users WHERE id=$1', [toId(v)]);
  return u ? u.id : false;
}

// Clean a list of tags: strings only, trimmed, unique, max 30 items
function cleanList(v) {
  if (!Array.isArray(v)) return null;
  return [...new Set(v.map((x) => str(x, 50)).filter(Boolean))].slice(0, 30);
}

/**
 * Applies the fields present in `b` on top of `base`, validating each one.
 * Returns { error } or { fields }.
 */
async function buildFields(b, base) {
  const n = { ...base };
  const text = (key, max) => { if (b[key] !== undefined) n[key] = str(b[key], max); };

  if (b.title !== undefined) {
    n.title = str(b.title, 200);
    if (!n.title) return { error: 'Summary is required' };
  }
  text('description', 20000);
  text('environment', 2000);
  text('gdpr_notes', 2000);
  text('release_notes', 5000);
  text('servicenow_ref', 100);
  if (b.gdpr !== undefined) n.gdpr = b.gdpr ? 1 : 0;

  const enums = [['issue_type', ISSUE_TYPES], ['priority', PRIORITIES], ['customer_issue', CUSTOMER_VALUES], ['status', STATUSES]];
  for (const [key, allowed] of enums) {
    if (b[key] === undefined) continue;
    if (!allowed.includes(b[key])) return { error: `Invalid ${key.replace('_', ' ')}` };
    n[key] = b[key];
  }
  for (const key of LIST_FIELDS) {
    if (b[key] === undefined) continue;
    const list = cleanList(b[key]);
    if (!list) return { error: `${key} must be a list` };
    n[key] = list;
  }
  for (const key of ['assignee_id', 'secondary_assignee_id']) {
    if (b[key] === undefined) continue;
    const id = await userRef(b[key]);
    if (id === false) return { error: 'User not found' };
    n[key] = id;
  }
  if (b.reporter_id !== undefined) {
    const id = await userRef(b.reporter_id);
    if (!id) return { error: 'Reporter is required' };
    n.reporter_id = id;
  }
  return { fields: n };
}

// Values in the order of the column list used by INSERT / UPDATE below
const dbValues = (n) => [
  n.issue_type, n.title, n.description, n.status, n.priority, n.customer_issue, n.environment,
  JSON.stringify(n.affects_versions), JSON.stringify(n.components), JSON.stringify(n.labels),
  n.gdpr ? 1 : 0, n.gdpr_notes, n.release_notes, n.servicenow_ref, n.reporter_id, n.assignee_id, n.secondary_assignee_id,
];
const COLUMNS = ['issue_type', 'title', 'description', 'status', 'priority', 'customer_issue', 'environment',
  'affects_versions', 'components', 'labels', 'gdpr', 'gdpr_notes', 'release_notes', 'servicenow_ref',
  'reporter_id', 'assignee_id', 'secondary_assignee_id'];

const DEFAULTS = {
  issue_type: 'Bug', title: '', description: '', status: 'Open', priority: 'Medium',
  customer_issue: 'None', environment: '', affects_versions: [], components: [], labels: [],
  gdpr: 0, gdpr_notes: '', release_notes: '', servicenow_ref: '', assignee_id: null, secondary_assignee_id: null,
};

// List + filter: ?status=Open&assignee=me&q=text
router.get('/issues', auth, wrap(async (req, res) => {
  const where = [], params = [];
  const add = (sql, ...values) => { // fills $1, $2 ... for each placeholder in order
    let s = sql;
    for (const v of values) { params.push(v); s = s.replace('?', '$' + params.length); }
    where.push(s);
  };
  const { status, assignee, q } = req.query;
  if (STATUSES.includes(status)) add('i.status=?', status);
  if (assignee === 'me') add('i.assignee_id=?', req.user.id);
  if (typeof q === 'string' && q) add('(i.title ILIKE ? OR i.description ILIKE ?)', `%${q}%`, `%${q}%`);
  const sql = `${ISSUE_SQL} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY i.updated_at DESC, i.id DESC`;
  res.json((await db.query(sql, params)).map(hydrate));
}));

// Create
router.post('/issues', auth, wrap(async (req, res) => {
  const { error, fields } = await buildFields(req.body, { ...DEFAULTS, reporter_id: req.user.id });
  if (error) return bad(res, error);
  if (!fields.title) return bad(res, 'Summary is required');

  const cols = [...COLUMNS, 'created_by'];
  const row = await db.one(
    `INSERT INTO issues (${cols.join(',')}) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING id`,
    [...dbValues(fields), req.user.id]);
  res.status(201).json(await getIssue(row.id));
}));

// Read one (with comments and attachment list)
router.get('/issues/:id', auth, wrap(async (req, res) => {
  const issue = await getIssue(req.params.id);
  if (!issue) return bad(res, 'Issue not found', 404);
  issue.comments = await db.query(`SELECT c.*, u.name AS author FROM comments c JOIN users u ON u.id=c.user_id
    WHERE issue_id=$1 ORDER BY c.id`, [issue.id]);
  issue.attachments = await db.query(`SELECT a.id, a.filename, a.mime, a.size, a.user_id, a.created_at, u.name AS uploader
    FROM attachments a JOIN users u ON u.id=a.user_id WHERE issue_id=$1 ORDER BY a.id`, [issue.id]);
  res.json(issue);
}));

// Update (any logged-in user)
router.put('/issues/:id', auth, wrap(async (req, res) => {
  const current = await getIssue(req.params.id);
  if (!current) return bad(res, 'Issue not found', 404);
  const { error, fields } = await buildFields(req.body, current);
  if (error) return bad(res, error);

  const sets = COLUMNS.map((c, i) => `${c}=$${i + 1}`).join(',');
  await db.query(`UPDATE issues SET ${sets},updated_at=${db.NOW} WHERE id=$${COLUMNS.length + 1}`,
    [...dbValues(fields), current.id]);
  res.json(await getIssue(current.id));
}));

// Delete (creator or admin)
router.delete('/issues/:id', auth, wrap(async (req, res) => {
  const issue = await db.one('SELECT id, created_by FROM issues WHERE id=$1', [toId(req.params.id)]);
  if (!issue) return bad(res, 'Issue not found', 404);
  if (!canDelete(req.user, issue)) return bad(res, 'Forbidden', 403);
  await db.query('DELETE FROM issues WHERE id=$1', [issue.id]);
  res.status(204).end();
}));

module.exports = router;
