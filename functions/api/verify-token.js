export async function onRequestPost(context) {
  const { DB } = context.env;
  const { json, errorJson, normalizeToken, getSettingsMap } = context.data.utils;

  let body;
  try {
    body = await context.request.json();
  } catch (_) {
    return errorJson('Format JSON tidak valid.', 400);
  }

  const settings = await getSettingsMap(DB);
  if (settings.voting_open !== '1') {
    return errorJson('Bilik suara saat ini sedang ditutup oleh panitia.', 403, {
      voting_open: false,
    });
  }

  const code = normalizeToken(body.token);
  if (!code || code.length < 5) {
    return errorJson('Masukkan kode token hak suara yang valid.', 400);
  }

  const token = await DB.prepare('SELECT id, status FROM tokens WHERE code = ?')
    .bind(code)
    .first();

  if (!token) {
    return errorJson('Kode token tidak terdaftar. Periksa kembali huruf dan angka Anda.', 404);
  }

  if (token.status === 'used') {
    return errorJson('Token ini sudah digunakan untuk memilih dan tidak dapat dipakai ulang.', 409);
  }

  if (token.status === 'void') {
    return errorJson('Token ini telah dibatalkan oleh panitia.', 403);
  }

  if (token.status !== 'issued') {
    return errorJson('Token belum diaktifkan/didistribusikan oleh panitia.', 403);
  }

  return json({
    ok: true,
    valid: true,
    message: 'Token valid. Silakan pilih kandidat pilihan Anda.',
  });
}
