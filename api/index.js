// Vercel serverless entry: the whole Express app (all /api/* routes) runs inside this one function.
// vercel.json rewrites /api/* here; the static Next.js frontend is served by Vercel's CDN.
module.exports = require('../server');
