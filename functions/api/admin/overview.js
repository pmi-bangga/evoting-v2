export async function onRequestGet(context) {
  const { env } = context;
  const { DB } = env;
  const { json, errorJson, getSettingsMap, isAdminAuthorized } = context.data.utils;

  const settings = await getSettingsMap(DB);
  if (!isAdminAuthorized(context.request, env, settings)) {
    return errorJson('PIN Panitia salah atau belum login.', 401);
  }

  const stats = await DB.prepare(
    `SELECT
      (SELECT COUNT(*) FROM voters) AS total_dpt,
      (SELECT COUNT(*) FROM voters WHERE checked_in = 1) AS checked_in,
      (SELECT COUNT(*) FROM voters WHERE checked_in = 0) AS not_checked_in,
      (SELECT COUNT(*) FROM voters WHERE token_issued = 1) AS tokens_distributed,
      (SELECT COUNT(*) FROM voters WHERE token_issued = 1 AND token_mode = 'digital') AS tokens_digital,
      (SELECT COUNT(*) FROM voters WHERE token_issued = 1 AND token_mode = 'physical') AS tokens_physical,
      (SELECT COUNT(*) FROM voters WHERE token_issued = 0) AS without_token,
      (SELECT COUNT(*) FROM tokens WHERE status = 'available') AS tokens_pool_available,
      (SELECT COUNT(*) FROM tokens WHERE status = 'issued') AS tokens_unused,
      (SELECT COUNT(*) FROM tokens WHERE status = 'used') AS tokens_used,
      (SELECT COUNT(*) FROM tokens WHERE status = 'void') AS tokens_void,
      (SELECT COUNT(*) FROM votes) AS total_votes`
  ).first();

  const votersRes = await DB.prepare(
    `SELECT id, name, school, phone_last4, checked_in, checked_in_at, token_issued, token_mode, token_issued_at
     FROM voters
     ORDER BY school ASC, name ASC`
  ).all();

  const candidatesRes = await DB.prepare(
    `SELECT
       c.*,
       COUNT(v.id) AS vote_count
     FROM candidates c
     LEFT JOIN votes v ON v.candidate_id = c.id
     GROUP BY c.id
     ORDER BY c.ballot_number ASC`
  ).all();

  const totalVotes = Number(stats?.total_votes || 0);
  const candidates = (candidatesRes.results || []).map((c) => ({
    ...c,
    vote_count: Number(c.vote_count || 0),
    percentage: totalVotes > 0 ? Number(((Number(c.vote_count || 0) / totalVotes) * 100).toFixed(1)) : 0,
  }));

  const logsRes = await DB.prepare(
    'SELECT id, action, detail, created_at FROM audit_logs ORDER BY id DESC LIMIT 20'
  ).all();

  return json(
    {
      ok: true,
      server_time: new Date().toISOString(),
      pin_from_env: Boolean(env && env.ADMIN_PIN),
      settings: {
        event_title: settings.event_title,
        organization: settings.organization,
        voting_open: settings.voting_open === '1',
        results_published: settings.results_published === '1',
        hybrid_digital_enabled: settings.hybrid_digital_enabled === '1',
      },
      stats,
      candidates,
      voters: votersRes.results || [],
      audit_logs: logsRes.results || [],
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
