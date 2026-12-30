// Vercel's single Express function entrypoint. Backend source and compiled
// modules live under underscore-prefixed folders so Vercel does not expose
// each TypeScript module as a separate API route.
module.exports = require("./_dist/_src/app").default;
