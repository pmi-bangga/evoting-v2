export async function onRequestGet(context) {
  const { env } = context;
  const { DB } = env;
  const { json, errorJson, getSettingsMap, isAdminAuthorized } = context.data.utils;

  const settings = await getSettingsMap(DB);
  if (!isAdminAuthorized(context.request, env, settings)) {
    return errorJson('Akses ditolak. PIN Panitia tidak valid.', 401);
  }

  const res = await DB.prepare(
    `SELECT id, code, status, channel, created_at, issued_at, used_at
     FROM tokens
     ORDER BY id DESC`
  ).all();

  return json(
    {
      ok: true,
      tokens: res.results || [],
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPost(context) {
  const { env } = context;
  const { DB } = env;
  const { json, errorJson, getSettingsMap, isAdminAuthorized, generateTokenCode, logAudit } =
    context.data.utils;

  const settings = await getSettingsMap(DB);
  if (!isAdminAuthorized(context.request, env, settings)) {
    return errorJson('Akses ditolak. PIN Panitia tidak valid.', 401);
  }

  let body;
  try {
    body = await context.request.json();
  } catch (_) {
    return errorJson('Format JSON tidak valid.', 400);
  }

  const action = body.action;

  if (action === 'generate') {
    const count = Math.min(Math.max(Number(body.count) || 10, 1), 150);
    const mode = body.mode === 'available' ? 'available' : 'physical_issued';
    const prefix = String(body.prefix || 'PMR')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'PMR';

    const codes = new Set();
    while (codes.size < count) {
      codes.add(generateTokenCode(prefix));
    }

    const created = [];
    for (const code of codes) {
      try {
        if (mode === 'physical_issued') {
          await DB.prepare(
            `INSERT INTO tokens (code, status, channel, issued_at) VALUES (?, 'issued', 'physical', datetime('now'))`
          )
            .bind(code)
            .run();
        } else {
          await DB.prepare(
            `INSERT INTO tokens (code, status, channel) VALUES (?, 'available', 'unassigned')`
          )
            .bind(code)
            .run();
        }
        created.push(code);
      } catch (_) {
        // Lewati jika kebetulan duplikat dengan token lama
      }
    }

    await logAudit(
      DB,
      'BUAT_TOKEN',
      `${created.length} token (${mode === 'physical_issued' ? 'Fisik Siap Cetak' : 'Pool Cadangan'})`
    );
    return json({
      ok: true,
      count: created.length,
      codes: created,
      message: `${created.length} token baru berhasil dibuat.`,
    });
  }

  if (action === 'void') {
    const tokenId = Number(body.id);
    if (!tokenId) return errorJson('ID token tidak valid.', 400);
    const res = await DB.prepare(
      `UPDATE tokens SET status = 'void' WHERE id = ? AND status IN ('available', 'issued')`
    )
      .bind(tokenId)
      .run();
    if (!res.meta || res.meta.changes !== 1) {
      return errorJson('Token tidak dapat dibatalkan (mungkin sudah terpakai).', 409);
    }
    await logAudit(DB, 'BATAL_TOKEN', `Token #${tokenId} dinonaktifkan`);
    return json({ ok: true, message: 'Token dibatalkan.' });
  }

  return errorJson('Aksi tidak dikenali.', 400);
}
