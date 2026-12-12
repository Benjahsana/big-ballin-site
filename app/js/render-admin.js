/* BIG BALLIN: the ADMIN screen (Dec 12), for super admins with ADMIN MODE on. Opened from ACCOUNT ▸ ADMIN
   or the ADMIN MODE badge (data-tab="admin", no tab button). Sections: player looks · players (ban/unban) ·
   leagues (open any league's MANAGE panel) · announcements · log. The database checks every action. */
import { S, ui } from './state.js?v=cc433b1';
import { $, esc, flash } from './util.js?v=cc433b1';
import { A, adminOn, setAdminMode, loadPublic } from './admin.js?v=cc433b1';
import { adminPlayers, banPlayer, unbanPlayer, postAnnouncement, endAnnouncement, recentAnnouncements, adminLog, resetSprite, friendly } from './cloud.js?v=cc433b1';
import { OVERRIDES, playerPic } from './player-sprite.js?v=cc433b1';
import { anyPlayer } from './render-stats.js?v=cc433b1';
import { avatar } from './avatars.js?v=cc433b1';
import { loadBoards } from './render-leagues.js?v=cc433b1';
import { openManage } from './render-manage.js?v=cc433b1';
import { play } from './sound.js?v=cc433b1';

const SECTIONS = [['players', 'PLAYERS'], ['leagues', 'LEAGUES'], ['looks', 'PLAYER LOOKS'], ['ann', 'ANNOUNCE'], ['log', 'LOG']];
const AD = { sec: 'players', q: '', lq: '', players: null, anns: null, log: null, busy: false, annText: '', annH: '' };
const when = (t) => (t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const day = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '–');
const oops = (e) => { const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); };

let qTimer = null;
async function loadPlayers() { try { AD.players = await adminPlayers(AD.q); } catch (e) { AD.players = null; oops(e); } }
async function loadSection() {
  if (AD.sec === 'players') await loadPlayers();
  if (AD.sec === 'leagues' && !S.allLeagues) await loadBoards();
  if (AD.sec === 'ann') { try { AD.anns = await recentAnnouncements(); } catch (e) { oops(e); } }
  if (AD.sec === 'log') { try { AD.log = await adminLog(); } catch (e) { oops(e); } }
  if (AD.sec === 'looks') await loadPublic();
}
export function openAdmin() { S.tab = 'admin'; ui.renderAll(); window.scrollTo({ top: 0 }); loadSection().then(ui.renderAll); }

export function renderAdmin() {
  const box = $('#adminView');
  if (!A.is) { box.innerHTML = '<p class="muted">Admins only.</p>'; return; }
  const sw = `<button class="tog admin-sw" data-act="adminmode" aria-pressed="${A.mode}">ADMIN MODE ${A.mode ? 'ON' : 'OFF'}</button>`;
  if (!A.mode) {
    box.innerHTML = `<div class="toolbar"><h2>ADMIN</h2>${sw}</div><p class="muted">Turn ADMIN MODE on to see the admin tools.</p>`;
    return;
  }
  const tabs = SECTIONS.map(([k, l]) => `<button class="tog" data-act="adminsec" data-v="${k}" aria-pressed="${AD.sec === k}">${l}</button>`).join('');
  const body = { players: playersHtml, leagues: leaguesHtml, looks: looksHtml, ann: annHtml, log: logHtml }[AD.sec]();
  const focus = document.activeElement && document.activeElement.id;
  box.innerHTML = `<div class="toolbar"><h2>ADMIN</h2>${sw}</div>
    <div class="ad-tabs" role="group" aria-label="Admin sections">${tabs}</div>
    <section class="ad-sec">${body}</section>`;
  if (focus && ['adQ', 'adLq', 'adAnn', 'adAnnH'].includes(focus)) { const el = $('#' + focus); el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* number box */ } }
}

function playersHtml() {
  const rows = AD.players === null ? '<li class="muted">Loading…</li>' : !AD.players.length ? '<li class="muted">No player found.</li>'
    : AD.players.map((p) => {
      const tag = p.owner ? '<span class="mg-tag own">OWNER</span>' : p.admin ? '<span class="mg-tag co">ADMIN</span>' : '';
      const ban = p.banned ? `<span class="ad-ban">SUSPENDED${p.ban_until ? ' until ' + esc(when(p.ban_until)) : ''}${p.ban_reason ? ' · ' + esc(p.ban_reason) : ''}</span>` : '';
      const act = p.admin ? '' : p.banned
        ? `<button class="btn btn-plain" data-act="adunban" data-u="${p.user_id}">UNBAN</button>`
        : `<button class="btn btn-cut" data-act="adban" data-u="${p.user_id}">BAN</button>`;
      return `<li class="ad-row">${avatar(0, 32, false, p.user_id)}<div class="ad-who"><b>${esc(p.display_name)}</b>${tag}${ban}
        <span class="muted">${p.nights} night${p.nights === 1 ? '' : 's'} · last ${esc(day(p.last_night))} · joined ${esc(day(p.joined))}</span></div>
        <span class="ad-acts">${act}</span></li>`;
    }).join('');
  return `<label class="ad-label" for="adQ">Search players</label>
    <input class="search" id="adQ" type="search" placeholder="Name…" value="${esc(AD.q)}" autocomplete="off">
    <p class="muted lb-note">Empty search = the 50 most recently active. A suspended player can look around but can't save a lineup, chat, react, or join or create leagues. Admins can't be banned.</p>
    <ul class="ad-list">${rows}</ul>`;
}

function leaguesHtml() {
  const all = S.allLeagues;
  if (!all) return '<p class="muted">Loading…</p>';
  const t = AD.lq.trim().toLowerCase();
  const hits = all.filter((l) => !t || l.name.toLowerCase().includes(t)).slice(0, 60);
  const rows = hits.length ? hits.map((l) => `<li class="ad-row"><div class="ad-who"><b>${esc(l.name)}</b>
      <span class="muted">${l.members} member${l.members === 1 ? '' : 's'}${l.owner_name ? ' · run by ' + esc(l.owner_name) : ''}${l.mine ? ' · you’re in it' : ''}</span></div>
      <span class="ad-acts"><button class="btn btn-plain" data-act="admanage" data-v="${l.id}">MANAGE ▸</button></span></li>`).join('')
    : '<li class="muted">No league found.</li>';
  return `<label class="ad-label" for="adLq">Search leagues</label>
    <input class="search" id="adLq" type="search" placeholder="League name…" value="${esc(AD.lq)}" autocomplete="off">
    <p class="muted lb-note">MANAGE opens the league page with its MANAGE panel: rename, new invite code, remove teams, delete chat messages. The owner can't be removed, and only the owner can delete the league or hand it off.</p>
    <ul class="ad-list">${rows}</ul>`;
}

function looksHtml() {
  const ids = Object.keys(OVERRIDES);
  const rows = ids.length ? ids.map((id) => {
    const p = anyPlayer(+id), name = p ? p.name : 'Player ' + id;
    const pic = p ? playerPic(p) : '';
    return `<li class="ad-row">${pic ? `<img class="ad-pic" src="${pic}" alt="">` : ''}<div class="ad-who"><b>${esc(name)}</b>
      <span class="muted">${esc(Object.entries(OVERRIDES[id]).map(([k, v]) => k + ' ' + v).join(' · '))}</span></div>
      <span class="ad-acts"><a class="btn btn-plain" href="sprite-admin.html?id=${id}" target="_blank" rel="noopener">EDIT ↗</a>
      <button class="btn btn-cut" data-act="adreset" data-v="${id}">RESET</button></span></li>`;
  }).join('') : '<li class="muted">No edited looks yet: every player uses pipeline/sprite_parts.json.</li>';
  return `<p>Change any NBA player's pixel look (skin, hair, hair color, face, headband). It shows for everyone right away.</p>
    <p><a class="btn btn-primary" href="sprite-admin.html" target="_blank" rel="noopener">OPEN THE LOOK EDITOR ↗</a></p>
    <h3 class="lg-head">EDITED LOOKS (${ids.length})</h3>
    <p class="muted lb-note">RESET goes back to the look in pipeline/sprite_parts.json.</p>
    <ul class="ad-list">${rows}</ul>`;
}

function annHtml() {
  const cur = A.ann;
  const list = AD.anns === null ? '<li class="muted">Loading…</li>' : !AD.anns.length ? '<li class="muted">None yet.</li>'
    : AD.anns.map((a) => {
      const live = (!a.ends_at || new Date(a.ends_at) > new Date());
      return `<li class="ad-row"><div class="ad-who"><b>${esc(a.body)}</b><span class="muted">${esc(when(a.starts_at))} → ${live ? (a.ends_at ? esc(when(a.ends_at)) : 'until ended') : 'ended ' + esc(when(a.ends_at))}</span></div>
        <span class="ad-acts">${live ? `<button class="btn btn-cut" data-act="adannend" data-v="${a.id}">END</button>` : ''}</span></li>`;
    }).join('');
  return `<p>One banner at the top of the app for everyone, signed in or not. Each player can close it; a new announcement shows again. Posting one ends the one before.</p>
    ${cur ? `<p class="ann-now">Showing now: <b>${esc(cur.body)}</b></p>` : '<p class="muted">Nothing showing now.</p>'}
    <form class="m-form ad-form" id="adAnnForm">
      <label class="ad-label" for="adAnn">Announcement (up to 200 characters)</label>
      <textarea class="search" id="adAnn" maxlength="200" rows="3" required placeholder="Type the announcement…">${esc(AD.annText)}</textarea>
      <label class="ad-label" for="adAnnH">Hours to show (empty = until you END it)</label>
      <input class="search" id="adAnnH" type="number" min="1" max="720" inputmode="numeric" value="${esc(AD.annH)}">
      <button class="btn btn-primary" ${AD.busy ? 'disabled' : ''}>POST</button>
    </form>
    <h3 class="lg-head">RECENT</h3><ul class="ad-list">${list}</ul>`;
}

const ACTION = { ban: 'banned', unban: 'unbanned', edit_look: 'edited the look of', reset_look: 'reset the look of', rename_league: 'renamed a league',
  remove_member: 'removed a player from a league', new_league_code: 'made a new invite code', delete_world_message: 'deleted a world chat message',
  delete_league_message: 'deleted a league chat message', mute: 'muted', unmute: 'unmuted', announce: 'posted an announcement', end_announcement: 'ended an announcement' };
function logHtml() {
  if (AD.log === null) return '<p class="muted">Loading…</p>';
  if (!AD.log.length) return '<p class="muted">Nothing yet. Every admin action shows up here.</p>';
  const detail = (r) => {
    const d = r.details || {};
    return [d.name, d.from && d.to ? `“${d.from}” → “${d.to}”` : '', d.text ? `“${d.text}”` : '', d.reason ? 'reason: ' + d.reason : '',
      d.hours != null && r.action !== 'unmute' ? d.hours + 'h' : (r.action === 'ban' || r.action === 'mute') ? 'permanent' : ''].filter(Boolean).join(' · ');
  };
  return `<ul class="ad-list ad-log">${AD.log.map((r) => `<li><span class="muted">${esc(when(r.at))}</span>
    <b>${esc((r.profiles || {}).display_name || '?')}</b> ${esc(ACTION[r.action] || r.action)} <span class="soft">${esc(detail(r))}</span></li>`).join('')}</ul>`;
}

/* Clicks (from main.js). */
export function adminAct(b) {
  const act = b.dataset.act;
  if (act === 'adminmode') {
    setAdminMode(!A.mode); play('tap');
    flash(A.mode ? 'ADMIN MODE ON' : 'ADMIN MODE OFF', '#FFD23F', '#3D8BFF');
    if (A.mode && S.tab === 'admin') loadSection().then(ui.renderAll);
    ui.renderAll(); return;
  }
  if (act === 'adminsec') { AD.sec = b.dataset.v; play('tap'); ui.renderAll(); loadSection().then(ui.renderAll); return; }
  if (act === 'admanage') { openManage(b.dataset.v); return; }
  if (AD.busy) return;
  const run = async (fn, done, after) => {
    AD.busy = true;
    try { await fn(); flash(done, '#FFD23F', '#3D8BFF'); if (after) await after(); else await loadSection(); }
    catch (e) { oops(e); } finally { AD.busy = false; ui.renderAll(); }
  };
  const who = () => ((AD.players || []).find((p) => p.user_id === b.dataset.u) || {}).display_name || 'this player';
  if (act === 'adban') {
    const reason = prompt(`Ban ${who()}? Reason (they'll see it):`, '');
    if (reason == null) return;
    const h = prompt('For how many hours? Leave empty for a permanent ban.', '');
    if (h == null) return;
    const hours = h.trim() ? parseInt(h, 10) : null;
    if (h.trim() && !(hours >= 1)) { flash('HOURS?', '#FF4A3D', '#3D8BFF'); return; }
    run(() => banPlayer(b.dataset.u, reason.trim(), hours), 'BANNED!');
  }
  if (act === 'adunban') { if (confirm(`Unban ${who()}?`)) run(() => unbanPlayer(b.dataset.u), 'UNBANNED!'); }
  if (act === 'adreset') {
    const p = anyPlayer(+b.dataset.v);
    if (confirm(`Reset ${p ? p.name : 'this player'}'s look to the one in sprite_parts.json?`)) run(() => resetSprite(+b.dataset.v), 'RESET!');
  }
  if (act === 'adannend') { if (confirm('End this announcement now?')) run(() => endAnnouncement(+b.dataset.v), 'ENDED!', () => Promise.all([loadPublic(), loadSection()])); }
}

document.addEventListener('input', (e) => {
  if (e.target.id === 'adQ') { AD.q = e.target.value; clearTimeout(qTimer); qTimer = setTimeout(() => loadPlayers().then(ui.renderAll), 300); }
  if (e.target.id === 'adLq') { AD.lq = e.target.value; ui.renderAll(); }
  if (e.target.id === 'adAnn') AD.annText = e.target.value;
  if (e.target.id === 'adAnnH') AD.annH = e.target.value;
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'adAnnForm') return;
  e.preventDefault();
  if (AD.busy || !adminOn()) return;
  const body = $('#adAnn').value.trim(), h = $('#adAnnH').value.trim();
  if (!body) return;
  if (!confirm(`Show this to everyone?\n\n${body}`)) return;
  AD.busy = true; ui.renderAll();
  postAnnouncement(body, h ? parseInt(h, 10) : null)
    .then(() => { AD.annText = ''; AD.annH = ''; flash('POSTED!', '#FFD23F', '#3D8BFF'); return Promise.all([loadPublic(), loadSection()]); })
    .catch(oops).finally(() => { AD.busy = false; ui.renderAll(); });
});
