export async function onRequestGet(context) {
  const { DB } = context.env;
  const { json, getSettingsMap } = context.data.utils;

  const settings = await getSettingsMap(DB);
  const statsRow = await DB.prepare(
    `SELECT
      (SELECT COUNT(*) FROM voters) AS total_dpt,
      (SELECT COUNT(*) FROM voters WHERE checked_in = 1) AS checked_in,
      (SELECT COUNT(*) FROM voters WHERE token_issued = 1) AS tokens_distributed,
      (SELECT COUNT(*) FROM votes) AS total_votes`
  ).first();

  return json(
    {
      ok: true,
      event_title: settings.event_title,
      organization: settings.organization,
      voting_open: settings.voting_open === '1',
      results_published: settings.results_published === '1',
      hybrid_digital_enabled: settings.hybrid_digital_enabled === '1',
      stats: statsRow || {
        total_dpt: 0,
        checked_in: 0,
        tokens_distributed: 0,
        total_votes: 0,
      },
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
