#!/usr/bin/env node
/**
 * Simple HTTP server for the Student & Office Management Web App.
 * Node.js alternative to server.py — no dependencies required.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8000;
const ENTITY_TYPES = ['offices', 'students', 'assignments'];
const DATA_DIR = path.join(__dirname, 'data');
const ARCHIVE_DIR = path.join(__dirname, 'data_old');

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
};

const NO_CACHE_EXTS = ['.json', '.js', '.css', '.html'];

function ensureDataFiles() {
    for (const dir of [DATA_DIR, ARCHIVE_DIR]) {
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        for (const entity of ENTITY_TYPES) {
            const filePath = path.join(dir, `${entity}.json`);
            if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, '[]');
        }
    }
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', chunk => chunks.push(chunk));
        req.on('end', () => resolve(Buffer.concat(chunks).toString()));
        req.on('error', reject);
    });
}

function jsonResponse(res, code, obj) {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(obj));
}

function serveStatic(req, res) {
    let filePath = path.join(__dirname, req.url.split('?')[0]);
    if (filePath.endsWith('/')) filePath = path.join(filePath, 'index.html');

    // Prevent directory traversal
    if (!filePath.startsWith(__dirname)) {
        res.writeHead(403);
        res.end();
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }

        const ext = path.extname(filePath);
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const headers = { 'Content-Type': contentType };

        if (NO_CACHE_EXTS.includes(ext)) {
            headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0';
            headers['Pragma'] = 'no-cache';
            headers['Expires'] = '0';
        }

        res.writeHead(200, headers);
        fs.createReadStream(filePath).pipe(res);
    });
}

const server = http.createServer(async (req, res) => {
    const urlPath = req.url.split('?')[0];
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    console.log(`[${timestamp}] "${req.method} ${req.url}"`);

    if (req.method === 'POST' && urlPath.startsWith('/api/save/')) {
        const entity = urlPath.slice('/api/save/'.length);
        if (!ENTITY_TYPES.includes(entity)) {
            return jsonResponse(res, 404, { error: `Unknown entity type: ${entity}` });
        }
        try {
            const body = await readBody(req);
            const data = JSON.parse(body);
            fs.writeFileSync(path.join(DATA_DIR, `${entity}.json`), JSON.stringify(data, null, 2));
            jsonResponse(res, 200, { ok: true });
        } catch (e) {
            jsonResponse(res, 500, { error: e.message });
        }

    } else if (req.method === 'POST' && urlPath.startsWith('/api/archive/')) {
        const entity = urlPath.slice('/api/archive/'.length);
        if (!ENTITY_TYPES.includes(entity)) {
            return jsonResponse(res, 404, { error: `Unknown entity type: ${entity}` });
        }
        try {
            const body = await readBody(req);
            const newItems = JSON.parse(body);
            const archivePath = path.join(ARCHIVE_DIR, `${entity}.json`);
            const existing = JSON.parse(fs.readFileSync(archivePath, 'utf-8'));
            if (Array.isArray(newItems)) {
                existing.push(...newItems);
            } else {
                existing.push(newItems);
            }
            fs.writeFileSync(archivePath, JSON.stringify(existing, null, 2));
            jsonResponse(res, 200, { ok: true });
        } catch (e) {
            jsonResponse(res, 500, { error: e.message });
        }

    } else if (req.method === 'POST' && urlPath === '/api/upload/photo') {
        try {
            const body = await readBody(req);
            const { filename, data } = JSON.parse(body);
            const safeName = path.basename(filename);
            const imgBuffer = Buffer.from(data, 'base64');
            const outPath = path.join(__dirname, 'static', safeName);
            fs.writeFile(outPath, imgBuffer, (err) => {
                if (err) {
                    jsonResponse(res, 500, { error: err.message });
                } else {
                    jsonResponse(res, 200, { path: `static/${safeName}` });
                }
            });
        } catch (e) {
            jsonResponse(res, 500, { error: e.message });
        }

    } else if (req.method === 'GET') {
        serveStatic(req, res);

    } else {
        res.writeHead(404);
        res.end();
    }
});

ensureDataFiles();

server.listen(PORT, () => {
    console.log('');
    console.log('='.repeat(60));
    console.log('Student & Office Management Web App Server (Node.js)');
    console.log('='.repeat(60));
    console.log(`Server running at: http://localhost:${PORT}/`);
    console.log(`Serving directory: ${__dirname}`);
    console.log('');
    console.log('Press Ctrl+C to stop the server');
    console.log('');
    console.log('='.repeat(60));
    console.log('');
});
