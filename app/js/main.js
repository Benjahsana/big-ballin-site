/* BIG BALLIN: startup, header, events, loading. */
import { shareNight } from './share.js?v=cc433b1';
import { S, ui } from './state.js?v=cc433b1';
import { $, POS, BN, POSNAME, HOSTED, esc, fold, money, color, where, slotsFor, chg, store, recall, flash, jersey, pills, matches, fitNames } from './util.js?v=cc433b1';
import { allFinal, isLocked, slotOf, spent, filledCount, capBonusFor, potentialBonus, bonusText, bonusMaxed, targetSlot, costAfter, signState, saveLineup, sign, cut, subSlot } from './lineup.js?v=cc433b1';
import { renderSlots, renderPool, setupPoolControls } from './render-build.js?v=cc433b1';
import { defaultDir } from './filters.js?v=cc433b1';
import { renderStats } from './render-stats.js?v=cc433b1';
import { renderScore, loadTonightRanks, loadLastRanks, scoreView } from './render-score.js?v=cc433b1';
import { L, asLast, loadLast, lastIsCurrent, lastDate, anyStarted, resetLastLineup } from './night.js?v=cc433b1';
import { CLOUD, signedIn, initCloud, sendLink, verifyCode, signOut, saveProfile, loadProfile, loadLineup, createLeague, joinLeague, leaveLeague, liveFeed, myWorldRank, myBadges, friendly } from './cloud.js?v=cc433b1';
import { openModal, closeModal, renderModal } from './render-account.js?v=cc433b1';
import { renderLeagues, loadBoards, inviteLink, playerPop, showKeptBoard } from './render-leagues.js?v=cc433b1';
import { manageAct } from './render-manage.js?v=cc433b1';
import { renderLocker, loadLocker, openLocker, wearAura, checkSwag } from './render-locker.js?v=cc433b1';
import { openEditor, editorAct, editorNumber } from './render-avatar-editor.js?v=cc433b1';
import { loadSwag } from './swag.js?v=cc433b1';
import { PRESETS, withFreeAura } from './avatar-parts.js?v=cc433b1';
import { renderWorld, loadWorld, rankText, showKeptWorld } from './render-world.js?v=cc433b1';
import { avatar } from './avatars.js?v=cc433b1';
import { checkAchievements, loadStreaks } from './render-awards.js?v=cc433b1';
import { startChat, chatCatchUp, send as chatSend, remove as chatRemove, toggleReact, togglePicker, updateCount, anyUnread, worldUnread, worldMode, renderChatTab, mute as chatMute } from './render-chat.js?v=cc433b1';
import { play, SOUNDS, styleFor } from './sound.js?v=cc433b1';
import { SOUND, LIVE_REFRESH_MS, HOT_LEVELS, POLICY } from './app-config.js?v=cc433b1';
import { LABELS } from './util.js?v=cc433b1';
import { A, loadAdmin, loadPublic, renderAdminBits, hideAnnouncement } from './admin.js?v=cc433b1';
import { renderAdmin, openAdmin, adminAct } from './render-admin.js?v=cc433b1';

function renderHeader() {
  const cap = S.slate.cap, s = spent(), left = cap - s;
  const filled = POS.filter((p) => S.lineup[p]).length;
  const col = left / cap > 0.25 ? 'var(--yel)' : 'var(--red)';
  $('#capLeft').textContent = money(left) + ' LEFT';
  $('#capLeft').style.color = col;
  $('#capFill').style.width = Math.max(0, Math.min(100, (left / cap) * 100)) + '%';
  $('#capFill').style.background = col;
  $('#capSpent').textContent = 'Spent ' + money(s);
  $('#capCount').textContent = filled + '/5 signed';
  const bonus = capBonusFor(s, filled), cb = S.slate.cap_bonus || {};
  const bEl = $('#capBonus');
  if (filled < 5 && cb.full_lineup_only !== false) {
    bEl.textContent = 'CAP BONUS ' + bonusText(potentialBonus());
    bEl.className = 'cap-bonus-val';
    $('#capBonusNote').textContent = filled ? 'if you fill all 5 now' : 'Leave cap unused to boost your score';
  } else {
    bEl.textContent = 'CAP BONUS ' + bonusText(bonus);
    bEl.className = 'cap-bonus-val' + (bonusMaxed(bonus) ? ' big' : bonus > 1.001 ? ' on' : '');
    $('#capBonusNote').textContent = bonus > 1.001 ? 'boosts tonight’s score' : 'no cap left over';
  }
  document.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === S.tab)));
  if (S.tab === 'admin' && !A.is) S.tab = 'locker';   // signed out, or not an admin any more
  ['locker', 'build', 'stats', 'score', 'leagues', 'chat', 'world', 'admin'].forEach((t) => { $('#view-' + t).hidden = S.tab !== t; });
  document.body.dataset.tab = S.tab;   // CSS hooks per tab (the CHAT tab hides the cap meter)
  // Account button + where the lineup is saved.
  const cloudOn = CLOUD && S.cloudOk;
  // Dec 8: cloud buttons show from the start (disabled until the server answers) so nothing jumps in after
  // load; they're hidden only when there's no server or it can't be reached.
  const cloudGone = !CLOUD || (S.cloudReady && !S.cloudOk);
  ['#leaguesTab', '#lockerTab', '#chatTab', '#worldBtn', '#acctBtn'].forEach((id) => { $(id).hidden = cloudGone; $(id).disabled = !cloudOn; });
  $('#leaguesTab').classList.toggle('has-new', cloudOn && anyUnread());   // a new chat message in one of my leagues
  if (!worldMode()) $('#chatTab').hidden = true;
  $('#chatTab').classList.toggle('has-new', cloudOn && S.tab !== 'chat' && worldUnread());   // world chat (Dec 8)
  $('#worldBtn').setAttribute('aria-pressed', String(S.tab === 'world'));
  $('#acctBtn').textContent = signedIn() || (S.user && S.profileUnknown) ? 'ACCOUNT' : 'SIGN IN';
  renderRankChip(cloudOn);
  $('#acctBtn').classList.toggle('on', signedIn());
  $('#syncNote').textContent = !cloudOn ? '' : !signedIn() ? 'Saved on this device only · sign in to save it to your account'
    : { saving: 'Saving…', saved: 'Saved to your account ✓', error: 'Couldn’t save to your account', local: '' }[S.sync] || '';
  $('#syncNote').className = 'sync' + (S.sync === 'error' && signedIn() ? ' red' : '');
  $('#soundBtn').textContent = S.sound ? '🔊' : '🔇';
  $('#soundBtn').setAttribute('aria-label', S.sound ? 'Sound on' : 'Sound off');
  renderSoundPanel();
  renderHowTo();
  renderAdminBits();
}

/* Header chip on every tab: [avatar] NAME · #47 WORLD ▲3 (signed out: MY TEAM ▸). Tapping it opens MY TEAM
   (there's no MY TEAM tab in the tab row). Biggest on BUILD LINEUP. The World Rankings button sits next to it. */
function renderRankChip(cloudOn) {
  const chip = $('#rankChip');
  chip.classList.toggle('big', S.tab === 'build');
  chip.setAttribute('aria-pressed', String(S.tab === 'score'));
  const tag = `<span class="rc-team">${esc(LABELS.score)} ▸</span>`;
  if (!cloudOn || !signedIn()) {
    chip.innerHTML = tag;
    chip.setAttribute('aria-label', `Open ${LABELS.score}`);
    return;
  }
  const t = rankText();
  chip.innerHTML = `${avatar(S.profile.avatar, S.tab === 'build' ? 48 : 36, false, S.user.id)}<span class="rc-name">${esc(S.profile.display_name.toUpperCase())}</span><span class="rc-dot">·</span><span class="rc-rank">${t.rank.replace(' ' + LABELS.worldShort, `<span class="rc-w"> ${LABELS.worldShort}</span>`)}</span>${t.move}`;
  chip.setAttribute('aria-label', `${S.profile.display_name}, ${t.rank.replace('#', 'number ')}. Open ${LABELS.score}`);
}

/* HOW TO PLAY (fold-out above the footer). Numbers come from tonight's slate, so it matches the rules in force. */
function renderHowTo() {
  const box = $('#howto');
  if (!box || !S.slate) return;
  const cb = S.slate.cap_bonus || { rate: 1, max: 1.1 };
  const fullAt = S.slate.cap - (cb.max - 1) * 100 / cb.rate;
  const bench = S.slate.bench_budget != null
    ? `<li><b>6TH MAN (bench insurance).</b> One extra pick, any position, costing ${money(S.slate.bench_budget)} or less from a separate bench budget. He isn't part of the ${money(S.slate.cap)} cap and never changes your cap bonus. ${(S.slate.bench_rule || {}).pick === 'lowest'
      ? `If your 6th man scores more than your lowest-scoring starter, his points replace that starter's, however many minutes the starter played. It's checked as each of your games ends, so it can move to a lower scorer later in the night. Otherwise his points don't count.`
      : (S.slate.bench_rule || {}).max_minutes > 0
      ? `If one of your five plays under ${S.slate.bench_rule.max_minutes} minutes (rested, inactive, hurt early, a late scratch) and your 6th man scores more than him, the 6th man's points replace his. If more than one qualifies, he replaces the one it helps most (the lowest scorer). It's settled when that starter's game ends. Otherwise his points don't count.`
      : `He scores only if one of your five doesn't play at all (rested, inactive, a late scratch): then his points replace that starter's. If two sit, he covers the first in PG, SG, SF, PF, C order. If nobody sits, his points don't count.`}</li>` : '';
  box.innerHTML = `<summary>HOW TO PLAY</summary><ul>
    <li><b>Pick five:</b> a PG, SG, SF, PF and C from tonight's games, under the ${money(S.slate.cap)} cap.</li>
    ${S.slate.price_per_fp ? `<li><b>Prices:</b> every player costs $${S.slate.price_per_fp}M per projected point. Find the players who'll beat their projection.</li>` : ''}
    <li><b>Score:</b> your players' fantasy points × the cap bonus.</li>
    <li><b>Cap bonus:</b> every $1M you don't spend adds ${cb.rate === 1 ? '1%' : (cb.rate).toFixed(2) + '%'}, up to ×${cb.max.toFixed(2)} (spending ${money(fullAt)} or less). You need all five slots filled to earn it.</li>
    ${bench}
    <li><b>Locks:</b> each pick locks when his game tips off. Other players' picks show once their games start.</li></ul>`;
}

/* SOUND panel: on/off and volume (remembered per device). With #soundtest at the end of
   the address it also lists every sound, to hear them before pushing a change. */
let soundOpen = location.hash === '#soundtest';
function renderSoundPanel() {
  const box = $('#soundPanel');
  $('#soundBtn').setAttribute('aria-expanded', String(soundOpen));
  box.hidden = !soundOpen;
  if (!soundOpen) return;
  const vol = Math.round(S.volume * 100);
  const test = location.hash === '#soundtest'
    ? `<div class="snd-test"><span class="cap-label">SOUND TEST: CLASSIC vs FUN (cooldown skipped here; ★ = what players hear now)</span>
        <div class="snd-grid">${Object.entries(SOUNDS).map(([k, v]) => `<div class="snd-pair"><span>${esc(v[0])}</span>
          <button class="btn btn-plain" data-act="soundtest" data-k="${k}" data-style="classic">${styleFor(k) === 'classic' ? '<i class="star">★</i> ' : ''}CLASSIC</button>
          <button class="btn btn-primary" data-act="soundtest" data-k="${k}" data-style="fun">${styleFor(k) === 'fun' ? '<i class="star">★</i> ' : ''}FUN</button></div>`).join('')}</div></div>` : '';
  if (box.dataset.vol === String(vol) && box.dataset.on === String(S.sound) && box.dataset.test === String(!!test)) return;  // keep the slider steady while dragging
  box.dataset.vol = vol; box.dataset.on = S.sound; box.dataset.test = !!test;
  box.innerHTML = `<div class="snd-row">
      <button class="tog" data-act="sound" aria-pressed="${S.sound}">${S.sound ? 'SOUND ON' : 'SOUND OFF'}</button>
      <label class="snd-vol"><span class="cap-label">VOLUME</span>
        <input type="range" id="volRange" min="0" max="100" step="5" value="${vol}" aria-label="Volume" ${S.sound ? '' : 'disabled'}></label>
      <span class="muted">${vol}%</span>
    </div>${test}`;
}

function renderAll() {
  renderHeader();
  if (S.tab === 'build') { renderSlots(); renderPool(); }
  if (S.tab === 'stats') renderStats();
  if (S.tab === 'score') renderScore();
  if (S.tab === 'leagues') { renderLeagues(); hidePop(); }
  if (S.tab === 'world') renderWorld();
  if (S.tab === 'chat') renderChatTab();
  if (S.tab === 'locker') renderLocker();
  if (S.tab === 'admin') renderAdmin();
}
ui.renderAll = renderAll;

/* Scroll the Stat Center table so the selected player's row is in view, and flash it. */
function showStatsRow() {
  const row = document.querySelector('#statsBody tr.sel');
  const box = document.querySelector('.table-box');
  if (!row || !box) return;
  const head = box.querySelector('thead');
  // Put his row just under the sticky header (the table can extend below the screen edge).
  if (box.scrollHeight > box.clientHeight) box.scrollTop = Math.max(0, row.offsetTop - (head ? head.offsetHeight : 48) - 4);
  row.classList.remove('flash-row'); void row.offsetWidth; row.classList.add('flash-row');
}

let fitTimer = null;
window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => fitNames(document), 150); });
// Names are measured to fit on one line; measure again once the arcade fonts have loaded.
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitNames(document));

/* ---------- Events ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || !S.slate) return;
  const id = b.dataset.id ? Number(b.dataset.id) : null;
  switch (b.dataset.act) {
    case 'tab': S.tab = b.dataset.tab; play('tap'); renderAll(); window.scrollTo({ top: 0 });
      if (S.tab === 'chat' && window.innerWidth <= 700) $('#view-chat').scrollIntoView({ block: 'start' });   // phones: the chat fills the screen
      if (S.tab === 'leagues') loadBoards().then(renderAll);
      if (S.tab === 'world') loadWorld().then(renderAll);
      if (S.tab === 'locker') { S.lockerUser = null; loadLocker().then(renderAll); }
      if (S.tab === 'leagues' || S.tab === 'world') loadSwag().then(renderAll);
      if (S.tab === 'score') { loadStreaks().then(renderAll); pollLive().then(loadTonightRanks).then(renderAll); loadLast().then(loadLastRanks).then(renderAll); }
      break;
    case 'acct':
      if (S.user && !S.profile && S.profileUnknown) { flash('RECONNECTING…', '#A9A7C2', '#3D8BFF'); loadProfile().then(() => { if (S.profile) afterAuth(); else flash('OFFLINE!', '#FF4A3D', '#3D8BFF'); }); break; }
      signedIn() ? openModal('account') : S.user ? openModal('name') : openModal('signin'); break;
    case 'modal': openModal(b.dataset.k, b.dataset.k === 'signin' && S.modal ? { email: S.modal.email } : null); break;
    case 'closemodal': closeModal(); break;
    case 'signout': signOut().then(() => { closeModal(); afterAuth(); flash('SIGNED OUT', '#A9A7C2', '#3D8BFF'); }); break;
    case 'league': S.lbLeague = b.dataset.v || null; store('bb-league', S.lbLeague); showKeptBoard(); S.inviteOpen = false;
      renderLeagues(); window.scrollTo({ top: 0 }); loadBoards().then(renderAll); break;
    case 'scoreview': S.scoreView = b.dataset.v; play('tap'); renderScore();
      if (S.scoreView === 'last') loadLast().then(loadLastRanks).then(renderAll);
      break;
    case 'lbperiod': S.lbAuto = false; S.lbPeriod = b.dataset.v; showKeptBoard(); renderLeagues(); loadBoards().then(renderAll); break;
    case 'wperiod': S.wPeriod = b.dataset.v; showKeptWorld(); renderWorld(); loadWorld().then(renderAll); break;
    case 'lbrefresh': if (S.lbBusy) break; S.lbBusy = true; renderLeagues();
      pollLive().then(loadBoards).catch(() => {}).then(() => { S.lbBusy = false; renderAll(); flash(S.live && !allFinal() ? 'LIVE!' : 'UPDATED!', '#FFD23F', '#3D8BFF'); }); break;
    case 'worldrefresh': pollLive().then(loadWorld).then(() => { renderAll(); flash(S.live && !allFinal() ? 'LIVE!' : 'UPDATED!', '#FFD23F', '#3D8BFF'); }); break;
    case 'ltopen': S.lbOpen[b.dataset.v] = !S.lbOpen[b.dataset.v]; renderAll(); break;
    case 'mtopen': S.mtOpen[b.dataset.v] = !S.mtOpen[b.dataset.v]; play('tap'); renderAll(); break;
    case 'pcell': showPop(b, true); break;
    case 'chatdel': chatRemove(Number(b.dataset.v), b.dataset.lg); break;
    case 'chatmute': chatMute(b.dataset.u); break;
    case 'openadmin': if (S.modal) closeModal(); openAdmin(); break;
    case 'adminmode': adminAct(b); if (S.modal) renderModal(); if (!A.mode && S.tab === 'admin') { S.tab = 'locker'; renderAll(); } break;
    case 'adminsec': case 'admanage': case 'adban': case 'adunban': case 'adreset': case 'adannend': adminAct(b); break;
    case 'annhide': hideAnnouncement(b.dataset.v); renderHeader(); break;
    case 'a2hs':
      if (b.dataset.go && S.installPrompt) { S.installPrompt.prompt(); S.installPrompt.userChoice.finally(() => { S.installPrompt = null; renderAll(); }); }
      store('bb-a2hs', 1); renderAll(); break;
    case 'sharenight': shareNight((S.share || {})[b.dataset.v]); break;
    case 'welcome': store('bb-welcome', 1); play('tap'); renderAll();
      if (b.dataset.go) $('#faTitle').scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
    case 'react': toggleReact(b.dataset.lg, b.dataset.t, b.dataset.e).then(renderAll); break;
    case 'rxpick': togglePicker(b.dataset.t); renderAll(); break;
    case 'locker': openLocker(b.dataset.u || null); break;
    case 'wearaura': wearAura(b.dataset.v); break;
    case 'aeopen': if (S.modal) closeModal(); openEditor(); break;
    case 'aepart': case 'aepreset': case 'aerandom': case 'aesave': case 'aecancel': editorAct(b); break;
    case 'invitetoggle': S.inviteOpen = !S.inviteOpen; renderLeagues(); break;
    case 'mgopen': case 'mgrename': case 'mgcode': case 'mgkick': case 'mgco': case 'mghand': case 'mgdelete': manageAct(b.dataset.act, b); break;
    case 'copyinvite': case 'shareinvite': {
      const lg = S.leagues.find((l) => l.id === S.lbLeague);
      if (!lg) break;
      const text = `Join my BIG BALLIN league "${lg.name}": ${inviteLink(lg.code)} (code ${lg.code})`;
      const act = b.dataset.act === 'shareinvite' && navigator.share
        ? navigator.share({ text }).catch(() => {})
        : navigator.clipboard.writeText(text).then(() => flash('COPIED!', '#FFD23F', '#3D8BFF'));
      act.catch(() => flash('COPY FAILED', '#FF4A3D', '#3D8BFF'));
      break;
    }
    case 'leave': {
      const lg = S.leagues.find((l) => l.id === S.lbLeague);
      if (!lg || !confirm(`Leave ${lg.name}? You can rejoin later with the code ${lg.code}.` + (lg.owner === (S.user || {}).id
        ? ' You own it: a co-commissioner takes over (else the longest-standing member). If you’re the last one in, the league is deleted.' : ''))) break;
      leaveLeague(lg.id).then(() => { S.lbLeague = null; store('bb-league', null); return loadBoards(); }).then(renderAll)
        .catch((e) => { const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); });
      break;
    }
    case 'soundpanel': soundOpen = !soundOpen; renderHeader(); break;
    case 'sound': S.sound = !S.sound; store('bb-sound', S.sound); renderHeader(); if (S.sound) play('tap'); break;
    case 'soundtest': play(b.dataset.k, { force: true, style: b.dataset.style }); break;
    case 'choose': S.poolPos = b.dataset.pos; S.poolLimit = 36; renderAll(); $('#faTitle').scrollIntoView({ block: 'start', behavior: 'smooth' }); break;
    case 'poolpos': S.poolPos = b.dataset.v; S.poolLimit = 36; renderAll(); break;
    case 'statspos': S.statsPos = b.dataset.v; renderStats(); break;
    case 'statsscope': S.statsScope = b.dataset.v; play('tap'); renderStats(); break;
    case 'more': S.poolLimit += 36; renderPool(); break;
    case 'dir': S.poolDir = -S.poolDir; renderPool(); break;
    case 'lsort': {   // LIST view column header: same column flips the order, a new one starts at its natural order
      const k = b.dataset.k;
      if (S.poolSort === k) S.poolDir = -S.poolDir; else { S.poolSort = k; S.poolDir = defaultDir(k); }
      S.poolLimit = 36; play('tap'); renderPool(); break;
    }
    case 'filters': S.filtersOpen = !S.filtersOpen; renderPool(); break;
    case 'toggle': S[b.dataset.k] = !S[b.dataset.k]; S.poolLimit = 36; if (b.dataset.k === 'hideOut') store('bb-hideout', S.hideOut); renderPool(); break;
    case 'win': S.win = b.dataset.v; store('bb-win', S.win); S.tab === 'stats' ? renderStats() : renderPool(); break;
    case 'view': S.view = b.dataset.v; store('bb-view', S.view); renderPool(); break;
    case 'sign': sign(S.byId[id]); break;
    case 'cut': cut(b.dataset.pos); break;
    case 'stats': {
      // Open the Stat Center on this player: his card, and his row highlighted in the table.
      const p = S.byId[id];
      S.selId = id; S.tab = 'stats';
      if (S.statsPos !== 'ALL' && !slotsFor(p).includes(S.statsPos)) S.statsPos = 'ALL';
      if (S.statsQuery && !matches(p, S.statsQuery)) { S.statsQuery = ''; $('#statsSearch').value = ''; }
      renderAll(); window.scrollTo({ top: 0 });
      showStatsRow();
      break;
    }
    case 'select': S.selId = id; renderStats(); if (window.innerWidth <= 900) $('#card').scrollIntoView({ behavior: 'smooth' }); break;
    case 'sort': {
      const k = b.dataset.k;
      S.sortDir = S.sortKey === k ? -S.sortDir : (k === 'tov' ? 1 : -1);
      S.sortKey = k; renderStats(); break;
    }
    case 'refresh': if (scoreView() === 'last' && !lastIsCurrent()) {
      loadLast(true).then(loadLastRanks).then(() => { renderScore(); flash(L.results ? 'FINAL!' : 'NOT YET!', L.results ? '#FFD23F' : '#A9A7C2', '#3D8BFF'); });
      break;
    }
    loadResults().then(pollLive).then(loadTonightRanks).then(() => {
      renderScore();
      if (S.results) flash('FINAL!', '#FFD23F', '#3D8BFF');
      else if (S.live) flash('LIVE!', '#FF4A3D', '#FFD23F');
      else flash('NOT YET!', '#A9A7C2', '#3D8BFF');
    }); break;
  }
});
$('#poolSearch').addEventListener('input', (e) => { S.poolQuery = e.target.value; S.poolLimit = 36; renderPool(); });
$('#poolSort').addEventListener('change', (e) => { S.poolSort = e.target.value; S.poolDir = defaultDir(S.poolSort); S.poolLimit = 36; renderPool(); });
$('#poolGame').addEventListener('change', (e) => { S.poolGame = e.target.value; S.poolLimit = 36; renderPool(); });
$('#poolPrice').addEventListener('change', (e) => { S.poolPrice = e.target.value; S.poolLimit = 36; renderPool(); });
document.addEventListener('input', (e) => {
  if (e.target.id !== 'volRange') return;
  S.volume = Number(e.target.value) / 100; store('bb-vol', S.volume);
  const pct = e.target.closest('.snd-row').querySelector('.muted'); if (pct) pct.textContent = Math.round(S.volume * 100) + '%';
  $('#soundPanel').dataset.vol = Math.round(S.volume * 100);
});
document.addEventListener('change', (e) => { if (e.target.id === 'volRange') play('sign', { force: true }); });   // hear the new level
document.addEventListener('input', (e) => { if (e.target.id === 'chatInput') updateCount(); if (e.target.id === 'aeNo') editorNumber(e.target); });
document.addEventListener('submit', (e) => { if (e.target.id === 'chatForm') { e.preventDefault(); chatSend(e.target.dataset.league).then(renderAll); } });
$('#statsSearch').addEventListener('input', (e) => { S.statsQuery = e.target.value; renderStats(); });

/* ---------- Account pop-up forms ---------- */
$('#modal').addEventListener('close', () => { S.modal = null; });
$('#modal').addEventListener('change', (e) => { if (e.target.name === 'preset' && S.modal) S.modal.preset = e.target.value; });
$('#modal').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target, kind = form.dataset.form, fd = new FormData(form), m = S.modal || {};
  S.modal = { ...m, busy: true, msg: '' }; renderModal();
  try {
    if (kind === 'signin') {
      const email = String(fd.get('email')).trim();
      store('bb-terms', POLICY.version);   // ticked the age + terms box (the form requires it)
      await sendLink(email);
      openModal('code', { email });
      return;
    }
    if (kind === 'code') { await verifyCode(m.email, String(fd.get('code')).trim()); closeModal(); return; }   // sign-in finishes in afterAuth()
    if (kind === 'name') {
      S.modal.name = String(fd.get('name'));   // kept if the save fails
      const pre = !S.profile && PRESETS[fd.get('preset')];
      await saveProfile(String(fd.get('name')), pre ? withFreeAura(pre.look) : null);
      closeModal(); flash('WELCOME, ' + S.profile.display_name.toUpperCase() + '!', '#FFD23F', '#FF4A3D');
      await afterAuth(); return;
    }
    if (kind === 'create' || kind === 'join') {
      const lg = kind === 'create' ? await createLeague(String(fd.get('name'))) : await joinLeague(String(fd.get('code')).trim().toUpperCase());
      closeModal();
      S.lbLeague = lg.id; store('bb-league', lg.id); S.tab = 'leagues'; S.lbRows = null; S.inviteOpen = kind === 'create';
      await loadBoards(); renderAll();
      play('league');
      flash(kind === 'create' ? 'LEAGUE CREATED!' : 'YOU’RE IN!', '#FFD23F', '#3D8BFF');
      return;
    }
  } catch (err) {
    const f = friendly(err);
    S.modal = { ...m, busy: false, msg: f.text, err: true };
    renderModal();
  }
});

/* After sign-in, sign-out or on load: pick up the account's lineup and any pending invite. */
let firstAuth = true;
async function afterAuth() {
  resetLastLineup();   // last night's saved lineup depends on who is signed in
  loadAdmin().then(renderAll);   // super admin? banned? (Dec 12)
  startChat().then(renderAll);   // league chat: unread dots + instant updates (stops when signed out)
  if (!S.user) { S.sync = 'local'; S.leagues = []; S.rank = null; S.tRanks = null; S.inviteOpen = false; S.lockerUser = null; loadSwag().then(renderAll); if (S.tab === 'leagues') await loadBoards(); renderAll(); return; }
  if (!S.profile) { renderAll(); if (!S.profileUnknown) openModal('name'); return; }   // unknown = couldn't reach the server: retried on return
  // These don't depend on each other, so they all go out at once (each request takes ~0.4 s).
  const code = recall('bb-join');
  const rankP = myWorldRank().catch(() => null);
  const badgeP = Promise.all([checkBadges(), checkAchievements(), loadStreaks(), loadSwag(true), checkSwag()]);
  // The LOCKER ROOM is the home page when you're signed in (only on opening the app, not on every sign-in change).
  if (firstAuth && S.tab === 'build' && !code) { S.tab = 'locker'; S.lockerUser = null; }
  firstAuth = false;
  const lockerP = S.tab === 'locker' ? loadLocker() : null;
  const boardP = code ? null : S.tab === 'leagues' ? loadBoards() : S.tab === 'world' ? loadWorld() : null;
  try {
    const lu = await loadLineup(S.slate.date);
    if (lu && POS.some((pos) => lu[pos])) {
      // The account's lineup wins over this device's (it's the one the database checked).
      [...POS, BN].forEach((pos) => { S.lineup[pos] = lu[pos] && S.byId[lu[pos]] ? lu[pos] : null; });
      store('bb-lineup-' + S.slate.date, S.lineup);
      S.sync = 'saved';
    } else if (filledCount()) saveLineup();
    else S.sync = 'saved';
  } catch (e) { S.sync = 'error'; }
  if (code) {
    store('bb-join', null);
    try {
      const lg = await joinLeague(code);
      S.lbLeague = lg.id; store('bb-league', lg.id); S.tab = 'leagues';
      flash('YOU’RE IN!', '#FFD23F', '#3D8BFF');
    } catch (e) { const f = friendly(e); flash(f.title, '#FF4A3D', '#3D8BFF'); }
  }
  S.rank = await rankP;
  await badgeP;
  if (lockerP) await lockerP;
  if (boardP) await boardP;
  else if (S.tab === 'leagues') await loadBoards();
  else if (S.tab === 'world') await loadWorld();
  renderAll();
}

/* Player popover on the league Tonight table: hover (mouse) or tap. One floating box,
   placed next to the cell, so the table's sideways scroll on phones can't clip it. */
let popFor = null;
function showPop(cell, tapped) {
  const box = $('#pcPop');
  if (tapped && popFor === cell && !box.hidden) { hidePop(); return; }
  box.innerHTML = cell.dataset.n === 'last' ? asLast(() => playerPop(Number(cell.dataset.pid))) : playerPop(Number(cell.dataset.pid));
  box.hidden = false;
  popFor = cell;
  const r = cell.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 6;
  x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
  if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
  box.style.left = x + 'px'; box.style.top = y + 'px';
}
function hidePop() { const box = $('#pcPop'); if (box) box.hidden = true; popFor = null; }
document.addEventListener('mouseover', (e) => {
  if (!window.matchMedia('(hover: hover)').matches) return;
  const cell = e.target.closest('td[data-act="pcell"]');
  if (cell) { if (cell !== popFor) showPop(cell, false); } else if (popFor && !e.target.closest('#pcPop')) hidePop();
});
document.addEventListener('click', (e) => { if (popFor && !e.target.closest('td[data-act="pcell"]') && !e.target.closest('#pcPop')) hidePop(); }, true);
window.addEventListener('scroll', hidePop, { passive: true });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hidePop();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('td[data-act="pcell"]')) { e.preventDefault(); showPop(e.target, true); }
});

/* Fanfare (once) for a badge I haven't seen yet on this device. The first time an account is
   seen here, its existing badges are just marked as seen. */
const BADGE_SHOUT = { night: 'NIGHT WINNER!', week: 'WEEK WINNER!', month: 'MONTH WINNER!', season: 'SEASON CHAMP!',
  w_night1: 'WORLD #1 LAST NIGHT!', w_week10: 'WORLD TOP 10 WEEK!', w_month10: 'WORLD TOP 10 MONTH!',
  record: 'NEW LEAGUE RECORD!', w_record: 'NEW WORLD RECORD!' };
async function checkBadges() {
  if (!signedIn()) return;
  try {
    const mine = await myBadges();
    const key = 'bb-badges-seen-' + S.user.id;
    const seen = recall(key);
    store(key, mine.map((b) => b.id));
    if (!Array.isArray(seen)) return;
    const fresh = mine.filter((b) => !seen.includes(b.id));
    if (!fresh.length) return;
    const best = fresh.find((b) => b.kind === 'w_record') || fresh.find((b) => b.kind === 'record') || fresh.find((b) => b.kind === 'night' || b.kind === 'w_night1') || fresh[0];
    play(best.kind === 'night' || best.kind === 'w_night1' ? 'nightwin' : 'fanfare');
    flash(BADGE_SHOUT[best.kind] || 'BADGE!', '#FFD23F', '#FF4A3D');
  } catch (e) { /* try again next visit */ }
}

/* ---------- Live points (Supabase live_feed, refreshed by the server about every minute) ---------- */
let liveSeeded = false;
let teamFp = null;       // my lineup's live FP at the last check (for the "we scored" sound)
let subShown = null;     // the starter slot my 6th man was last shown covering (SUBBED IN! once)
async function pollLive() {
  if (!CLOUD || !S.cloudOk || S.results || !anyStarted() || (allFinal() && liveSeeded)) return;
  try {
    const f = await liveFeed(S.slate.date);
    if (!f) return;
    S.live = f;
    // HEATING UP (projection) → ON FIRE (+10) → THIS IS INSANE (+20): each level once per player a night.
    let shout = null;
    const sub = subSlot(S.lineup);              // 6th man covering a starter who isn't playing
    const counted = sub ? [...POS.filter((pos) => pos !== sub), BN] : POS;
    counted.forEach((pos) => {
      const p = S.lineup[pos] ? S.byId[S.lineup[pos]] : null;
      const lv = p && f.p[String(p.id)];
      if (!lv) return;
      const level = HOT_LEVELS.filter((h) => lv.fp >= p.proj + h.over).length;
      if (level <= (S.hotSeen[p.id] || 0)) return;
      S.hotSeen[p.id] = level;
      if (liveSeeded && (!shout || level > shout.level)) shout = { p, level };
    });
    // My team's live FP: if it went up since the last check, play the point sound (HEATING UP wins if both).
    const fp = counted.reduce((sum, pos) => { const lv = S.lineup[pos] && f.p[String(S.lineup[pos])]; return sum + (lv ? lv.fp : 0); }, 0);
    const scored = liveSeeded && teamFp != null && fp > teamFp + 0.01;
    teamFp = fp;
    const subNews = liveSeeded && sub && sub !== subShown;
    subShown = sub;
    liveSeeded = true;
    if (subNews) {
      const out = S.byId[S.lineup[sub]], inn = S.byId[S.lineup[BN]];
      play('league');
      flash(`SUBBED IN! ${inn.name.split(' ').slice(-1)[0].toUpperCase()} FOR ${out.name.split(' ').slice(-1)[0].toUpperCase()}`, '#FFD23F', '#3D8BFF');
    } else if (shout) {
      const h = HOT_LEVELS[shout.level - 1];
      play(h.sound); flash(h.text(shout.p.name.split(' ').slice(-1)[0].toUpperCase()), '#FF4A3D', '#FFD23F');
    }
    else if (scored) play('point');
  } catch (e) { /* try again next minute */ }
}

/* Every minute while the page is visible (a background tab doesn't download anything). */
async function tick() {
  if (document.hidden) return;
  await pollLive();
  // Boards opened on LAST NIGHT switch to TONIGHT once today's slate is loaded (unless picked by hand).
  if (S.lbAuto && !lastIsCurrent()) { S.lbAuto = false; S.lbPeriod = 'night'; S.lbRows = null; if (S.tab === 'leagues') await loadBoards(); }
  const liveNow = S.live && !allFinal();
  if (liveNow && S.tab === 'leagues' && S.lbLeague && S.lbPeriod === 'night') await loadBoards();
  if (liveNow && S.tab === 'world' && S.wPeriod === 'night') await loadWorld();
  if (liveNow && S.tab === 'score') await loadTonightRanks();
  renderAll();
}
let lastTick = 0;
window.addEventListener('hashchange', () => { if (location.hash === '#soundtest') { soundOpen = true; renderHeader(); } });
document.addEventListener('visibilitychange', () => {
  // Coming back to the tab: catch up right away instead of waiting for the next minute.
  // Signed in but the name didn't load (no connection when the app opened): try again now.
  if (!document.hidden && S.user && !S.profile && S.profileUnknown) loadProfile().then(() => { if (S.profile) afterAuth(); });
  if (!document.hidden && S.slate && Date.now() - lastTick > 30000) {
    lastTick = Date.now(); tick();
    chatCatchUp().then(renderAll);   // phones drop the chat's live connection in the background
  }
  // New player looks (saved in sprite-admin.html in another tab) and announcements show on return.
  if (!document.hidden && S.slate) loadPublic().then((changed) => { if (changed) renderAll(); });
});

/* ---------- Loading ---------- */
async function loadResults() {
  try {
    const r = await fetch(`../data/results/results-${S.slate.date}.json`, { cache: 'no-store' });
    const j = r.ok ? await r.json() : null;
    S.results = j ? j.players : null; S.awards = j ? j.awards || null : null;   // awards: steal & bust (render-awards.js)
  } catch (e) { S.results = null; }
}
/* data/status.json is written by the server after every run (deploy/nightly.sh). */
async function loadStatus() {
  let st = null;
  try {
    const r = await fetch('../data/status.json', { cache: 'no-store' });
    st = r.ok ? await r.json() : null;
  } catch (e) { st = null; }
  if (!st) return;
  const fmt = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toUpperCase();
  const lastSlate = st.last_ok && st.last_ok.slate;
  if (lastSlate) $('#slateLine').textContent += ` · UPDATED ${fmt(lastSlate)}`;
  const run = st.last_run;
  if (run && !run.ok) {
    showBanner(`The last update (${esc(run.job)} at ${esc(fmt(run.at))}) didn’t finish, so some data may be out of date. It retries automatically at the next scheduled run.`);
  } else if (lastSlate && Date.now() - Date.parse(lastSlate) > 30 * 3600 * 1000) {
    showBanner('The slate hasn’t updated in over a day. The server may be offline.');
  }
}
function showBanner(html) { const b = $('#banner'); b.innerHTML = html; b.hidden = false; }

async function load() {
  try {
    const r = await fetch('../data/slate-latest.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('missing');
    S.slate = await r.json();
  } catch (e) {
    $('#slateLine').textContent = 'No slate loaded';
    showBanner(HOSTED
      ? 'Tonight’s slate isn’t posted yet. It updates every morning, so check back soon.'
      : location.protocol === 'file:'
      ? 'Open BIG BALLIN through the local server, not by double-clicking the file. In Terminal: <code>cd ~/Projects/big-ballin</code> then <code>python3 -m http.server 8000</code>, and go to <code>http://localhost:8000/app/</code>'
      : 'Tonight’s slate hasn’t been built yet. In Terminal, run <code>python pipeline/build_slate.py</code> from the big-ballin folder, then reload this page.');
    document.querySelectorAll('section').forEach((s) => { s.hidden = true; });
    return;
  }
  S.slate.players.forEach((p) => { S.byId[p.id] = p; });
  (S.slate.games || []).forEach((g) => { S.games[g.game_id] = g; });

  const saved = recall('bb-lineup-' + S.slate.date);
  if (saved) [...POS, BN].forEach((pos) => { S.lineup[pos] = saved[pos] && S.byId[saved[pos]] ? saved[pos] : null; });
  const snd = recall('bb-sound'); if (snd !== null) S.sound = !!snd;
  const vol = recall('bb-vol'); if (typeof vol === 'number' && vol >= 0 && vol <= 1) S.volume = vol; else S.volume = SOUND.volume;
  const view = recall('bb-view'); if (view === 'cards' || view === 'list') S.view = view;
  const win = recall('bb-win'); if (['l2', 'l5', 'l10', 'season'].includes(win)) S.win = win;
  const ho = recall('bb-hideout'); if (ho !== null) S.hideOut = !!ho;
  const lgSaved = recall('bb-league'); if (typeof lgSaved === 'string' && lgSaved) S.lbLeague = lgSaved;
  $('#buildTab').textContent = LABELS.build;
  $('#statsTab').textContent = LABELS.stats;
  $('#chatTab').textContent = LABELS.chat;
  $('#worldBtnLabel').textContent = LABELS.world;
  // Before the morning slate posts the boards open on LAST NIGHT; once today's slate is in, on TONIGHT
  // (every team's projected total shows as soon as its lineup is saved).
  if (lastIsCurrent()) { S.lbPeriod = 'last'; S.lbAuto = true; }
  setupPoolControls();
  const nextEmpty = POS.find((pos) => !S.lineup[pos]); S.poolPos = nextEmpty || 'ALL';

  // CAP CRUSHER! = a top-10% value signing. With projection pricing every player starts at the same
  // value (1 / price_per_fp), so it means a projection that rose 5%+ since the morning prices.
  const vals = S.slate.players.filter((p) => p.proj >= 20).map((p) => p.value).sort((a, b) => a - b);
  S.crushLine = S.slate.price_per_fp ? 1.05 / S.slate.price_per_fp
    : vals.length ? vals[Math.floor(vals.length * 0.9)] : 99;
  S.selId = [...S.slate.players].sort((a, b) => b.proj - a.proj)[0]?.id ?? null;

  const d = new Date(S.slate.date + 'T12:00:00');
  $('#slateLine').textContent = `${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()} · ${S.slate.games.length} GAMES · $${S.slate.cap}M CAP`;
  const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (S.slate.date < iso) showBanner(HOSTED
    ? `This is the slate from ${esc(S.slate.date)}. Today’s slate posts in the morning on game days.`
    : `This slate is from ${esc(S.slate.date)}. For today’s games, run <code>python pipeline/build_slate.py</code> and reload.`);

  // Invite link (?join=CODE): remember it until the visitor has signed in.
  const params = new URLSearchParams(location.search);
  if (params.get('join')) {
    store('bb-join', params.get('join').toUpperCase().slice(0, 12));
    history.replaceState(null, '', location.pathname + location.hash);
  }

  loadPublic().then(() => renderAll());   // admin-edited player looks + the announcement banner (no sign-in needed)
  await loadStatus();
  await loadResults();
  renderAll();
  await initCloud(afterAuth);
  if (CLOUD && S.cloudOk) {
    if (recall('bb-join') && !S.user) openModal('signin', { msg: 'Sign in to join your friend’s league.' });
    await afterAuth();
    // Last night (slate file + live feed) loads in the background after sign-in is known, so
    // LEAGUES, World Rankings and MY TEAM's LAST NIGHT don't have to wait for it when opened.
    loadLast().catch(() => {});
    // The LEAGUES tab (league list + the league last viewed) too, so opening it is instant.
    if (S.tab !== 'leagues') loadBoards().then(() => { if (S.tab === 'leagues') renderAll(); });
    await pollLive();
    renderAll();
  }
  setInterval(() => { lastTick = Date.now(); tick(); }, LIVE_REFRESH_MS); // keeps locks and live points current
}
load();

/* Home-screen install (Dec 8): Chrome/Android offers it through this event; render-build.js shows an ADD button. */
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installPrompt = e; if (S.slate) renderAll(); });
window.addEventListener('appinstalled', () => { S.installPrompt = null; store('bb-a2hs', 1); });
