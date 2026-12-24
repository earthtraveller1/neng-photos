'use strict';

// Compatibility shim: the TypeScript server source lives in src/server.ts and
// is bundled to dist/server.cjs by `npm run build`.
module.exports = require('./dist/server.cjs');
