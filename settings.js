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

  const updates = [];
  const logDetails = [];

  if (typeof body.voting_open === 'boolean') {
    const val = body.voting_open ? '1' : '0';
    updates.push(
      DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('voting_open', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(val)
    );
    logDetails.push(body.voting_open ? 'Bilik suara DIBUKA' : 'Bilik suara DITUTUP');
  }

  if (typeof body.results_published === 'boolean') {
    const val = body.results_published ? '1' : '0';
    updates.push(
      DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('results_published', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(val)
    );
    logDetails.push(body.results_published ? 'Hasil proyektor DIPUBLIKASIKAN' : 'Proyektor mode SIAGA');
  }

  if (typeof body.hybrid_digital_enabled === 'boolean') {
    const val = body.hybrid_digital_enabled ? '1' : '0';
    updates.push(
      DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('hybrid_digital_enabled', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(val)
    );
    logDetails.push(body.hybrid_digital_enabled ? 'Token digital aktif' : 'Mode kartu fisik saja');
  }

  if (typeof body.event_title === 'string' && body.event_title.trim()) {
    updates.push(
      DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('event_title', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(body.event_title.trim())
    );
    logDetails.push(`Judul acara diperbarui`);
  }

  if (typeof body.organization === 'string' && body.organization.trim()) {
    updates.push(
      DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('organization', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(body.organization.trim())
    );
  }

  // Jika ADMIN_PIN sudah diatur di env, PIN itu yang dipakai dan mengabaikan nilai di database.
  // Mengubah PIN dari panel akan membuat panitia terkunci, jadi ditolak secara eksplisit.
  if (typeof body.new_admin_pin === 'string' && body.new_admin_pin.trim() && env && env.ADMIN_PIN) {
    return errorJson(
      'PIN diatur melalui variabel ADMIN_PIN di Cloudflare. Ubah di Settings → Variables, bukan dari panel ini.',
      400
    );
  }

  if (typeof body.new_admin_pin === 'string' && body.new_admin_pin.trim().length >= 4) {
    updates.push(
      DB.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('admin_pin', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(body.new_admin_pin.trim())
    );
    logDetails.push('PIN admin diubah');
  }

  if (updates.length === 0) {
    return errorJson('Tidak ada perubahan pengaturan yang dikirim.', 400);
  }

  await DB.batch(updates);
  await logAudit(DB, 'PENGATURAN', logDetails.join('; ') || 'Pengaturan diperbarui');

  return json({ ok: true, message: 'Pengaturan berhasil disimpan.' });
}
