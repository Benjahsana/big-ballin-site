/* BIG BALLIN: account pop-up: sign in by email (link or 6-digit code), pick a name,
   create or join a league. One <dialog id="modal">, content depends on S.modal.kind. */
import { S } from './state.js?v=cc433b1';
import { $, esc, recall } from './util.js?v=cc433b1';
import { POLICY } from './app-config.js?v=cc433b1';
import { avatar } from './avatars.js?v=cc433b1';
import { PRESETS, withFreeAura } from './avatar-parts.js?v=cc433b1';
import { A } from './admin.js?v=cc433b1';

/* Opened from an iPhone/Android home-screen icon: its storage is separate from the browser's, so the
   email's sign-in link (which opens the browser) can't sign it in. The 6-digit code can. */
const homeApp = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));

export function openModal(kind, extra) { S.modal = { kind, ...(extra || {}) }; renderModal(); const d = $('#modal'); if (!d.open) d.showModal(); focusFirst(); }
export function closeModal() { S.modal = null; const d = $('#modal'); if (d.open) d.close(); }
function focusFirst() { setTimeout(() => { const el = $('#modal input'); if (el) el.focus(); }, 30); }

export function renderModal() {
  const m = S.modal;
  if (!m) return;
  const msg = m.msg ? `<p class="m-msg${m.err ? ' red' : ''}" role="alert">${esc(m.msg)}</p>` : '';
  const busy = m.busy ? 'disabled' : '';
  let body = '';
  if (m.kind === 'signin') body = `
    <h2>Sign in</h2>
    <p class="muted">Save your lineup to your account, join leagues with friends, and climb the leaderboards. ${homeApp()
      ? 'No password: we email you a 6-digit code to type in here.' : 'No password: we email you a sign-in link.'}</p>
    <form data-form="signin" class="m-form">
      <label for="mEmail">Email</label>
      <input class="search" id="mEmail" name="email" type="email" autocomplete="email" required value="${esc(m.email || '')}">
      <label class="m-check"><input type="checkbox" name="agree" required ${recall('bb-terms') === POLICY.version ? 'checked' : ''}>
        <span>I'm ${POLICY.minAge} or older and I agree to the <a href="terms.html" target="_blank" rel="noopener">Terms</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</span></label>
      <button class="btn btn-primary" ${busy}>${m.busy ? 'SENDING…' : homeApp() ? 'EMAIL ME A CODE' : 'EMAIL ME A LINK'}</button>
    </form>`;
  else if (m.kind === 'code') body = `
    <h2>Check your email</h2>
    ${homeApp()
      ? `<p>We sent a sign-in email to <b>${esc(m.email)}</b>. Type the 6-digit code from it here.</p>
         <p class="muted">Don’t tap the link in the email: on iPhone it opens Safari and signs you in there, not in this home-screen app.</p>`
      : `<p>We sent a sign-in email to <b>${esc(m.email)}</b>. Tap the link in it, or type the 6-digit code from the email here.</p>`}
    <form data-form="code" class="m-form">
      <label for="mCode">Code</label>
      <input class="search" id="mCode" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" maxlength="8" required>
      <button class="btn btn-primary" ${busy}>${m.busy ? 'CHECKING…' : 'SIGN IN'}</button>
    </form>
    <p class="muted">Nothing there? Check spam, or <button class="linkish" data-act="modal" data-k="signin">try again</button>.</p>`;
  else if (m.kind === 'name') {
    // New players pick a starting avatar from the presets (kept in S.modal so a re-render keeps it; starts
    // on a random one). They can build their own later in the Locker Room. Existing players only rename here.
    const keys = Object.keys(PRESETS);
    if (!S.profile && m.preset == null) m.preset = keys[Math.floor(Math.random() * keys.length)];
    body = `
    <h2>${S.profile ? 'Your player' : 'Pick your player'}</h2>
    <p class="muted">Your name and look on every leaderboard. Names are 2–20 characters.</p>
    <form data-form="name" class="m-form">
      <label for="mName">Display name</label>
      <input class="search" id="mName" name="name" minlength="2" maxlength="20" required autocomplete="nickname" value="${esc(m.name != null ? m.name : S.profile ? S.profile.display_name : '')}">
      ${S.profile ? '<p class="muted">To change your avatar: LOCKER ROOM ▸ EDIT AVATAR.</p>' : `<fieldset class="ava-pick"><legend>Starting avatar (build your own later in the Locker Room)</legend>
        ${keys.map((k) => `<label class="ava-opt" title="${esc(PRESETS[k].name)}"><input type="radio" name="preset" value="${k}" ${k === m.preset ? 'checked' : ''}>${avatar(0, 40, true, withFreeAura(PRESETS[k].look), { animate: false, titles: false })}</label>`).join('')}
      </fieldset>`}
      <button class="btn btn-primary" ${busy}>SAVE</button>
    </form>`;
  }
  else if (m.kind === 'create') body = `
    <h2>New league</h2>
    <p class="muted">You’ll get an invite link and a code to send your friends.</p>
    <form data-form="create" class="m-form">
      <label for="mLeague">League name</label>
      <input class="search" id="mLeague" name="name" minlength="2" maxlength="30" required>
      <button class="btn btn-primary" ${busy}>CREATE LEAGUE</button>
    </form>`;
  else if (m.kind === 'join') body = `
    <h2>Join a league</h2>
    <p class="muted">Type the 6-character code a friend sent you.</p>
    <form data-form="join" class="m-form">
      <label for="mJoin">League code</label>
      <input class="search" id="mJoin" name="code" minlength="6" maxlength="6" required autocapitalize="characters" autocomplete="off" style="text-transform:uppercase" value="${esc(m.code || '')}">
      <button class="btn btn-primary" ${busy}>JOIN</button>
    </form>`;
  else if (m.kind === 'account') body = `
    <div class="m-who">${S.profile ? avatar(S.profile.avatar, 60, false, S.user.id) : ''}<h2>${esc(S.profile ? S.profile.display_name : 'Account')}</h2></div>
    <p class="muted">Signed in as ${esc(S.user ? S.user.email : '')}. Your lineup saves to your account.</p>
    <div class="m-actions">
      <button class="btn btn-primary" data-act="aeopen">✏️ EDIT AVATAR</button>
      <button class="btn btn-plain" data-act="modal" data-k="name">CHANGE NAME</button>
      <button class="btn btn-cut" data-act="signout">SIGN OUT</button>
    </div>${A.is ? `<div class="m-admin">
      <button class="tog admin-sw" data-act="adminmode" aria-pressed="${A.mode}">ADMIN MODE ${A.mode ? 'ON' : 'OFF'}</button>
      ${A.mode ? '<button class="btn btn-primary" data-act="openadmin">🛠 ADMIN</button>' : '<span class="muted">Off: the app looks like it does for everyone.</span>'}</div>` : ''}`;
  $('#modal').innerHTML = `<div class="m-box">${body}${msg}<button class="m-close" data-act="closemodal" aria-label="Close">✕</button></div>`;
}
