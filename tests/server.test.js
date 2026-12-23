'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server.js');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function makePayload(overrides = {}) {
    return {
        name: 'Sunset poster',
        document: {
            width: 640,
            height: 480,
            activeLayerId: 'l1',
            thumbnail: PNG,
            layers: [
                { id: 'l1', name: 'Background', visible: true, opacity: 1, blendMode: 'source-over', type: 'raster', dataUrl: PNG, text: null },
                { id: 'l2', name: 'Sky', visible: true, opacity: 0.75, blendMode: 'screen', type: 'raster', dataUrl: PNG, text: null }
            ],
            ...overrides
        }
    };
}

let server;
let baseUrl;
let dataDir;

before(async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'neng-photos-test-'));
    const app = createApp({ dataDir });
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dataDir, { recursive: true, force: true });
});

async function request(method, url, body, headers = {}) {
    const options = { method, headers: { ...headers } };
    if (body !== undefined) {
        if (typeof body === 'string') {
            options.body = body;
        } else {
            options.body = JSON.stringify(body);
            options.headers['Content-Type'] = 'application/json';
        }
    }
    const res = await fetch(baseUrl + url, options);
    let data = null;
    const text = await res.text();
    try {
        data = JSON.parse(text);
    } catch (err) {
        data = text;
    }
    return { res, data };
}

test('health endpoint responds', async () => {
    const { res, data } = await request('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.name, 'Neng Photos');
});

test('serves the app shell, scripts and vendor bundles', async () => {
    const index = await request('GET', '/');
    assert.equal(index.res.status, 200);
    assert.match(index.data, /<title>Neng Photos<\/title>/);
    assert.match(index.data, /\/js\/core\.jsx/);
    assert.match(index.data, /\/js\/app\.jsx/);
    assert.match(index.data, /type="text\/babel"/);
    assert.match(index.data, /\/vendor\/react\.js/);

    const css = await request('GET', '/styles.css');
    assert.equal(css.res.status, 200);
    assert.match(css.data, /\.toolbar/);

    const core = await request('GET', '/js/core.jsx');
    assert.equal(core.res.status, 200);
    assert.match(core.data, /window\.NengCore/);

    const app = await request('GET', '/js/app\.jsx');
    assert.equal(app.res.status, 200);
    assert.match(app.data, /Neng Photos/);

    for (const [url, marker] of [
        ['/vendor/react.js', 'React'],
        ['/vendor/react-dom.js', 'ReactDOM'],
        ['/vendor/babel.min.js', 'Babel']
    ]) {
        const vendor = await request('GET', url);
        assert.equal(vendor.res.status, 200, url);
        assert.match(vendor.res.headers.get('content-type') || '', /javascript/, url);
        assert.ok(vendor.data.length > 1000, `${url} should be a real bundle`);
        assert.match(vendor.data, new RegExp(marker));
    }
});

test('serves SPA fallback for unknown non-API routes', async () => {
    const res = await fetch(baseUrl + '/some/client/route');
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Neng Photos/);
});

test('unknown API route returns JSON 404', async () => {
    const { res, data } = await request('GET', '/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.match(data.error, /Not found/);
});

test('project save, list, open, update and delete lifecycle', async () => {
    const created = await request('POST', '/api/projects', makePayload());
    assert.equal(created.res.status, 201);
    assert.match(created.data.project.id, /^[a-z0-9-]{4,64}$/);
    assert.equal(created.data.project.name, 'Sunset poster');
    assert.equal(created.data.project.width, 640);
    assert.equal(created.data.project.height, 480);
    assert.equal(created.data.project.layerCount, 2);
    assert.equal(created.data.project.thumbnail, PNG);
    const id = created.data.project.id;
    const createdAt = created.data.project.createdAt;
    assert.ok(createdAt);
    assert.ok(fs.existsSync(path.join(dataDir, 'projects', id + '.json')));
    assert.ok(fs.existsSync(path.join(dataDir, 'projects', id + '.meta.json')));

    const list = await request('GET', '/api/projects');
    assert.equal(list.res.status, 200);
    assert.equal(list.data.projects.length, 1);
    assert.equal(list.data.projects[0].id, id);

    const opened = await request('GET', '/api/projects/' + id);
    assert.equal(opened.res.status, 200);
    assert.equal(opened.data.project.id, id);
    assert.equal(opened.data.project.document.layers.length, 2);
    assert.equal(opened.data.project.document.layers[1].blendMode, 'screen');
    assert.equal(opened.data.project.document.layers[1].opacity, 0.75);
    assert.equal(opened.data.project.document.layers[0].dataUrl, PNG);

    // Update in place: same id, new name, createdAt preserved.
    const updated = await request('POST', '/api/projects', { ...makePayload({ activeLayerId: 'l2' }), id, name: 'Sunset poster v2' });
    assert.equal(updated.res.status, 200);
    assert.equal(updated.data.project.id, id);
    assert.equal(updated.data.project.name, 'Sunset poster v2');
    assert.equal(updated.data.project.createdAt, createdAt);
    const reopened = await request('GET', '/api/projects/' + id);
    assert.equal(reopened.data.project.name, 'Sunset poster v2');
    assert.equal(reopened.data.project.document.activeLayerId, 'l2');

    // A second project should show up in the list alongside the first.
    const second = await request('POST', '/api/projects', { ...makePayload(), name: 'Second project' });
    assert.equal(second.res.status, 201);
    const list2 = await request('GET', '/api/projects');
    assert.equal(list2.data.projects.length, 2);

    // Delete the first project.
    const deleted = await request('DELETE', '/api/projects/' + id);
    assert.equal(deleted.res.status, 200);
    assert.equal(deleted.data.ok, true);
    assert.equal(fs.existsSync(path.join(dataDir, 'projects', id + '.json')), false);
    assert.equal(fs.existsSync(path.join(dataDir, 'projects', id + '.meta.json')), false);

    const missing = await request('GET', '/api/projects/' + id);
    assert.equal(missing.res.status, 404);
    const deleteAgain = await request('DELETE', '/api/projects/' + id);
    assert.equal(deleteAgain.res.status, 404);

    const list3 = await request('GET', '/api/projects');
    assert.equal(list3.data.projects.length, 1);
    assert.equal(list3.data.projects[0].name, 'Second project');
});

test('text layers survive a save/load round trip', async () => {
    const payload = makePayload({
        activeLayerId: 't1',
        layers: [
            {
                id: 't1',
                name: 'Headline',
                visible: true,
                opacity: 1,
                blendMode: 'source-over',
                type: 'text',
                dataUrl: PNG,
                text: {
                    content: 'Neng\nPhotos',
                    x: 40,
                    y: 50,
                    fontSize: 72,
                    fontFamily: 'Georgia, serif',
                    bold: true,
                    italic: true,
                    color: '#ff3366'
                }
            }
        ]
    });
    const created = await request('POST', '/api/projects', { ...payload, name: 'Text roundtrip' });
    assert.equal(created.res.status, 201);
    const id = created.data.project.id;
    const opened = await request('GET', '/api/projects/' + id);
    const layer = opened.data.project.document.layers[0];
    assert.equal(layer.type, 'text');
    assert.equal(layer.text.content, 'Neng\nPhotos');
    assert.equal(layer.text.fontSize, 72);
    assert.equal(layer.text.bold, true);
    assert.equal(layer.text.italic, true);
    assert.equal(layer.text.color, '#ff3366');
});

test('invalid project payloads are rejected with 400 and not stored', async () => {
    const before = (await request('GET', '/api/projects')).data.projects.length;
    const badPayloads = [
        { ...makePayload(), name: '   ' },
        { ...makePayload(), document: { width: 0, height: 10, layers: [] } },
        { ...makePayload(), document: { ...makePayload().document, layers: [] } },
        { ...makePayload(), document: { ...makePayload().document, layers: [{ ...makePayload().document.layers[0], dataUrl: 'data:text/html;base64,PHNjcmlwdD4=' }] } },
        { ...makePayload(), document: { ...makePayload().document, layers: [{ ...makePayload().document.layers[0], blendMode: 'nope' }] } },
        { ...makePayload(), id: '../../etc/passwd' }
    ];
    for (const payload of badPayloads) {
        const { res, data } = await request('POST', '/api/projects', payload);
        assert.equal(res.status, 400, JSON.stringify(payload).slice(0, 100));
        assert.ok(data.error);
    }
    const afterCount = (await request('GET', '/api/projects')).data.projects.length;
    assert.equal(afterCount, before);
});

test('malformed JSON body returns 400', async () => {
    const { res, data } = await request('POST', '/api/projects', '{"name": "broken"', { 'Content-Type': 'application/json' });
    assert.equal(res.status, 400);
    assert.match(data.error, /valid JSON/);
});

test('unsafe project ids are rejected and traversal paths return 404 or 400', async () => {
    for (const id of ['..%2F..%2Fetc%2Fpasswd', 'UPPER', 'ab', 'has_underscore', 'x'.repeat(80)]) {
        const res = await fetch(baseUrl + '/api/projects/' + id);
        assert.ok([400, 404].includes(res.status), `GET ${id} -> ${res.status}`);
        const del = await fetch(baseUrl + '/api/projects/' + id, { method: 'DELETE' });
        assert.ok([400, 404].includes(del.status), `DELETE ${id} -> ${del.status}`);
    }
    const api400 = await request('GET', '/api/projects/valid_but_missing');
    assert.equal(api400.res.status, 400, 'underscore not allowed in id');
    const missing = await request('GET', '/api/projects/missing12');
    assert.equal(missing.res.status, 404);
});

test('server ignores corrupt files in the project store', async () => {
    fs.writeFileSync(path.join(dataDir, 'projects', 'broken.meta.json'), '{not json', 'utf8');
    fs.writeFileSync(path.join(dataDir, 'projects', 'broken.json'), '{not json', 'utf8');
    const list = await request('GET', '/api/projects');
    assert.equal(list.res.status, 200);
    for (const project of list.data.projects) {
        assert.notEqual(project.id, 'broken');
    }
    const broken = await request('GET', '/api/projects/broken');
    assert.equal(broken.res.status, 500);
});
