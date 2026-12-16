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

  if (action === 'save') {
    const id = body.id ? Number(body.id) : null;
    const ballotNumber = Number(body.ballot_number);
    const name = String(body.name || '').trim();
    const partyName = String(body.party_name || '').trim();
    const school = String(body.school || '').trim();
    const tagline = String(body.tagline || '').trim();
    const vision = String(body.vision || '').trim();
    const mission = String(body.mission || '').trim();
    // photo_url hanya diubah jika dikirim. Form admin tidak mengirim field ini,
    // sehingga jika dikosongkan di sini, foto kandidat akan ikut terhapus saat edit.
    const photoUrl = typeof body.photo_url === 'string' ? body.photo_url.trim() : null;
    const accentColor = String(body.accent_color || '#DC2626').trim();

    if (!ballotNumber || !name) {
      return errorJson('Nomor urut dan nama kandidat wajib diisi.', 400);
    }

    if (id) {
      await DB.prepare(
        `UPDATE candidates
         SET ballot_number = ?, name = ?, party_name = ?, school = ?, tagline = ?, vision = ?, mission = ?, photo_url = COALESCE(?, photo_url), accent_color = ?
         WHERE id = ?`
      )
        .bind(ballotNumber, name, partyName, school, tagline, vision, mission, photoUrl, accentColor, id)
        .run();
      await logAudit(DB, 'UBAH_KANDIDAT', `No. ${ballotNumber} ${name}`);
      return json({ ok: true, message: 'Data kandidat diperbarui.' });
    }

    await DB.prepare(
      `INSERT INTO candidates (ballot_number, name, party_name, school, tagline, vision, mission, photo_url, accent_color)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(ballotNumber, name, partyName, school, tagline, vision, mission, photoUrl || '', accentColor)
      .run();
    await logAudit(DB, 'TAMBAH_KANDIDAT', `No. ${ballotNumber} ${name}`);
    return json({ ok: true, message: 'Kandidat baru ditambahkan.' });
  }

  if (action === 'delete') {
    const id = Number(body.id);
    if (!id) return errorJson('ID kandidat tidak valid.', 400);
    const votesCount = await DB.prepare('SELECT COUNT(*) AS cnt FROM votes WHERE candidate_id = ?')
      .bind(id)
      .first();
    if (votesCount && Number(votesCount.cnt) > 0) {
      return errorJson('Kandidat yang sudah memiliki suara masuk tidak dapat dihapus.', 409);
    }
    await DB.prepare('DELETE FROM candidates WHERE id = ?').bind(id).run();
    await logAudit(DB, 'HAPUS_KANDIDAT', `Kandidat #${id} dihapus`);
    return json({ ok: true, message: 'Kandidat berhasil dihapus.' });
  }

  return errorJson('Aksi tidak dikenali.', 400);
}
