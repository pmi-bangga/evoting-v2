export async function onRequestGet(context) {
  const { DB } = context.env;
  const { json, getSettingsMap, isAdminAuthorized } = context.data.utils;

  const settings = await getSettingsMap(DB);
  const adminPreview = isAdminAuthorized(context.request, context.env, settings);
  const published = settings.results_published === '1';

  const summary = await DB.prepare(
    `SELECT
      (SELECT COUNT(*) FROM voters) AS total_dpt,
      (SELECT COUNT(*) FROM voters WHERE checked_in = 1) AS checked_in,
      (SELECT COUNT(*) FROM voters WHERE token_issued = 1) AS tokens_distributed,
      (SELECT COUNT(*) FROM tokens WHERE status = 'issued') AS unused_tokens,
      (SELECT COUNT(*) FROM votes) AS total_votes`
  ).first();

  let candidates = [];
  if (published || adminPreview) {
    const res = await DB.prepare(
      `SELECT
         c.id,
         c.ballot_number,
         c.name,
         c.party_name,
         c.school,
         c.tagline,
         c.photo_url,
         c.accent_color,
         COUNT(v.id) AS vote_count
       FROM candidates c
       LEFT JOIN votes v ON v.candidate_id = c.id
       GROUP BY c.id
       ORDER BY vote_count DESC, c.ballot_number ASC`
    ).all();

    const totalVotes = Number(summary?.total_votes || 0);
    candidates = (res.results || []).map((row) => ({
      ...row,
      vote_count: Number(row.vote_count || 0),
      percentage: totalVotes > 0 ? Number(((Number(row.vote_count || 0) / totalVotes) * 100).toFixed(1)) : 0,
    }));
  }

  // Roadmap v2.0 (1.A): Edge Cache singkat 3 detik untuk menekan lonjakan request D1
  const cacheHeaders = adminPreview
    ? { 'Cache-Control': 'no-store' }
    : { 'Cache-Control': 'public, max-age=3, s-maxage=3' };

  return json(
    {
      ok: true,
      event_title: settings.event_title,
      organization: settings.organization,
      voting_open: settings.voting_open === '1',
      results_published: published,
      admin_preview: adminPreview && !published,
      generated_at: new Date().toISOString(),
      summary: summary || {
        total_dpt: 0,
        checked_in: 0,
        tokens_distributed: 0,
        unused_tokens: 0,
        total_votes: 0,
      },
      candidates,
    },
    200,
    cacheHeaders
  );
}
