import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validateProjectPayload } from './lib/pure';
import type { ValidatedProject } from './lib/pure';

const ROOT = path.resolve(__dirname, '..');
const ID_PATTERN = /^[a-z0-9-]{4,64}$/;

interface ProjectMeta {
    id: string;
    name: string;
    width: number;
    height: number;
    layerCount: number;
    createdAt: string;
    updatedAt: string;
    thumbnail: string;
}

interface CreateAppOptions {
    dataDir?: string;
}

function writeFileAtomic(file: string, content: string): void {
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = file + '.' + process.pid + '.' + Date.now() + '.' + Math.random().toString(36).slice(2, 8) + '.tmp';
    fs.writeFileSync(tmp, content, 'utf8');
    fs.renameSync(tmp, file);
}

function readJsonFile<T>(file: string): T {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

function isValidId(id: string): boolean {
    return ID_PATTERN.test(id);
}

function generateId(projectsDir: string): string {
    for (let i = 0; i < 20; i++) {
        const id = crypto.randomBytes(8).toString('hex');
        if (!fs.existsSync(path.join(projectsDir, id + '.json'))) {
            return id;
        }
    }
    return crypto.randomBytes(16).toString('hex').slice(0, 32);
}

function toMeta(project: any): ProjectMeta {
    return {
        id: project.id,
        name: project.name,
        width: project.width,
        height: project.height,
        layerCount: project.layerCount,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        thumbnail: project.thumbnail || ''
    };
}

export function createApp(options: CreateAppOptions = {}) {
    const app = express();
    const dataDir = options.dataDir || process.env.NENG_DATA_DIR || path.join(ROOT, 'data');
    const projectsDir = path.join(dataDir, 'projects');
    const publicDir = path.join(ROOT, 'public');
    fs.mkdirSync(projectsDir, { recursive: true });

    app.disable('x-powered-by');
    app.use(express.json({ limit: '60mb' }));

    // Vendor React bundles are kept available for pages that want the UMD builds.
    const reactUmd = path.join(ROOT, 'node_modules', 'react', 'umd', 'react.development.js');
    const reactDomUmd = path.join(ROOT, 'node_modules', 'react-dom', 'umd', 'react-dom.development.js');
    app.get('/vendor/react.js', (req, res, next) => {
        res.type('application/javascript');
        res.sendFile(reactUmd, (err) => { if (err) { next(); } });
    });
    app.get('/vendor/react-dom.js', (req, res, next) => {
        res.type('application/javascript');
        res.sendFile(reactDomUmd, (err) => { if (err) { next(); } });
    });

    app.get('/api/health', (req, res) => {
        res.json({ ok: true, name: 'Neng Photos' });
    });

    app.get('/api/projects', (req, res) => {
        let files: string[] = [];
        try {
            files = fs.readdirSync(projectsDir);
        } catch (err) {
            files = [];
        }
        const projects: ProjectMeta[] = [];
        for (const file of files) {
            if (!file.endsWith('.meta.json')) {
                continue;
            }
            const id = file.slice(0, -'.meta.json'.length);
            if (!isValidId(id)) {
                continue;
            }
            try {
                const meta = readJsonFile<ProjectMeta>(path.join(projectsDir, file));
                if (!meta || typeof meta !== 'object' || meta.id !== id || typeof meta.name !== 'string') {
                    continue;
                }
                projects.push(toMeta(meta));
            } catch (err) {
                // Ignore corrupt metadata files.
            }
        }
        projects.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
        res.json({ projects });
    });

    app.post('/api/projects', (req, res) => {
        const validation = validateProjectPayload(req.body);
        if (!validation.ok) {
            res.status(400).json({ error: validation.error });
            return;
        }
        const valid: ValidatedProject = validation.value;
        const doc = valid.document;
        let id = valid.id || '';
        let existed = false;
        let createdAt = new Date().toISOString();

        if (id) {
            const existingFile = path.join(projectsDir, id + '.json');
            if (fs.existsSync(existingFile)) {
                existed = true;
                try {
                    const existing = readJsonFile<any>(existingFile);
                    if (existing && typeof existing.createdAt === 'string') {
                        createdAt = existing.createdAt;
                    }
                } catch (err) {
                    // Keep a fresh timestamp when the existing record is corrupt.
                }
            }
        } else {
            id = generateId(projectsDir);
        }

        if (!isValidId(id)) {
            res.status(400).json({ error: 'Invalid project id.' });
            return;
        }

        const now = new Date().toISOString();
        const meta: ProjectMeta = {
            id,
            name: valid.name,
            width: doc.width,
            height: doc.height,
            layerCount: doc.layers.length,
            createdAt,
            updatedAt: now,
            thumbnail: doc.thumbnail || ''
        };
        const record = Object.assign({}, meta, { document: doc });

        try {
            writeFileAtomic(path.join(projectsDir, id + '.meta.json'), JSON.stringify(meta));
            writeFileAtomic(path.join(projectsDir, id + '.json'), JSON.stringify(record));
        } catch (err) {
            res.status(500).json({ error: 'Could not save the project.' });
            return;
        }
        res.status(existed ? 200 : 201).json({ project: record });
    });

    app.get('/api/projects/:id', (req, res) => {
        const id = req.params.id;
        if (!isValidId(id)) {
            res.status(400).json({ error: 'Invalid project id.' });
            return;
        }
        const file = path.join(projectsDir, id + '.json');
        if (!fs.existsSync(file)) {
            res.status(404).json({ error: 'Project not found.' });
            return;
        }
        try {
            const project = readJsonFile<any>(file);
            if (!project || typeof project !== 'object' || !project.document) {
                throw new Error('Malformed project');
            }
            res.json({ project: Object.assign({}, project, toMeta(project)) });
        } catch (err) {
            res.status(500).json({ error: 'Could not read the saved project.' });
        }
    });

    app.delete('/api/projects/:id', (req, res) => {
        const id = req.params.id;
        if (!isValidId(id)) {
            res.status(400).json({ error: 'Invalid project id.' });
            return;
        }
        const projectFile = path.join(projectsDir, id + '.json');
        const metaFile = path.join(projectsDir, id + '.meta.json');
        if (!fs.existsSync(projectFile) && !fs.existsSync(metaFile)) {
            res.status(404).json({ error: 'Project not found.' });
            return;
        }
        try {
            for (const file of [projectFile, metaFile]) {
                try {
                    fs.unlinkSync(file);
                } catch (err: any) {
                    if (!err || err.code !== 'ENOENT') {
                        throw err;
                    }
                }
            }
            res.json({ ok: true });
        } catch (err) {
            res.status(500).json({ error: 'Could not delete the project.' });
        }
    });

    app.use('/api', (req, res) => {
        res.status(404).json({ error: 'Not found' });
    });

    app.use(express.static(publicDir));

    app.get('*', (req, res) => {
        res.sendFile(path.join(publicDir, 'index.html'));
    });

    // JSON parse errors and other middleware errors.
    app.use((err: any, req: Request, res: Response, next: NextFunction) => {
        if (res.headersSent) {
            next(err);
            return;
        }
        if (err && (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err))) {
            res.status(400).json({ error: 'Request body is not valid JSON.' });
            return;
        }
        if (err && err.type === 'entity.too.large') {
            res.status(413).json({ error: 'Request body is too large.' });
            return;
        }
        res.status(500).json({ error: 'Internal server error.' });
    });

    return app;
}

if (require.main === module) {
    const port = Number(process.env.PORT) || 3000;
    const app = createApp();
    app.listen(port, () => {
        console.log('Neng Photos server running at http://localhost:' + port);
    });
}
