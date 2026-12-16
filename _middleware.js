const TOKEN_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function errorJson(message, status = 400, extra = {}) {
  return json({ ok: false, error: message, ...extra }, status, {
    'Cache-Control': 'no-store',
  });
}

function normalizeToken(input) {
  return String(input || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function generateTokenCode(prefix = 'PMR') {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => TOKEN_ALPHABET[b % TOKEN_ALPHABET.length]);
  return `${prefix}-${chars.slice(0, 4).join('')}-${chars.slice(4, 6).join('')}`;
}

async function getSettingsMap(db) {
  const defaults = {
    event_title: 'Youth Conference PMR 2026',
    organization: 'Palang Merah Indonesia (PMI) Kabupaten Purbalingga',
    voting_open: '1',
    results_published: '0',
    hybrid_digital_enabled: '1',
    // admin_pin sengaja TIDAK memiliki default. PIN wajib diatur lewat env ADMIN_PIN
    // di Cloudflare Pages (atau lewat panel admin). Default publik akan membahayakan.
  };
  try {
    const res = await db.prepare('SELECT key, value FROM settings').all();
    for (const row of res.results || []) {
      defaults[row.key] = row.value;
    }
  } catch (_) {
    // Fallback ke default jika tabel belum diinisialisasi
  }
  return defaults;
}

function extractAdminPin(request) {
  const headerPin = request.headers.get('X-Admin-Pin');
  if (headerPin) return headerPin.trim();
  const auth = request.headers.get('Authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function isAdminAuthorized(request, env, settings) {
  const provided = extractAdminPin(request);
  const expected = String((env && env.ADMIN_PIN) || settings.admin_pin || '');
  // Tanpa PIN yang dikonfigurasi, akses panel admin ditolak sepenuhnya.
  if (!expected) return false;
  return Boolean(provided) && provided === expected;
}

async function logAudit(db, action, detail = '') {
  try {
    await db
      .prepare('INSERT INTO audit_logs (action, detail) VALUES (?, ?)')
      .bind(String(action), String(detail))
      .run();
  } catch (_) {
    // Jangan gagalkan operasi utama jika audit log gagal
  }
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Pin, Authorization',
      },
    });
  }

  if (!context.env || !context.env.DB) {
    return errorJson(
      'Database D1 (binding "DB") belum terhubung. Atur di Cloudflare Pages: Settings -> Bindings -> D1 database (Variable name: DB).',
      503
    );
  }

  context.data.utils = {
    json,
    errorJson,
    normalizeToken,
    generateTokenCode,
    getSettingsMap,
    isAdminAuthorized,
    logAudit,
  };

  try {
    return await context.next();
  } catch (err) {
    const message = err && err.message ? err.message : 'Terjadi kesalahan pada server.';
    return errorJson(`Kesalahan server: ${message}`, 500);
  }
}
