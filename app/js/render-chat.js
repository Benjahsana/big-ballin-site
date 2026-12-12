/* BIG BALLIN: chat. Dec 8: WORLD CHAT, one room for every signed-in player in its own CHAT tab (room id 'world'),
   used instead of league chat while CHAT.mode is 'world' (app-config.js). Chat admins can delete any message and mute.
   League chat (Nov 18): A message board on each league's page (members only), emoji
   reactions on messages (board-row reactions were tried on Nov 18 and removed), game posts from the server (winners,
   ON FIRE), unread dots, and instant updates through Supabase Realtime.
   The chat box is kept as one live element: the league page re-renders every minute during games,
   and renderLeagues() moves this box into the new page instead of rebuilding it, so typing,
   focus and scroll survive. Only the message list inside it is redrawn (renderChatList). */
import { S, ui } from './state.js?v=cc433b1';
import { esc, store, recall, flash } from './util.js?v=cc433b1';
import { avatar } from './avatars.js?v=cc433b1';
import { CHAT } from './app-config.js?v=cc433b1';
import { play } from './sound.js?v=cc433b1';
import { signedIn, chatLoad, chatPost, chatDelete, react, reactionsLoad, chatLatest, chatSubscribe, chatUnsubscribe, profileOf, friendly, chatAdmin, muteWorld } from './cloud.js?v=cc433b1';
import { A, adminOn } from './admin.js?v=cc433b1';

const C = {
  msgs: {},       // league id → messages (oldest first), once loaded
  loading: {},    // league id → true while loading
  rx: {},         // league id → { target → { emoji → Set(user ids) } }
  latest: {},     // league id → { id, user } newest message (unread dots)
  names: {},      // user id → { display_name, avatar }
  pick: null,     // target whose emoji picker is open
  sending: false,
  admin: false,   // world chat moderator (chat_admins)
};
export const worldMode = () => CHAT.mode === 'world';
const me = () => (S.user ? S.user.id : null);
const seenKey = (lg) => 'bb-chat-seen-' + lg;

/* ---------- Unread ---------- */
export function unread(lg) {
  const l = C.latest[lg];
  return !!(l && l.user !== me() && l.id > (recall(seenKey(lg)) || 0));
}
export const anyUnread = () => !worldMode() && S.leagues.some((l) => unread(l.id));
export const worldUnread = () => worldMode() && unread('world');
function markSeen(lg) {
  const l = C.latest[lg];
  const showing = lg === 'world' ? S.tab === 'chat' : S.tab === 'leagues' && S.lbLeague === lg;
  if (!l || document.hidden || !showing) return;
  if ((recall(seenKey(lg)) || 0) < l.id) store(seenKey(lg), l.id);
}

/* ---------- Loading ---------- */
function addRx(lg, target, user, emoji, on) {
  const t = ((C.rx[lg] = C.rx[lg] || {})[target] = (C.rx[lg][target] || {}));
  const set = (t[emoji] = t[emoji] || new Set());
  if (on) set.add(user); else set.delete(user);
}
function addMsg(m) {
  const list = C.msgs[m.league_id];
  if (m.profiles) C.names[m.user_id] = m.profiles;
  const l = C.latest[m.league_id];
  if (!l || m.id > l.id) C.latest[m.league_id] = { id: m.id, user: m.user_id };
  if (!list || list.some((x) => x.id === m.id)) return false;
  list.push(m);
  if (list.length > CHAT.load * 2) list.splice(0, list.length - CHAT.load * 2);
  return true;
}

/* Messages and their reactions. */
export async function loadChat(lg) {
  if (!signedIn() || C.loading[lg]) return;
  C.loading[lg] = true;
  try {
    const msgs = await chatLoad(lg, CHAT.load);
    C.msgs[lg] = [];
    msgs.forEach(addMsg);
    const rows = await reactionsLoad(lg, msgs.map((m) => 'm' + m.id), []);
    C.rx[lg] = {};
    rows.forEach((r) => addRx(lg, r.target, r.user_id, r.emoji, true));
  } catch (e) { if (!C.msgs[lg]) C.msgs[lg] = null; }
  finally { C.loading[lg] = false; }
  renderChatList();
}
export const chatLoaded = (lg) => C.msgs[lg] !== undefined;

/* After sign-in: unread dots for every league, then instant updates. */
export async function startChat() {
  if (!signedIn()) { chatUnsubscribe(); C.msgs = {}; C.rx = {}; C.latest = {}; C.admin = false; return; }
  chatSubscribe(onLive);
  chatAdmin().then((a) => { C.admin = a; renderChatList(); }).catch(() => {});
  try { (await chatLatest()).forEach((r) => { C.latest[r.league_id] = { id: r.last_id, user: r.last_user }; }); } catch (e) { /* dots wait */ }
}
/* Back from the background (phones drop the live connection): catch up. */
export async function chatCatchUp() {
  if (!signedIn()) return;
  chatSubscribe(onLive);
  try { (await chatLatest()).forEach((r) => { C.latest[r.league_id] = { id: r.last_id, user: r.last_user }; }); } catch (e) { /* later */ }
  if (S.lbLeague && C.msgs[S.lbLeague] !== undefined) await loadChat(S.lbLeague);
  if (C.msgs.world !== undefined) await loadChat('world');
}

/* A Realtime change ('m' messages / 'r' reactions; only rows from my leagues arrive). */
async function onLive(table, ev, row, old) {
  if (table === 'm' && ev === 'INSERT') {
    if (row.league_id === 'world' && row.kind === 'game') return;   // world chat: people only (Dec 9)
    if (row.user_id && !C.names[row.user_id]) C.names[row.user_id] = await profileOf(row.user_id) || { display_name: '?', avatar: 0 };
    addMsg(row);
    const watching = row.league_id === 'world' ? S.tab === 'chat' : true;
    if (row.user_id !== me() && row.kind === 'chat' && !document.hidden && watching) play('msg');
  } else if (table === 'm' && ev === 'DELETE') {
    Object.values(C.msgs).forEach((list) => { if (list) { const i = list.findIndex((m) => m.id === old.id); if (i >= 0) list.splice(i, 1); } });
  } else if (table === 'r') {
    const r = ev === 'DELETE' ? old : row;
    if (r && r.league_id && r.target) addRx(r.league_id, r.target, r.user_id, r.emoji, ev !== 'DELETE');
  }
  renderChatList();
  ui.renderAll();   // unread dots, board reactions (the chat box itself is kept, see renderLeagues)
}

/* ---------- Actions (called from main.js click handling) ---------- */
export async function send(lg) {
  const box = document.getElementById('chatInput');
  const text = box ? box.value.trim() : '';
  if (!text || C.sending) return;
  C.sending = true;
  try {
    const m = await chatPost(lg, text);
    m.profiles = S.profile;
    addMsg(m);
    box.value = '';
    updateCount();
    play('tap');
    renderChatList(true);
  } catch (e) { const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); }
  finally { C.sending = false; }
}
export async function remove(id, lg) {
  if (!confirm('Delete this message?')) return;
  try { await chatDelete(id, lg); onLive('m', 'DELETE', null, { id }); } catch (e) { const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); }
}
export async function toggleReact(lg, target, emoji) {
  const was = !!(C.rx[lg] && C.rx[lg][target] && C.rx[lg][target][emoji] && C.rx[lg][target][emoji].has(me()));
  addRx(lg, target, me(), emoji, !was);   // show it at once; the database answer confirms it
  C.pick = null;
  play('tap');
  try { const on = await react(lg, target, emoji); addRx(lg, target, me(), emoji, on); }
  catch (e) { addRx(lg, target, me(), emoji, was); const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); }
  renderChatList();
}
/* World chat admins: mute a player (they can still read). */
export async function mute(user) {
  const name = (C.names[user] || {}).display_name || 'this player';
  const h = prompt(`Mute ${name} in world chat for how many hours?\n24 = a day · 0 = unmute · type FOREVER to mute until you unmute`, '24');
  if (h === null) return;
  const hours = /^forever$/i.test(h.trim()) ? null : parseInt(h, 10);
  if (hours !== null && !(hours >= 0)) return;
  try { await muteWorld(user, hours); flash(hours === 0 ? 'UNMUTED' : 'MUTED', '#FFD23F', '#3D8BFF'); }
  catch (e) { const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); }
}
export function togglePicker(target) { C.pick = C.pick === target ? null : target; renderChatList(); }
export const pickerOpen = () => C.pick;
export function updateCount() {
  const box = document.getElementById('chatInput'), n = document.getElementById('chatCount');
  if (box && n) { const left = CHAT.maxLen - box.value.length; n.textContent = left < 60 ? left : ''; }
}

/* ---------- Drawing ---------- */
/* Emoji counts for one target, and a + that opens the picker. Members only. */
export function reactBar(lg, target, small) {
  const t = (C.rx[lg] || {})[target] || {};
  const pills = CHAT.emoji.filter((e) => t[e] && t[e].size).map((e) => {
    const who = [...t[e]].map((u) => (u === me() ? 'You' : (C.names[u] || {}).display_name || '?')).join(', ');
    return `<button class="rx${t[e].has(me()) ? ' mine' : ''}" data-act="react" data-lg="${esc(lg)}" data-t="${esc(target)}" data-e="${e}" title="${esc(who)}" aria-label="${e} ${t[e].size}: ${esc(who)}">${e}<b>${t[e].size}</b></button>`;
  }).join('');
  const picker = C.pick === target ? `<span class="rx-pick" role="group" aria-label="React">${CHAT.emoji.map((e) =>
    `<button class="rx-e" data-act="react" data-lg="${esc(lg)}" data-t="${esc(target)}" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}</span>` : '';
  return `<span class="rx-bar${small ? ' sm' : ''}">${pills}<button class="rx-add" data-act="rxpick" data-t="${esc(target)}" aria-label="Add a reaction" aria-expanded="${C.pick === target}">${pills ? '+' : '+ 😀'}</button>${picker}</span>`;
}

function when(ts) {
  const d = new Date(ts), now = new Date();
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return t;
  const days = (now - d) / 864e5;
  return (days < 6 ? d.toLocaleDateString([], { weekday: 'short' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' })) + ' ' + t;
}

function msgHtml(m, lg, owner) {
  const del = `<button class="cm-del" data-act="chatdel" data-v="${m.id}" data-lg="${esc(lg)}" aria-label="Delete message">×</button>`;
  if (m.kind === 'game') {
    return `<li class="cm game"><span class="cm-body">${esc(m.body)}</span><span class="cm-time">${esc(when(m.created_at))}</span>${lg === 'world' && owner ? del : ''}${reactBar(lg, 'm' + m.id, true)}</li>`;
  }
  const who = C.names[m.user_id] || m.profiles || { display_name: '?', avatar: 0 };
  const mine = m.user_id === me();
  return `<li class="cm${mine ? ' mine' : ''}"><button class="ava-btn" data-act="locker" data-u="${m.user_id}" aria-label="${esc(who.display_name)}'s locker room">${avatar(who.avatar, 28, false, m.user_id)}</button>
    <div class="cm-main"><div class="cm-head"><b class="cm-name">${esc(who.display_name)}</b><span class="cm-time">${esc(when(m.created_at))}</span>
      ${lg === 'world' && owner && !mine ? `<button class="cm-mute" data-act="chatmute" data-u="${m.user_id}" aria-label="Mute ${esc(who.display_name)}">MUTE</button>` : ''}
      ${mine || owner ? del : ''}</div>
      <div class="cm-body">${esc(m.body)}</div>${reactBar(lg, 'm' + m.id, true)}</div></li>`;
}

/* The chat box's frame (made once per league visit; renderLeagues keeps it between renders). */
export function chatShell(lg) {
  const world = lg.id === 'world';
  return `<section class="chat${world ? ' chat-world' : ''}" id="chatBox" data-league="${esc(lg.id)}" aria-label="${world ? 'World chat' : 'League chat'}">
    ${world ? `<div class="chat-top"><h2>WORLD CHAT</h2><span class="muted">Everyone playing BIG BALLIN · be cool, no betting talk · <a href="terms.html" target="_blank" rel="noopener">rules</a></span></div>`
      : '<h3 class="lg-head">LEAGUE CHAT</h3>'}
    <ol class="chat-list" id="chatList" aria-live="polite"><li class="muted">Loading…</li></ol>
    <form class="chat-form" id="chatForm" data-league="${esc(lg.id)}" autocomplete="off">
      <input class="search" id="chatInput" maxlength="${CHAT.maxLen}" placeholder="Talk some trash…" aria-label="Message">
      <span class="chat-count muted" id="chatCount"></span>
      <button class="btn btn-primary" type="submit">SEND</button>
    </form></section>`;
}

/* Redraw the messages (keeps the scroll: stays at the bottom if it was there, or jumps there on send). */
export function renderChatList(toBottom) {
  const el = document.getElementById('chatList'), box = document.getElementById('chatBox');
  if (!el || !box) return;
  const lg = box.dataset.league;
  const list = C.msgs[lg];
  const atBottom = toBottom || el.scrollHeight - el.scrollTop - el.clientHeight < 40 || !el.dataset.drawn;
  // Super admins see the moderator buttons only with ADMIN MODE on (Dec 12); plain chat admins always.
  const owner = lg === 'world' ? C.admin && (!A.is || A.mode) : (S.leagues.find((l) => l.id === lg) || {}).owner === me() || adminOn();
  if (list === undefined) el.innerHTML = '<li class="muted">Loading…</li>';
  else if (list === null) el.innerHTML = '<li class="muted">Couldn’t load the chat. It will try again.</li>';
  else if (!list.length) el.innerHTML = `<li class="muted cm-empty">No messages yet. ${lg === 'world' ? 'Be the first: who are you riding tonight?' : 'Say hi, or talk some trash before tip-off.'}</li>`;
  else el.innerHTML = list.map((m) => msgHtml(m, lg, owner)).join('');
  el.dataset.drawn = '1';
  if (atBottom) el.scrollTop = el.scrollHeight;
  markSeen(lg);
}

/* ---------- The CHAT tab (world chat) ---------- */
/* Like the league page, the chat box is kept between renders so typing, focus and scroll survive. */
export function renderChatTab() {
  const box = document.getElementById('chatView');
  if (!box) return;
  if (!signedIn()) {
    box.innerHTML = `<div class="chat chat-world"><div class="chat-top"><h2>WORLD CHAT</h2></div>
      <p class="cm-empty">Talk hoops and trash with everyone playing BIG BALLIN.</p>
      <div class="m-actions" style="justify-content:center"><button class="btn btn-primary" data-act="acct">SIGN IN TO CHAT</button></div></div>`;
    return;
  }
  if (document.getElementById('chatBox')?.dataset.league === 'world' && box.contains(document.getElementById('chatBox'))) { renderChatList(); }
  else { box.innerHTML = chatShell({ id: 'world' }); renderChatList(true); }
  if (!chatLoaded('world')) loadChat('world');
}
