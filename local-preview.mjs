#!/usr/bin/env node
/**
 * Server Pratinjau Lokal (Zero-Dependency) untuk Sistem E-Voting PMR v2.0
 * Menggunakan Node.js built-in (node:http + node:sqlite) untuk mensimulasikan
 * Cloudflare Pages + Pages Functions + D1 Database di komputer lokal.
 *
 * File ini TIDAK wajib diunggah ke GitHub/Cloudflare, namun aman jika ikut terunggah.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 8788);
const DB_FILE = path.join(ROOT, '.local-evoting.sqlite');

// Wrapper kompatibel API Cloudflare D1 di atas node:sqlite
function createD1Wrapper(sqlite) {
  function makeStatement(sql, params = []) {
    return {
      bind(...args) {
        return makeStatement(sql, args);
      },
      async first() {
        const stmt = sqlite.prepare(sql);
        const row = stmt.get(...params);
        return row === undefined ? null : row;
      },
      async all() {
        const stmt = sqlite.prepare(sql);
        const results = stmt.all(...params);
        return { results, success: true, meta: {} };
      },
      async run() {
        const stmt = sqlite.prepare(sql);
        const info = stmt.run(...params);
        return {
          success: true,
          meta: {
            changes: Number(info.changes || 0),
            last_row_id: Number(info.lastInsertRowid || 0),
          },
        };
      },
    };
  }

  return {
    prepare(sql) {
      return makeStatement(sql);
    },
    async batch(statements) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const out = [];
        for (const s of statements) {
          out.push(await s.run());
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

const isNewDb = !fs.existsSync(DB_FILE);
const sqlite = new DatabaseSync(DB_FILE);
sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

if (isNewDb) {
  const schema = fs.readFileSync(path.join(ROOT, 'schema.sql'), 'utf8');
  const seed = fs.readFileSync(path.join(ROOT, 'seed.sql'), 'utf8');
  sqlite.exec(schema);
  sqlite.exec(seed);
  // Token demo hanya untuk uji lokal (tidak ikut seed produksi)
  sqlite.exec(fs.readFileSync(path.join(ROOT, 'seed-demo-tokens.sql'), 'utf8'));
  console.log('Database SQLite lokal dibuat dan diisi dari schema.sql + seed.sql + seed-demo-tokens.sql');
}

const DB = createD1Wrapper(sqlite);
const env = {
  DB,
  // PIN lokal default hanya untuk uji coba di komputer sendiri (bukan produksi)
  ADMIN_PIN: process.env.ADMIN_PIN || 'pmr2026',
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.sql': 'application/sql; charset=utf-8',
};

async function readRequestBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function handleApi(req, res, pathname) {
  const relPath = pathname.replace(/^\/api\//, '');
  const fnPath = path.join(ROOT, 'functions', 'api', `${relPath}.js`);
  if (!fs.existsSync(fnPath)) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Endpoint API tidak ditemukan.' }));
    return;
  }

  const bodyBuf = ['GET', 'HEAD'].includes(req.method) ? null : await readRequestBody(req);
  const fullUrl = `http://${req.headers.host}${req.url}`;
  const webRequest = new Request(fullUrl, {
    method: req.method,
    headers: req.headers,
    body: bodyBuf && bodyBuf.length > 0 ? bodyBuf : undefined,
  });

  const middlewareMod = await import(pathToFileURL(path.join(ROOT, 'functions', 'api', '_middleware.js')).href);
  const handlerMod = await import(pathToFileURL(fnPath).href);

  const methodKey = `onRequest${req.method[0].toUpperCase()}${req.method.slice(1).toLowerCase()}`;
  const targetHandler = handlerMod[methodKey] || handlerMod.onRequest;

  if (!targetHandler) {
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: `Method ${req.method} tidak didukung.` }));
    return;
  }

  const context = {
    request: webRequest,
    env,
    data: {},
    next: async () => targetHandler(context),
  };

  const webResponse = await middlewareMod.onRequest(context);
  const respHeaders = {};
  webResponse.headers.forEach((v, k) => {
    respHeaders[k] = v;
  });
  res.writeHead(webResponse.status, respHeaders);
  const ab = await webResponse.arrayBuffer();
  res.end(Buffer.from(ab));
}

function serveStatic(res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  let fullPath = path.join(ROOT, filePath);

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    const htmlCandidate = path.join(ROOT, `${filePath}.html`);
    if (fs.existsSync(htmlCandidate)) {
      fullPath = htmlCandidate;
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Halaman tidak ditemukan');
      return;
    }
  }

  const ext = path.extname(fullPath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj.pathname);
    } else {
      serveStatic(res, urlObj.pathname);
    }
  } catch (err) {
    console.error(err);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: err.message }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Server E-Voting PMR v2.0 aktif di http://127.0.0.1:${PORT}`);
  console.log(`  - Bilik Suara  : http://127.0.0.1:${PORT}/`);
  console.log(`  - Presensi     : http://127.0.0.1:${PORT}/presensi`);
  console.log(`  - Proyektor    : http://127.0.0.1:${PORT}/results`);
  console.log(`  - Panel Admin  : http://127.0.0.1:${PORT}/admin (PIN: pmr2026)`);
});
