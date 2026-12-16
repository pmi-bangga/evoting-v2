export async function onRequestGet(context) {
  const { DB } = context.env;
  const { json } = context.data.utils;

  const res = await DB.prepare(
    `SELECT id, ballot_number, name, party_name, school, tagline, vision, mission, photo_url, accent_color
     FROM candidates
     ORDER BY ballot_number ASC`
  ).all();

  return json(
    {
      ok: true,
      candidates: res.results || [],
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
