// Suggestions for the tag fields: versions, components and labels already used on issues
const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');
const { wrap } = require('../middleware/helpers');

router.get('/meta', auth, wrap(async (_req, res) => {
  const sets = { versions: new Set(), components: new Set(), labels: new Set() };
  for (const r of await db.query('SELECT affects_versions v, components c, labels l FROM issues')) {
    JSON.parse(r.v).forEach((x) => sets.versions.add(x));
    JSON.parse(r.c).forEach((x) => sets.components.add(x));
    JSON.parse(r.l).forEach((x) => sets.labels.add(x));
  }
  res.json({
    versions: [...sets.versions].sort(),
    components: [...sets.components].sort(),
    labels: [...sets.labels].sort(),
  });
}));

module.exports = router;
