/* BIG BALLIN: LOCKER ROOM (Nov 19). Your home page when you're signed in: your avatar card, the titles
   you hold, EDIT AVATAR (the avatar editor, Nov 29), your trophy case (every win, forever), your AURAS
   (the earned part of the avatar: tap one you've earned to wear it) and achievements.
   Anyone's locker can be opened (S.lockerUser) from chat avatars, list boards and box scores: read-only. */
import { S, ui } from './state.js?v=8cd9b0e';
import { $, esc, flash } from './util.js?v=8cd9b0e';
import { avatar, avatarCard, lookFor } from './avatars.js?v=8cd9b0e';
import { play } from './sound.js?v=8cd9b0e';
import { CLOUD, signedIn, lockerOf, saveLook, friendly } from './cloud.js?v=8cd9b0e';
import { TITLES, RARITY, AURA_RARITY, SW, loadSwag, loadMyAuras, auraEarned } from './swag.js?v=8cd9b0e';
import { AURAS } from './avatar-parts.js?v=8cd9b0e';
import { E, editorHtml, markNew } from './render-avatar-editor.js?v=8cd9b0e';
import { BADGE } from './render-leagues.js?v=8cd9b0e';
import { ACH, achName } from './render-awards.js?v=8cd9b0e';

const LK = { uid: null, data: null, err: null, busy: false };
const me = () => (S.user ? S.user.id : null);
const who = () => S.lockerUser || me();

export async function loadLocker() {
  const uid = who();
  if (!CLOUD || !S.cloudOk || !uid) { LK.uid = null; LK.data = null; return; }
  if (LK.uid !== uid) { LK.uid = uid; LK.data = null; }
  try {
    const [d] = await Promise.all([lockerOf(uid), loadSwag(), uid === me() ? loadMyAuras() : null]);
    if (LK.uid === uid) { LK.data = d; LK.err = null; }
  } catch (e) { LK.err = friendly(e).text; }
}
export function openLocker(uid) {
  S.lockerUser = uid && uid !== me() ? uid : null;
  S.tab = 'locker';
  ui.renderAll();
  window.scrollTo({ top: 0 });
  loadLocker().then(ui.renderAll);
}

/* Tap an earned aura: wear it now (saves the look with that aura). */
export async function wearAura(id) {
  if (LK.busy || S.lockerUser || !S.profile || !auraEarned(id)) return;
  const before = S.profile.look;
  const look = { ...lookFor(S.profile.avatar, me()), au: id };
  play('tap');
  LK.busy = true;
  try { await saveLook(look); SW.looks[me()] = look; flash(AURAS[id].name + '!', '#FFD23F', '#B26BFF'); }
  catch (e) { S.profile.look = before; const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); }
  finally { LK.busy = false; ui.renderAll(); }
}

const fmtDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
const leagueName = (id) => (id ? ((S.allLeagues || []).find((l) => l.id === id) || {}).name || 'A league' : 'WORLD');
const TROPHY_ICON = { night: '🏆', week: '🥇', month: '🏅', season: '💍', w_night1: '🌎', w_week10: '🌍', w_month10: '🌏', record: '📈', w_record: '🌟' };

function hero(d, mine) {
  const uid = who();
  const p = mine ? S.profile : d ? d.profile : null;
  const titles = SW.now[uid] || {};
  const held = Object.entries(titles).map(([k, t]) => `<li class="lk-title t-${k}"><span aria-hidden="true">${TITLES[k].icon}</span>
      <b>${TITLES[k].name}</b><span class="muted">${esc(TITLES[k].what)}${t.detail && k !== 'clown' ? ' · ' + esc(t.detail) : k === 'clown' && t.detail ? ' · ' + esc(t.detail) + ' final' : ''}</span></li>`).join('');
  const earned = mine && SW.auras ? Object.keys(AURAS).filter(auraEarned).length : null;
  return `<div class="lk-hero">
    <div class="lk-ava">${p ? avatarCard(p.avatar, uid, p.display_name, 200) : ''}</div>
    <div class="lk-id">
      ${S.lockerUser ? '<button class="linkish" data-act="locker" data-u="">← MY LOCKER ROOM</button>' : ''}
      <h2 class="lk-name">${esc(p ? p.display_name : '')}</h2>
      <div class="lk-stats">
        <span><b class="yel">${d ? d.badges.length : '…'}</b> TROPHIES</span>
        <span><b class="blu">${d ? d.ach.length : '…'}</b> ACHIEVEMENTS</span>
        ${earned != null ? `<span><b>${earned}/${Object.keys(AURAS).length}</b> AURAS</span>` : ''}
      </div>
      ${held ? `<ul class="lk-titles">${held}</ul>` : `<p class="muted">${mine ? 'No titles right now. Win a night to wear the 👑.' : 'No titles right now.'}</p>`}
      ${mine ? `<div class="m-actions"><button class="btn btn-primary" data-act="aeopen">✏️ EDIT AVATAR</button>
        <button class="btn btn-ghost" data-act="tab" data-tab="build">BUILD LINEUP ▸</button>
        <button class="btn btn-ghost" data-act="tab" data-tab="score">MY TEAM</button></div>` : ''}
    </div></div>`;
}

/* AURAS: the earned part of the avatar. Mine: all ten, earned ones tap-to-wear, locked ones say how to
   earn them. Someone else's: just the one they wear (each player can only see their own unlocks). */
const fmtShort = (ts) => new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
function auraCloset(d, mine) {
  const uid = who();
  const base = mine ? lookFor(S.profile ? S.profile.avatar : 0, me()) : lookFor(d && d.profile ? d.profile.avatar : 0, uid);
  if (!mine) {
    const a = AURAS[base.au] || AURAS.none;
    return base.au === 'none' ? '' : `<section class="lk-sec" aria-label="Aura"><h3 class="lg-head">AURA</h3><p>Wearing <b>${esc(a.name)}</b>.</p></section>`;
  }
  const cards = Object.entries(AURAS).map(([id, a]) => {
    const got = auraEarned(id), on = base.au === id;
    const r = RARITY[AURA_RARITY[id] || 'common'];
    const row = SW.auras && SW.auras[id];
    const inner = `${avatar(0, 80, false, { ...base, au: id }, { animate: false, titles: false })}<span class="sw-name">${esc(a.name)}</span><span class="sw-r" style="color:${r.color}">${r.name}</span>
      <span class="sw-how muted">${a.free ? 'Free' : got ? 'Earned ' + esc(fmtShort(row.unlocked_at)) + (row.source ? ' · ' + esc(row.source) : '') : '🔒 ' + esc(a.how)}</span>`;
    if (!got) return `<div class="sw locked" style="--rc:${r.color}">${inner}</div>`;
    return `<button class="sw got${on ? ' on' : ''}" style="--rc:${r.color}" data-act="wearaura" data-v="${id}" aria-pressed="${on}">${inner}${on ? '<span class="sw-on">WEARING</span>' : ''}</button>`;
  }).join('');
  return `<section class="lk-sec" aria-label="Auras"><h3 class="lg-head">MY AURAS</h3>
    <p class="muted lb-note">Everything in the avatar editor is free except auras: you earn those by playing and winning. Tap one you’ve earned to wear it. Titles (👑 crown, 🥇 belt, 🌟 laurel, 🤡 wig) are added automatically while you hold them.</p>
    <div class="sw-row">${SW.auras ? cards : '<p class="muted">Loading…</p>'}</div></section>`;
}

/* Night by night (Nov 27): one card per night (or week / month / season) with that night's score, and
   everything won then on it as chips: trophies gold, achievements blue. Newest first. */
const CHIP_NAME = { w_night1: 'WORLD #1', w_week10: 'WORLD TOP 10', w_month10: 'WORLD TOP 10' };
const CHIP_ORDER = ['w_record', 'record', 'season', 'month', 'w_month10', 'week', 'w_week10', 'night', 'w_night1'];
const LEAGUE_KIND = { night: 1, week: 1, month: 1, season: 1, record: 1 };
function groupOf(kind, period) {
  if (/week/.test(kind)) return 'W' + period;
  if (/month/.test(kind)) return 'M' + period;
  if (kind === 'season') return 'S' + period;
  return 'N' + period;
}
function groupTitle(key) {
  const p = key.slice(1), k = key[0];
  if (k === 'W') return 'WEEK OF ' + shortDate(p);
  if (k === 'M') return new Date(p + '-15T12:00:00').toLocaleDateString([], { month: 'long', year: 'numeric' }).toUpperCase();
  if (k === 'S') return 'SEASON ' + p;
  return shortDate(p);
}
function shortDate(d) {
  const dt = new Date(d + 'T12:00:00');
  const o = { month: 'short', day: 'numeric' };
  if (dt.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
  return dt.toLocaleDateString([], o).toUpperCase();
}
function achDetail(a) {
  if (a.kind === 'bargain') return `${(a.detail || '').replace(/\s*\(.*$/, '').split(' ').slice(-1)[0]} ${Number(a.value).toFixed(1)}`;
  if (a.kind === 'heater' || a.kind === 'ironman') return `${a.value} in a row`;
  return '';
}
function nightCards(d) {
  const groups = new Map();
  const get = (key, when) => {
    if (!groups.has(key)) groups.set(key, { key, when, score: null, trophies: [], ach: [] });
    return groups.get(key);
  };
  d.badges.forEach((b) => {
    const g = get(groupOf(b.kind, b.period), endOf(b.kind, b.period));
    g.trophies.push(b);
    g.score = Math.max(g.score || 0, Number(b.score));
  });
  d.ach.filter((a) => ACH[a.kind]).forEach((a) => {
    const g = get('N' + a.slate_date, a.slate_date);
    g.ach.push(a);
    if ((a.kind === 'big' || a.kind === 'perfect') && g.score == null) g.score = Number(a.value);   // their value is the final score
  });
  if (!groups.size) return '<p class="muted">No trophies yet. Win a night in a league to start the collection.</p>';
  const chip = (cls, icon, name, detail) => `<li class="tchip ${cls}"><span aria-hidden="true">${icon}</span>${esc(name)}${detail ? `<small>${esc(detail)}</small>` : ''}</li>`;
  const cards = [...groups.values()].sort((x, y) => (x.when < y.when ? 1 : x.when > y.when ? -1 : 0)).map((g) => {
    const tro = g.trophies.slice().sort((x, y) => CHIP_ORDER.indexOf(x.kind) - CHIP_ORDER.indexOf(y.kind))
      .map((b) => chip('t', TROPHY_ICON[b.kind] || '🏆', CHIP_NAME[b.kind] || BADGE[b.kind] || b.kind, LEAGUE_KIND[b.kind] ? leagueName(b.league_id) : ''));
    const ach = g.ach.map((a) => chip('a', ACH[a.kind].icon, achName(a), achDetail(a)));
    return `<li class="tn${g.trophies.length ? ' won' : ''}"><div class="tn-head"><span class="tn-date">${esc(groupTitle(g.key))}</span>
      ${g.score != null ? `<span class="tn-score">${g.score.toFixed(1)}</span>` : ''}</div>
      <ul class="tn-chips">${tro.join('')}${ach.join('')}</ul></li>`;
  }).join('');
  return `<ol class="tn-list">${cards}</ol>`;
}
function endOf(kind, period) {
  if (/week/.test(kind)) { const d = new Date(period + 'T12:00:00'); d.setDate(d.getDate() + 6); return d.toISOString().slice(0, 10); }
  if (/month/.test(kind)) { const [y, m] = period.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); }
  if (kind === 'season') return (Number(period.slice(0, 4)) + 1) + '-07-31';
  return period;
}

function trophyCase(d) {
  if (!d) return '';
  const counts = {};
  d.badges.forEach((b) => { counts[b.kind] = (counts[b.kind] || 0) + 1; });
  const tiles = Object.keys(BADGE).map((k) => `<div class="tc-tile${counts[k] ? ' got' : ''}"><span class="tc-ic" aria-hidden="true">${TROPHY_ICON[k]}</span>
      <b>${counts[k] || 0}</b><span>${esc(BADGE[k])}</span></div>`).join('');
  const list = nightCards(d);
  return `<section class="lk-sec" aria-label="Trophy case"><h3 class="lg-head">TROPHY CASE</h3><div class="tc-grid">${tiles}</div>${list}</section>`;
}

function achievements(d) {
  if (!d) return '';
  const tiles = Object.entries(ACH).map(([k, m]) => {
    const got = d.ach.filter((a) => a.kind === k);
    return `<div class="ach${got.length ? ' got' : ''}"><span class="ach-ic" aria-hidden="true">${m.icon}</span>
      <b>${esc(m.name)}${got.length > 1 ? ` <i>×${got.length}</i>` : ''}</b><span class="muted">${got.length ? 'Last: ' + esc(fmtDate(got[got.length - 1].slate_date)) : esc(m.what)}</span></div>`;
  }).join('');
  return `<section class="achs lk-sec" aria-label="Achievements"><h3 class="lg-head">ACHIEVEMENTS</h3><div class="ach-grid">${tiles}</div></section>`;
}

export function renderLocker() {
  const box = $('#locker');
  if (!box) return;
  const mine = !S.lockerUser;
  if (!CLOUD || !S.cloudOk) { box.innerHTML = '<div class="empty"><span>The Locker Room needs the server. Try again in a minute.</span></div>'; return; }
  if (mine && !signedIn()) {
    box.innerHTML = `<div class="lk-hero"><div class="lk-id"><h2 class="lk-name">LOCKER ROOM</h2>
      <p>Sign in to get your own locker: build your own pixel avatar, earn glowing auras for it by playing and winning, and keep every trophy forever.</p>
      <div class="m-actions"><button class="btn btn-primary" data-act="modal" data-k="signin">SIGN IN</button></div></div></div>`;
    return;
  }
  const d = LK.uid === who() ? LK.data : null;
  if (mine && E.open) { box.innerHTML = editorHtml(); return; }
  box.innerHTML = `${hero(d, mine)}
    ${LK.err && !d ? `<div class="empty"><span>${esc(LK.err)}</span></div>` : ''}
    ${!d && !LK.err ? '<p class="muted">Loading…</p>' : ''}
    ${trophyCase(d)}${auraCloset(d, mine)}${achievements(d)}`;
}

/* First time this device sees a newly earned aura: a quiet chime + callout, and a NEW dot in the editor.
   The first check on a device just marks what's already earned as seen. */
export async function checkSwag() {
  if (!signedIn()) return;
  const got = await loadMyAuras();
  if (!got) return;
  const ids = Object.keys(got).filter((k) => !AURAS[k] || !AURAS[k].free);
  const key = 'bb-auras-seen-' + me();
  let seen = null;
  try { seen = JSON.parse(localStorage.getItem(key)); } catch (e) { /* private mode */ }
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch (e) { /* ignore */ }
  if (!Array.isArray(seen)) return;
  const fresh = ids.filter((id) => !seen.includes(id) && AURAS[id]);
  if (!fresh.length) return;
  markNew(fresh);
  play('aura');
  flash(`NEW AURA UNLOCKED: ${AURAS[fresh[fresh.length - 1]].name}!`, '#FFD23F', '#B26BFF');
}
