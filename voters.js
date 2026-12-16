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

  const action = body.action;

  if (action === 'add') {
    const name = String(body.name || '').trim();
    const school = String(body.school || '').trim();
    const phoneLast4 = String(body.phone_last4 || '').replace(/\D/g, '').slice(-4);
    if (!name || !school || phoneLast4.length !== 4) {
      return errorJson('Nama, asal sekolah, dan 4 digit terakhir nomor HP wajib diisi.', 400);
    }
    await DB.prepare('INSERT INTO voters (name, school, phone_last4) VALUES (?, ?, ?)')
      .bind(name, school, phoneLast4)
      .run();
    await logAudit(DB, 'TAMBAH_DPT', `${name} (${school})`);
    return json({ ok: true, message: 'Peserta DPT ditambahkan.' });
  }

  if (action === 'import') {
    const rows = Array.isArray(body.voters) ? body.voters : [];
    const validRows = [];
    for (const r of rows) {
      const name = String(r.name || '').trim();
      const school = String(r.school || '').trim();
      const phoneLast4 = String(r.phone_last4 || '').replace(/\D/g, '').slice(-4);
      if (name && school && phoneLast4.length === 4) {
        validRows.push({ name, school, phoneLast4 });
      }
    }
    if (validRows.length === 0) {
      return errorJson('Tidak ada baris DPT valid (butuh nama, sekolah, dan 4 digit HP).', 400);
    }

    const stmts = validRows.map((r) =>
      DB.prepare('INSERT INTO voters (name, school, phone_last4) VALUES (?, ?, ?)').bind(
        r.name,
        r.school,
        r.phoneLast4
      )
    );
    await DB.batch(stmts);
    await logAudit(DB, 'IMPOR_DPT', `${validRows.length} peserta ditambahkan`);
    return json({ ok: true, count: validRows.length, message: `${validRows.length} peserta berhasil diimpor.` });
  }

  if (action === 'mark_physical_token') {
    const voterId = Number(body.voter_id);
    if (!voterId) return errorJson('ID peserta tidak valid.', 400);

    const res = await DB.prepare(
      `UPDATE voters
       SET checked_in = 1,
           checked_in_at = COALESCE(checked_in_at, datetime('now')),
           token_issued = 1,
           token_mode = 'physical',
           token_issued_at = datetime('now')
       WHERE id = ? AND token_issued = 0`
    )
      .bind(voterId)
      .run();

    if (!res.meta || res.meta.changes !== 1) {
      return errorJson('Peserta tidak ditemukan atau sudah tercatat menerima token.', 409);
    }
    await logAudit(DB, 'SERAH_TOKEN_FISIK', `Peserta #${voterId} menerima kartu token fisik`);
    return json({ ok: true, message: 'Status penerimaan kartu token fisik dicatat.' });
  }

  if (action === 'checkin_only') {
    const voterId = Number(body.voter_id);
    if (!voterId) return errorJson('ID peserta tidak valid.', 400);
    await DB.prepare(
      `UPDATE voters SET checked_in = 1, checked_in_at = COALESCE(checked_in_at, datetime('now')) WHERE id = ?`
    )
      .bind(voterId)
      .run();
    return json({ ok: true, message: 'Kehadiran peserta dicatat.' });
  }

  if (action === 'delete') {
    const voterId = Number(body.voter_id);
    if (!voterId) return errorJson('ID peserta tidak valid.', 400);
    await DB.prepare('DELETE FROM voters WHERE id = ?').bind(voterId).run();
    await logAudit(DB, 'HAPUS_DPT', `Peserta #${voterId} dihapus`);
    return json({ ok: true, message: 'Peserta dihapus dari DPT.' });
  }

  return errorJson('Aksi tidak dikenali.', 400);
}
