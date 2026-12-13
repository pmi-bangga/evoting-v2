export async function onRequestGet(context) {
  const { DB } = context.env;
  const { json, getSettingsMap } = context.data.utils;

  const settings = await getSettingsMap(DB);
  // PENTING: Jangan pernah mengembalikan phone_last4 ke client publik!
  const votersRes = await DB.prepare(
    `SELECT id, name, school, checked_in, checked_in_at, token_issued, token_mode
     FROM voters
     ORDER BY school ASC, name ASC`
  ).all();

  const voters = votersRes.results || [];
  const schools = [...new Set(voters.map((v) => v.school))];

  return json(
    {
      ok: true,
      event_title: settings.event_title,
      organization: settings.organization,
      hybrid_digital_enabled: settings.hybrid_digital_enabled === '1',
      schools,
      voters,
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}

export async function onRequestPost(context) {
  const { DB } = context.env;
  const { json, errorJson, getSettingsMap, generateTokenCode } = context.data.utils;

  let body;
  try {
    body = await context.request.json();
  } catch (_) {
    return errorJson('Format JSON tidak valid.', 400);
  }

  const voterId = Number(body.voter_id);
  const phoneLast4 = String(body.phone_last4 || '').replace(/\D/g, '').slice(-4);

  if (!voterId || phoneLast4.length !== 4) {
    return errorJson('Pilih peserta dan masukkan tepat 4 digit terakhir nomor HP.', 400);
  }

  const voter = await DB.prepare(
    'SELECT id, name, school, phone_last4, checked_in, token_issued, token_mode FROM voters WHERE id = ?'
  )
    .bind(voterId)
    .first();

  if (!voter) {
    return errorJson('Data peserta tidak ditemukan dalam DPT.', 404);
  }

  if (String(voter.phone_last4) !== phoneLast4) {
    return errorJson('Verifikasi gagal: 4 digit terakhir nomor HP tidak cocok.', 403);
  }

  const settings = await getSettingsMap(DB);
  const hybridDigital = settings.hybrid_digital_enabled === '1';

  // Jika peserta sudah pernah menerima token sebelumnya (anti double claim)
  if (voter.token_issued === 1) {
    return json({
      ok: true,
      already_issued: true,
      mode: voter.token_mode || 'physical',
      voter: {
        id: voter.id,
        name: voter.name,
        school: voter.school,
        checked_in: true,
        token_issued: true,
      },
      message:
        'Kehadiran Anda sudah terverifikasi dan hak suara Anda telah diterbitkan sebelumnya. Demi asas rahasia, token tidak ditampilkan ulang. Hubungi panitia jika mengalami kendala.',
    });
  }

  // Mode Jalur Cadangan Fisik (jika mode digital dinonaktifkan oleh panitia)
  if (!hybridDigital) {
    await DB.prepare(
      `UPDATE voters
       SET checked_in = 1, checked_in_at = COALESCE(checked_in_at, datetime('now'))
       WHERE id = ?`
    )
      .bind(voter.id)
      .run();

    return json({
      ok: true,
      already_issued: false,
      mode: 'physical',
      voter: {
        id: voter.id,
        name: voter.name,
        school: voter.school,
        checked_in: true,
        token_issued: false,
      },
      message:
        'Presensi berhasil dicatat! Silakan menuju meja panitia untuk mengambil kartu token fisik Anda.',
    });
  }

  // Mode Jalur Utama Digital (Hybrid):
  // 1. Cari token pool 'available' atau cetak token digital baru yang tidak terhubung dengan voter_id
  let tokenRow = await DB.prepare(
    `SELECT id, code FROM tokens WHERE status = 'available' ORDER BY id ASC LIMIT 1`
  ).first();

  let tokenCode = tokenRow ? tokenRow.code : null;

  if (tokenRow) {
    const claim = await DB.prepare(
      `UPDATE tokens
       SET status = 'issued', channel = 'digital', issued_at = datetime('now')
       WHERE id = ? AND status = 'available'`
    )
      .bind(tokenRow.id)
      .run();
    if (!claim.meta || claim.meta.changes !== 1) {
      tokenCode = null;
    }
  }

  // Jika stok pool habis atau terjadi race condition, buat token digital baru yang unik
  if (!tokenCode) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidateCode = generateTokenCode('PMR');
      try {
        await DB.prepare(
          `INSERT INTO tokens (code, status, channel, issued_at)
           VALUES (?, 'issued', 'digital', datetime('now'))`
        )
          .bind(candidateCode)
          .run();
        tokenCode = candidateCode;
        break;
      } catch (_) {
        // Coba kode lain jika kebetulan duplikat
      }
    }
  }

  if (!tokenCode) {
    return errorJson('Gagal menerbitkan token digital. Silakan minta kartu fisik ke panitia.', 500);
  }

  // Tandai voter hadir & sudah menerima token digital (TANPA menyimpan kode token di tabel voters)
  const voterUpdate = await DB.prepare(
    `UPDATE voters
     SET checked_in = 1,
         checked_in_at = COALESCE(checked_in_at, datetime('now')),
         token_issued = 1,
         token_mode = 'digital',
         token_issued_at = datetime('now')
     WHERE id = ? AND token_issued = 0`
  )
    .bind(voter.id)
    .run();

  if (!voterUpdate.meta || voterUpdate.meta.changes !== 1) {
    // Kembalikan token yang barusan diklaim jika ternyata request paralel mendahului
    await DB.prepare(`UPDATE tokens SET status = 'void' WHERE code = ? AND status = 'issued'`)
      .bind(tokenCode)
      .run();
    return json({
      ok: true,
      already_issued: true,
      mode: 'digital',
      voter: { id: voter.id, name: voter.name, school: voter.school, checked_in: true, token_issued: true },
      message: 'Hak suara Anda sudah diterbitkan sebelumnya.',
    });
  }

  return json({
    ok: true,
    already_issued: false,
    mode: 'digital',
    token: tokenCode,
    voter: {
      id: voter.id,
      name: voter.name,
      school: voter.school,
      checked_in: true,
      token_issued: true,
    },
    message: 'Presensi berhasil! Simpan atau langsung gunakan token sekali pakai Anda di Bilik Suara.',
  });
}
