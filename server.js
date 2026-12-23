'use strict';

const express = require('express');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { validateProjectPayload } = require('./public/js/pure.js');

const PUBLIC_DIR = path.join(__dirname, 'public');
const DEFAULT_DATA_DIR = path.join(__dirname, 'data');
const ID_PATTERN = /^[a-z0-9-]{4,64}$/;

function vendorFile(packageName, relativePath) {
    const packageDir = path.dirname(require.resolve(packageName + '/package.json'));
    return path.join(packageDir, relativePath);
}

function createApp(options = {}) {
    const dataDir = options.dataDir || process.env.NENG_DATA_DIR || DEFAULT_DATA_DIR;
    const projectsDir = path.join(dataDir, 'projects');
    fs.mkdirSync(projectsDir, { recursive: true });

    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '64mb' }));

    function projectFile(id) {
        return path.join(projectsDir, id + '.json');
    }

    function metaFile(id) {
        return path.join(projectsDir, id + '.meta.json');
    }

    async function readJson(file) {
        const raw = await fsp.readFile(file, 'utf8');
        return JSON.parse(raw);
    }

    async function writeJsonAtomic(file, value) {
        const temp = file + '.' + process.pid + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
        await fsp.writeFile(temp, JSON.stringify(value), 'utf8');
        await fsp.rename(temp, file);
    }

    // ---- Static app files -------------------------------------------------
    app.use(express.static(PUBLIC_DIR, { index: 'index.html' }));
    app.get('/vendor/react.js', (req, res) => {
        res.sendFile(vendorFile('react', 'umd/react.production.min.js'));
    });
    app.get('/vendor/react-dom.js', (req, res) => {
        res.sendFile(vendorFile('react-dom', 'umd/react-dom.production.min.js'));
    });
    app.get('/vendor/babel.min.js', (req, res) => {
        res.sendFile(vendorFile('@babel/standalone', 'babel.min.js'));
    });

    // ---- API --------------------------------------------------------------
    app.get('/api/health', (req, res) => {
        res.json({ ok: true, name: 'Neng Photos', version: '1.0.0' });
    });

    app.get('/api/projects', async (req, res, next) => {
        try {
            const entries = await fsp.readdir(projectsDir);
            const metas = [];
            for (const entry of entries) {
                if (!entry.endsWith('.meta.json')) {
                    continue;
                }
                try {
                    const meta = await readJson(path.join(projectsDir, entry));
                    if (meta && typeof meta.id === 'string' && ID_PATTERN.test(meta.id)) {
                        metas.push(meta);
                    }
                } catch (err) {
                    // Ignore corrupt metadata files.
                }
            }
            metas.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
            res.json({ projects: metas });
        } catch (err) {
            next(err);
        }
    });

    app.get('/api/projects/:id', async (req, res, next) => {
        try {
            const id = req.params.id;
            if (!ID_PATTERN.test(id)) {
                return res.status(400).json({ error: 'Invalid project id.' });
            }
            let project;
            try {
                project = await readJson(projectFile(id));
            } catch (err) {
                if (err.code === 'ENOENT') {
                    return res.status(404).json({ error: 'Project not found.' });
                }
                throw err;
            }
            res.json({ project });
        } catch (err) {
            next(err);
        }
    });

    app.post('/api/projects', async (req, res, next) => {
        try {
            const validation = validateProjectPayload(req.body);
            if (!validation.ok) {
                return res.status(400).json({ error: validation.error });
            }
            const payload = validation.value;
            const now = new Date().toISOString();
            const id = payload.id || crypto.randomBytes(8).toString('hex');
            let createdAt = now;
            if (payload.id) {
                try {
                    const existingMeta = await readJson(metaFile(id));
                    if (existingMeta && existingMeta.createdAt) {
                        createdAt = existingMeta.createdAt;
                    }
                } catch (err) {
                    // Saving over an id whose metadata is missing simply creates fresh metadata.
                }
            }
            const project = {
                id,
                name: payload.name,
                createdAt,
                updatedAt: now,
                document: payload.document
            };
            const meta = {
                id,
                name: payload.name,
                width: payload.document.width,
                height: payload.document.height,
                layerCount: payload.document.layers.length,
                createdAt,
                updatedAt: now,
                thumbnail: payload.document.thumbnail || ''
            };
            await writeJsonAtomic(projectFile(id), project);
            await writeJsonAtomic(metaFile(id), meta);
            res.status(payload.id ? 200 : 201).json({ project: meta });
        } catch (err) {
            next(err);
        }
    });

    app.delete('/api/projects/:id', async (req, res, next) => {
        try {
            const id = req.params.id;
            if (!ID_PATTERN.test(id)) {
                return res.status(400).json({ error: 'Invalid project id.' });
            }
            try {
                await fsp.unlink(projectFile(id));
            } catch (err) {
                if (err.code === 'ENOENT') {
                    return res.status(404).json({ error: 'Project not found.' });
                }
                throw err;
            }
            try {
                await fsp.unlink(metaFile(id));
            } catch (err) {
                // Metadata might already be gone; that is fine.
            }
            res.json({ ok: true, id });
        } catch (err) {
            next(err);
        }
    });

    app.use('/api', (req, res) => {
        res.status(404).json({ error: 'Not found.' });
    });

    // Single-page fallback for any other GET request.
    app.get('*', (req, res) => {
        res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
    });

    // JSON / payload errors and unexpected failures.
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err && err.type === 'entity.too.large') {
            return res.status(413).json({ error: 'Project is too large to save.' });
        }
        if (err && err.type === 'entity.parse.failed') {
            return res.status(400).json({ error: 'Request body is not valid JSON.' });
        }
        console.error(err);
        res.status(500).json({ error: 'Internal server error.' });
    });

    return app;
}

if (require.main === module) {
    const port = Number(process.env.PORT) || 3000;
    const app = createApp();
    app.listen(port, () => {
        console.log('Neng Photos is running at http://localhost:' + port);
    });
}

module.exports = { createApp };
