export async function onRequestPost(context) {
  const { DB } = context.env;
  const { json, errorJson, normalizeToken, getSettingsMap } = context.data.utils;

  let body;
  try {
    body = await context.request.json();
  } catch (_) {
    return errorJson('Format JSON tidak valid.', 400);
  }

  const code = normalizeToken(body.token);
  const candidateId = Number(body.candidate_id);

  if (!code || !candidateId) {
    return errorJson('Token dan pilihan kandidat wajib diisi.', 400);
  }

  const settings = await getSettingsMap(DB);
  if (settings.voting_open !== '1') {
    return errorJson('Bilik suara sudah ditutup oleh panitia. Suara tidak dapat dikirim.', 403);
  }

  // Eksekusi atomik dalam satu transaksi D1:
  // 1. Masukkan suara hanya jika token berstatus 'issued', kandidat valid, dan voting terbuka.
  // 2. Ubah status token menjadi 'used' hanya jika saat ini masih 'issued'.
  // Kotak suara (tabel votes) TIDAK pernah menyimpan token_id maupun voter_id!
  const insertVote = DB.prepare(
    `INSERT INTO votes (candidate_id, cast_at)
     SELECT ?, datetime('now')
     WHERE EXISTS (SELECT 1 FROM tokens WHERE code = ? AND status = 'issued')
       AND EXISTS (SELECT 1 FROM candidates WHERE id = ?)
       AND (SELECT value FROM settings WHERE key = 'voting_open') = '1'`
  ).bind(candidateId, code, candidateId);

  // PENTING: used_at sengaja TIDAK diisi. Waktu pemakaian token dan waktu suara (votes.cast_at)
  // akan sama persis per detik, sehingga bisa dipakai untuk mencocokkan kode token dengan pilihan.
  const consumeToken = DB.prepare(
    `UPDATE tokens
     SET status = 'used'
     WHERE code = ? AND status = 'issued'`
  ).bind(code);

  const results = await DB.batch([insertVote, consumeToken]);
  const voteChanges = results[0] && results[0].meta ? results[0].meta.changes : 0;
  const tokenChanges = results[1] && results[1].meta ? results[1].meta.changes : 0;

  if (voteChanges !== 1 || tokenChanges !== 1) {
    // Cek alasan spesifik untuk umpan balik yang jelas
    const existingToken = await DB.prepare('SELECT status FROM tokens WHERE code = ?').bind(code).first();
    if (!existingToken) {
      return errorJson('Kode token tidak ditemukan.', 404);
    }
    if (existingToken.status === 'used') {
      return errorJson('Token ini sudah pernah digunakan untuk memilih.', 409);
    }
    if (existingToken.status !== 'issued') {
      return errorJson('Token tidak aktif atau sudah dibatalkan.', 403);
    }
    return errorJson('Kandidat tidak valid atau sesi pemilihan telah ditutup.', 400);
  }

  return json({
    ok: true,
    receipt_time: new Date().toISOString(),
    message: 'Terima kasih! Suara sah Anda telah masuk ke kotak suara secara rahasia.',
  });
}
