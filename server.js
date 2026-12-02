// App entry point: wires middleware and route files together
require('dotenv').config({ path: '.env.local' });
const express = require('express');
const path = require('path');
const { bad } = require('./middleware/helpers');

const app = express();
app.use(express.json({ limit: '4.4mb' })); // attachments are sent as base64 (3 MB file ≈ 4 MB; Vercel rejects bodies over 4.5 MB)
// Frontend: Next.js static export (built with `npm run build`)
const FRONTEND_DIR = path.join(__dirname, 'frontend', 'out');
app.use(express.static(FRONTEND_DIR));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/users'));
app.use('/api', require('./routes/admin'));
app.use('/api', require('./routes/issues'));
app.use('/api', require('./routes/attachments'));
app.use('/api', require('./routes/meta'));
app.use('/api', require('./routes/comments'));
app.use('/api', require('./routes/dashboard'));

app.use('/api', (_req, res) => bad(res, 'Not found', 404));
app.use((_req, res) => res.status(404).send(
  require('fs').existsSync(FRONTEND_DIR) ? 'Not found' : 'Frontend not built yet. Run: npm run build'));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') return bad(res, 'Request too large', 413);
  console.error(err);
  bad(res, 'Internal server error', 500);
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  // Connect to the database (creates tables + admin on first run), then start listening
  require('./db').ready
    .then((name) => app.listen(port, () => console.log(`Issue tracker running on port ${port} · database: ${name}`)))
    .catch((e) => { console.error('Database connection failed:', e.message); process.exit(1); });
}
module.exports = app;
