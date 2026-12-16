function sqlLiteral(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

// Urutan penting: tabel anak (yang punya foreign key) harus dihapus lebih dulu
// dan diisi lebih belakangan. votes -> candidates memakai ON DELETE RESTRICT.
const DELETE_ORDER = ['votes', 'tokens', 'voters', 'audit_logs', 'candidates', 'settings'];
const INSERT_ORDER = ['settings', 'candidates', 'voters', 'tokens', 'votes', 'audit_logs'];

function buildSqlDump(tables) {
  const lines = [
    '-- Backup Database E-Voting Youth Conference PMR v2.0',
    `-- Diekspor pada: ${new Date().toISOString()}`,
    '',
  ];

  for (const tableName of DELETE_ORDER) {
    lines.push(`DELETE FROM ${tableName};`);
  }
  lines.push('');

  for (const tableName of INSERT_ORDER) {
    const rows = tables[tableName] || [];
    lines.push(`-- Tabel: ${tableName} (${rows.length} baris)`);
    for (const row of rows) {
      const cols = Object.keys(row);
      const vals = cols.map((c) => sqlLiteral(row[c]));
      lines.push(`INSERT INTO ${tableName} (${cols.join(', ')}) VALUES (${vals.join(', ')});`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export async function onRequestGet(context) {
  const { env } = context;
  const { DB } = env;
  const { errorJson, getSettingsMap, isAdminAuthorized, logAudit } = context.data.utils;

  const settings = await getSettingsMap(DB);
  if (!isAdminAuthorized(context.request, env, settings)) {
    return errorJson('Akses ditolak. PIN Panitia tidak valid.', 401);
  }

  const url = new URL(context.request.url);
  const format = url.searchParams.get('format') === 'sql' ? 'sql' : 'json';

  const [settingsRows, candidatesRows, votersRows, tokensRows, votesRows, logsRows] = await Promise.all([
    DB.prepare('SELECT key, value, updated_at FROM settings').all(),
    DB.prepare('SELECT * FROM candidates ORDER BY ballot_number ASC').all(),
    DB.prepare('SELECT * FROM voters ORDER BY id ASC').all(),
    DB.prepare('SELECT * FROM tokens ORDER BY id ASC').all(),
    DB.prepare('SELECT * FROM votes ORDER BY id ASC').all(),
    DB.prepare('SELECT * FROM audit_logs ORDER BY id ASC').all(),
  ]);

  const payload = {
    settings: settingsRows.results || [],
    candidates: candidatesRows.results || [],
    voters: votersRows.results || [],
    tokens: tokensRows.results || [],
    votes: votesRows.results || [],
    audit_logs: logsRows.results || [],
  };

  await logAudit(DB, 'BACKUP_DATA', `Ekspor penuh format ${format.toUpperCase()}`);

  const stamp = new Date().toISOString().slice(0, 10);

  if (format === 'sql') {
    const sqlText = buildSqlDump(payload);
    return new Response(sqlText, {
      status: 200,
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="backup-evoting-pmr-${stamp}.sql"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const jsonBody = JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      version: '2.0',
      tables: payload,
    },
    null,
    2
  );

  return new Response(jsonBody, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="backup-evoting-pmr-${stamp}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestPost(context) {
  const { env } = context;
  const { DB } = env;
  const { json, errorJson, getSettingsMap, isAdminAuthorized, logAudit } = context.data.utils;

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

  if (body.action === 'reset_votes') {
    await DB.batch([
      DB.prepare('DELETE FROM votes'),
      DB.prepare('DELETE FROM tokens'),
      DB.prepare(
        `UPDATE voters SET checked_in = 0, checked_in_at = NULL, token_issued = 0, token_mode = NULL, token_issued_at = NULL`
      ),
      DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('results_published', '0', datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = '0', updated_at = datetime('now')`
      ),
    ]);
    await logAudit(DB, 'RESET_SIMULASI', 'Seluruh suara, token, dan status presensi direset');
    return json({ ok: true, message: 'Data suara, token, dan status presensi berhasil direset.' });
  }

  return errorJson('Aksi tidak dikenali.', 400);
}
