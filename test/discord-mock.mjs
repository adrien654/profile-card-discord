// Stand-in for Discord, Lanyard and Spotify in the tests: loaded before the server (node --import), nothing leaves the machine.
export const ID = '80351110224678912';
export const PLAYER = '80351110224678913'; // plays games that send no picture
export const ALONE = '175928847299117063'; // has not joined Lanyard
const playlist = (id) => Array.from({ length: 75 }, (_, i) => ({ item: { id: String(i + 1).padStart(22, id[0]), name: `Track ${i + 1}`, type: 'track', duration_ms: 180000, artists: [{ name: 'Test artist' }], album: { images: [{ url: `https://i.scdn.co/image/${'ab'.repeat(20)}`, width: 300 }] } } }));
const meta = (k, v) => `<meta property="${k}" content="${v}">`;
export const live = () => ({
  discord_status: 'dnd',
  discord_user: { id: ID, username: 'nova_test', global_name: 'Nova', public_flags: 64 + 4194304, primary_guild: { identity_enabled: true, identity_guild_id: '197038439483310086', tag: 'TEST', badge: '7d1734ae5a615e82bc7a4033b98fade8' } },
  activities: [
    { type: 4, name: 'Custom Status', state: 'A test <b>', emoji: { name: '🎧' } },
    { type: 0, name: 'Made-up game', details: 'Level 3', state: 'In a team', application_id: '356875221078245376', assets: { large_image: '356875221078245377' }, timestamps: { start: Date.now() - 65000 } },
    { type: 2, name: 'Spotify', details: 'Test song', state: 'One; Two', assets: { large_image: `spotify:${'ab'.repeat(20)}` }, timestamps: { start: Date.now() - 60000, end: Date.now() + 60000 } },
  ],
});

export const calls = [];
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input?.url || input); const body = String(init?.body || ''); const auth = init?.headers?.authorization || '';
  if (!/^https:\/\//.test(url)) return real(input, init);
  calls.push(url);
  let m;
  if (url === 'https://accounts.spotify.com/api/token') return Response.json({ access_token: 'token', expires_in: 3600 });
  if ((m = /^https:\/\/api\.spotify\.com\/v1\/playlists\/(\w{22})(\/items)?\?(.*)$/.exec(url))) {
    const q = new URLSearchParams(m[3]);
    if (!m[2]) return Response.json({ name: 'Playlist test', images: [{ url: `https://i.scdn.co/image/${'cd'.repeat(20)}`, width: 640 }] });
    if (m[1][0] === 'R') return new Response('', { status: 403 });
    const all = playlist(m[1]); const from = +q.get('offset');
    return Response.json({ total: all.length, items: all.slice(from, from + +q.get('limit')) });
  }
  if ((m = /^https:\/\/open\.spotify\.com\/(playlist|track)\/(\w{22})$/.exec(url))) {
    return new Response(`<head>${m[1] === 'track' ? meta('og:title', 'Track ' + m[2].slice(-2)) + meta('music:duration', 200) + meta('music:musician_description', 'Test artist')
      : meta('og:title', 'Playlist test') + meta('og:description', 'Playlist · 35 items') + Array.from({ length: 30 }, (_, i) => meta('music:song', `https://open.spotify.com/track/${String(i + 1).padStart(22, 'T')}`)).join('')}</head>`);
  }
  if ((m = /^https:\/\/discord\.com\/api\/v10\/applications\/(\d+)\/rpc$/.exec(url))) return m[1] === '1158877933042143272' ? Response.json({ id: m[1], icon: '558f5a26ecb3b17c3dea3d15c1df537a' }) : new Response('{}', { status: 404 });
  if (url.endsWith('/users/' + PLAYER)) return Response.json({ success: true, data: { ...live(), activities: [{ type: 0, name: 'Game without a picture', application_id: '1158877933042143272', timestamps: { start: Date.now() } }, { type: 0, name: 'Unknown game', application_id: '1158877933042143273' }, { type: 0, name: 'Game added by hand' }] } });
  if ((m = /^https:\/\/api\.lanyard\.rest\/v1\/users\/(\d+)$/.exec(url))) return m[1] === ID ? Response.json({ success: true, data: live() }) : new Response('{}', { status: 404 });
  if (url === 'https://discord.com/api/v10/oauth2/token') return /code=good&/.test(body + '&') && auth.startsWith('Basic ') ? Response.json({ access_token: 'discord-access' }) : new Response('', { status: 400 });
  if (url === 'https://discord.com/api/v10/users/@me') return auth === 'Bearer discord-access' ? Response.json({ ...live().discord_user, premium_type: 2 }) : new Response('', { status: 401 });
  if (url === 'https://discord.com/api/v10/oauth2/token/revoke') return Response.json({});
  return real(input, init);
};
