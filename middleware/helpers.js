// Small shared helpers used by all route files

// Runs an (async) route handler and forwards any error to Express
const wrap = (fn) => (req, res, next) => {
  Promise.resolve().then(() => fn(req, res, next)).catch(next);
};

// Sends a JSON error: { error: "message" }
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

// Trims a string and limits its length; returns '' for non-strings
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Safe numeric id from a URL/body value; 0 (matches nothing) when it is not a valid id
const toId = (v) => (/^\d+$/.test(String(v)) && Number(v) <= 2147483647 ? Number(v) : 0);

module.exports = { wrap, bad, str, toId };
