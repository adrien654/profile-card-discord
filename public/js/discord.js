// Real Discord badges, server tag, status and activity. The pictures are Discord's own, loaded from its servers.
import { DISCORD_STEPS, discordAge, discordLevels } from './schema.js';
import { svg, BADGE_ICONS, LINK_ICONS } from './icons.js';
import { tr, lang } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CDN = 'https://cdn.discordapp.com/';
const icon = (h) => (h.length > 40 ? `${CDN}assets/content/${h}.svg` : `${CDN}badge-icons/${h}.png`);
// Public flags of an account: [bit, icon, name]. The names are Discord's.
const FLAGS = [
  [0, '5e74e9b61934fc1f67c65515d1f7e60d', 'Discord Staff'], [1, '3f9748e53446a137a052f3454e2de41e', 'Partnered Server Owner'], [18, 'fee1624003e2fee35cb398e125dc479b', 'Moderator Programs Alumni'],
  [2, 'bf01d1073931f921909045f3a39fd264', 'HypeSquad Events'], [6, '8a88d63823d8a71cd5e390baa45efa02', 'HypeSquad Bravery'], [7, '011940fd013da3f7fb926e4a1cd2e618', 'HypeSquad Brilliance'], [8, '3aa41de486fa12454c3761e8e223442e', 'HypeSquad Balance'],
  [3, '2717692c7dca7289b35297368a940dd0', 'Discord Bug Hunter'], [14, '848f79194d4be5ff5f81505cbd0ce1e6', 'Discord Bug Hunter'], [22, '6bdc42827a38498929a4920da12695d9', 'Active Developer'],
  [17, '6df5892e0f35b051f8b61eace34f4967', 'Early Verified Bot Developer'], [9, '7060786766c9c840eb3019e725d2b358', 'Early Supporter'],
];
// Badges with levels, one icon per step of DISCORD_STEPS.
const LEVELS = {
  nitro: ['4f33c4a9c64ce221936bd256c356f91f', '4514fab914bdbfb4ad2fa23df76121a6', '2895086c18d5531d499862e41d1155a6', '0334688279c8359120922938dcb1d6f8', '0d61871f72bb9a33a7ae568c1fb4f20a', '11e2d339068b55d3a506cff34d3780f3', 'cd5e2cfd9d7f27a8cdcd3e8a8d5dc9f4', '5b154df19c53dce2af92c9b61e6be5e2'],
  boost: ['51040c70d4f20a921ad6674ff86fc95c', '0e4080d1d333bc7ad29ef6528b6f2fb7', '72bed924410c304dbe3d00a6e593ff59', 'df199d2050d3ed4ebf84d64ae83989f8', '996b3e870e8a22ce519b3a50e6bdd52f', '991c9f39ee33d7537d9f408c3e53141e', 'cb3ae83c15e970e8f3d410bc62cb8b99', '7142225d31238f6387d9f09efaa02759', 'ec92202290b48d0879b7413d2dde3bab'],
  gift: ['ac305d1b9481f312ce4419e7f8296558', '8b7792c4f65953d3ff564f23429cb79e', '3119f5504b2cd09576a323908c7c3517', '64f2413c9b9803661322aaad25826b62', '77d65b1f210014a11eb1582ee06ab684', '7fe346cfc5da1340087d8759a9e7a395'],
  time: ['b75fcc4dd1c65dfd4169a203e21023453fd6fe853c9b5c1fd839781fda98e80d', 'f0f32cb2a0003475e443b76a7a2baf454356953ecb84195c7a08c3ce2fd95b70', 'e0c82f41bcad94a2a52713800fbef7687d0d2c6a6066b09d5e5876156d086e1a', '16f2aeb7465c99efce4d67d9333e3ddcf7435d6e60d2f5f93dc0c07bc7c5a69b', 'ba26e83fa68189b41837184e38706f41c288dd29ffba266035d1a5ad9adbae22', '851b194288f1913ece6c8d99976519e48210580d6f42d994f21e37801611ad54', '8b10f5c0c30abbd521be5afc2e0dd4ec6da18bfbc689f06d93a51d06577cd84a', 'd705628490898f2cc22d669cf8b415bc03fed1ddaf98a2a8cbd97442a509293c', '2bddcbc9f9959dab805eb7196c8112ce9dc68b09766c8193ab499b1870e44ac7', '457ce4e657f0ced23197891cc3d75b7de29cafa065cdb8cbb81060ac0e63b07f'],
  variety: ['ed18d5976c01a4ea19f5a13af08f0547582405cbe48b098b0822e352b8e0a822', 'e450d5279537db06ee47a104af520b884adaa7ffc3ef2627157526bf1c58e840', '158a9d91b8ca9e96d4afeee38cd640fc51483a8196edb9af0c26e44727acafae', '9e491942070007f64011ae4fc478926b96433698c07621fc43bafdd5efe83912', 'e25fc55814262150e154ddb1a2b55fc5ed8ed5ba2ff1a22a33d4a41e651e370a', '542d5277e0001ea738d5eb57b247dcab9ce6e0c29493d5892203f6258fde55b9', '082e693cb9ce98b81af618978d449409efc6522b061bc0eac6e88a949fd888c6', '6fc242e9e8259c471a5e4599cd09af5476e622a572ff235883173913bf506103', 'be9a4d119b8e0d7fc1df7e5a12081332637cb9c978a90377cb9c930500b2fbe6', 'fcc34d343451505c642f3397cec2669a2de3a4a410fb968f794b3a1a0dcd1728'],
  stream: ['c56b451e3bf04181182c2529e9bd3659e569ea80f582858090007f0752401b38', '2e25ba794f6f371ea0f52eb2d3c8fb2b04094a56f388515e13a9bd6d7949a018', '4e847b4dca20fbf1c56d3a47cac3c9204f02113c9d5a270ebebdf12909c75848', '27d0e6939f13dcf113243fc9eac642b15e9764ad891e06c5ed78d45a17678582', 'af681483be2035f14b0f2bfe2e25a8944c97149172938888ca1008edbe037aad', 'e69a0c86a476c9782ea1d3e7b5ba308eec3d9d6a3eae6ab8af3180f67d16b468', '06b6206db966635cf626651bdb94eacce5a23ab05dc7f600f7d31aa482b2058c', '1a3b9120ecd64c342083c37980b225d29ebf4544da6ab546c9268f87904c9dfe', '85f714b90ed3ceb1e00e1f2069bf3ebd564962fa940c92540061537a045e54ab', '61331d04b7a9542b38bfa59583360c0b9b93c6496a04f99c0ab37fa1d83ec58a'],
  age: ['dda73966211a0c16533f8fcd9f1f27c27a628ef562927270e79df9b9c5e6cb12', '74e1884f930b0d69986f92aeea77d3ff3d3d00c540f386b63e6ebb382d5e927d', '217dab12dcb72d4c95f2863e9dddd5c42003345a001684ea55a736172f32eea1', '26b89419a4f562ab31a1a72eac04833aa1026af937f1d53c088ec258df3db84b', '1db184b6d10a61a37dc30efdc74d587560fac5291c8bb329977e93bb5a312602', '6b0f2ed5be272942eeabea3a0289027d164c7b1ce6a76166d1c928a57db762c5', 'c095e3e73591843a22dc979d1fcfe3d6cf6841d1f51387d208d19f8bed01deb7', '867feeff5acd481c80bae557c586718fb5390bbaaa1cbde55fae296a7884e799', 'a6f4c487be2aa012f41f1fba40e664f914ede9251f4b967d890ab5c065a29fb7', '1d8caace0299b12bcc469c35ce927e838abd9c645a22fe7c556f4394e57fa79b'],
};
const NITRO = '2ba85e8026a8614b640c2837bcdfe21b'; const ONCE = { known: ['6de6d34650760ba5551a79732e98ed60', 'Original username'], quest: ['7d9ae358c8c5e118768335dbe68b4fb8', 'Completed a Quest'], orbs: ['83d8a1eb09a8d64e59233eec5d4d5c2d', 'Orbs Apprentice'] };
export const LEVEL_NAME = { nitro: 'Nitro', boost: 'Server boosting', gift: 'Gifts sent', time: 'Game time', variety: 'Games played', stream: 'Streaming', age: 'Account age' };
const UNIT = { nitro: 'months', boost: 'months', time: 'h', stream: 'h', age: 'years' };
export const stepText = (k, n) => { const v = DISCORD_STEPS[k][n - 1]; const more = n === DISCORD_STEPS[k].length && !['boost', 'gift'].includes(k) ? '+' : ''; const s = new Intl.NumberFormat(lang()).format(v) + more; return UNIT[k] === 'h' ? `${s} h` : UNIT[k] ? tr(`${s} ${v === 1 ? UNIT[k].slice(0, -1) : UNIT[k]}`) : s; };

export function discordBadges(d) {
  const out = []; const add = (src, name) => out.push({ src: icon(src), name });
  for (const [bit, src, name] of FLAGS) if (Math.floor(d.flags / 2 ** bit) % 2 && !(bit === 3 && Math.floor(d.flags / 2 ** 14) % 2)) add(src, name);
  const level = (k, n) => { if (n > 0) add(LEVELS[k][n - 1], `${tr(LEVEL_NAME[k])}: ${stepText(k, n)}`); };
  const now = discordLevels(d);
  if (now.nitro) level('nitro', now.nitro); else if (d.nitro || d.since?.nitro) add(NITRO, 'Nitro');
  if (now.boost === 1) add(LEVELS.boost[0], tr(LEVEL_NAME.boost)); else level('boost', now.boost); for (const k of ['known', 'quest', 'orbs']) if (d[k]) add(...ONCE[k]);
  for (const k of ['gift', 'time', 'variety', 'stream']) level(k, d.levels[k]);
  level('age', d.id ? (d.showAge ? discordAge(d.id) : 0) : d.age || 0);
  return out;
}
export const badgesHtml = (d) => { const l = discordBadges(d); return l.length ? `<ul class="pf-dbadges" aria-label="${esc(tr('Discord badges'))}">${l.map((b) => `<li data-tip="${esc(b.name)}"><img src="${b.src}" alt="${esc(b.name)}" width="22" height="22" decoding="async"></li>`).join('')}</ul>` : ''; };
export const tagHtml = (t) => (t?.text ? `<span class="pf-tag">${t.badge ? `<img src="${CDN}guild-tag-badges/${esc(t.guild)}/${esc(t.badge)}.png?size=32" alt="">` : ''}<b>${esc(t.text)}</b></span>` : '');

const STATUS = { online: 'Online', idle: 'Away', dnd: 'Do not disturb', offline: 'Offline' };
const VERB = { game: 'Playing', stream: 'Live', music: 'Listening to', watch: 'Watching' };
const GLYPH = { game: BADGE_ICONS.game, stream: BADGE_ICONS.stream, music: LINK_ICONS.music, watch: BADGE_ICONS.video };
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600); const m = Math.floor(s / 60) % 60; return `${h ? h + ':' : ''}${h ? String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; };
function activityHtml(a) {
  const music = a.kind === 'music' && a.end > a.start && a.start;
  const lines = a.kind === 'music' && a.details ? [a.details, a.state] : [a.name, a.details, a.state];
  return `<li><span class="pf-act-img" data-k="${a.kind}">${a.image ? `<img src="${esc(a.image)}" alt="" decoding="async">` : svg(GLYPH[a.kind])}</span><div class="pf-act-t"><small>${esc(tr(VERB[a.kind]))}${a.kind === 'music' ? ` ${esc(a.name)}` : ''}</small><b>${esc(lines[0])}</b>${lines.slice(1).filter(Boolean).map((l) => `<span>${esc(l)}</span>`).join('')}
    ${music ? `<div class="pf-act-bar"><i data-from="${a.start}" data-to="${a.end}"></i></div>` : a.start ? `<span class="pf-act-time" data-since="${a.start}"></span>` : ''}</div></li>`;
}
// Asks the site every 30 seconds while the page is visible.
let last = null; // the dashboard preview redraws the card at every change: the last answer is shown again at once
export function mountDiscord(root, p, signal, owner) {
  const d = p.discord; if (!d || !(d.id || d.on)) return;
  const box = root.querySelector('[data-discord]'); const wrap = root.querySelector('.pf-avwrap:has(.pf-dot)'); const line = root.querySelector('.pf-nameline'); const list = root.querySelector('.pf-i-discord');
  const often = box || (d.status && wrap) || (d.tagOn && line);
  if (!often && !list) return;
  // A picture that no longer exists leaves its place empty rather than a broken image.
  root.addEventListener('error', (e) => { const act = e.target.closest?.('.pf-act-img'); if (act) act.innerHTML = svg(GLYPH[act.dataset.k]); else if (e.target.closest?.('.pf-act, .pf-tag, .pf-dbadges')) e.target.remove(); }, { capture: true, signal });
  let timer = 0; let clockTimer = 0;
  const tick = () => { const now = Date.now(); box?.querySelectorAll('[data-since]').forEach((e) => { e.textContent = clock(now - e.dataset.since); }); box?.querySelectorAll('[data-to]').forEach((e) => { e.style.width = `${Math.min(100, Math.max(0, ((now - e.dataset.from) / (e.dataset.to - e.dataset.from)) * 100))}%`; }); };
  const paint = (j) => {
    if (list && j.flags !== undefined && j.flags !== d.flags) { d.flags = j.flags; list.innerHTML = badgesHtml(d); list.hidden = !list.innerHTML; }
    if (d.status && wrap && j.status) { const dot = wrap.querySelector('.pf-dot'); dot.hidden = false; dot.className = `pf-dot st-${j.status}`; dot.setAttribute('aria-label', tr(STATUS[j.status])); dot.dataset.tip = tr(STATUS[j.status]); }
    if (d.tagOn && line && j.tag) { line.querySelector('.pf-tag')?.remove(); line.insertAdjacentHTML('beforeend', tagHtml(j.tag)); }
    if (!box) return;
    const acts = (j.activities || []).map(activityHtml).join('');
    box.innerHTML = acts ? `<ul class="pf-act">${acts}</ul>` : ''; box.closest('.pf-item').hidden = !box.innerHTML; tick();
  };
  const ask = async () => {
    clearTimeout(timer); if (document.hidden || signal.aborted) return;
    try { const r = await fetch(`/api/discord${owner ? '?all' : ''}`); if (r.ok) { const j = await r.json(); last = owner && !j.off ? { id: d.id, j } : null; if (!signal.aborted && !j.off) paint(j); } } catch { /* offline: tried again later */ }
    if (!signal.aborted && often) timer = setTimeout(ask, 30000);
  };
  if (box) box.closest('.pf-item').hidden = true;
  if (last?.id === d.id && d.id) paint(last.j);
  ask(); clockTimer = setInterval(tick, 1000);
  document.addEventListener('visibilitychange', ask, { signal });
  signal.addEventListener('abort', () => { clearTimeout(timer); clearInterval(clockTimer); });
}
