/* BIG BALLIN: super admin state (Dec 12). Who is a super admin, the ADMIN MODE switch, my own ban,
   the announcement banner and the admin-edited player looks.
   The switch only changes what's SHOWN: the database decides every power (supabase/schema.sql
   "Super admin role"), so hiding a button is never the only protection. */
import { S } from './state.js?v=cc433b1';
import { $, esc, store, recall } from './util.js?v=cc433b1';
import { isSuperAdmin, myBan, spriteOverrides, activeAnnouncement } from './cloud.js?v=cc433b1';
import { setOverrides } from './player-sprite.js?v=cc433b1';

export const A = { is: false, mode: false, ban: null, ann: null };
/* Admin tools show only for a super admin with ADMIN MODE on. */
export const adminOn = () => A.is && A.mode;

function savedMode() { try { return localStorage.getItem('bb-admin-mode') === '1'; } catch (e) { return false; } }
export function setAdminMode(on) {
  A.mode = !!(on && A.is);
  try { localStorage.setItem('bb-admin-mode', A.mode ? '1' : '0'); } catch (e) { /* private mode: stays for this visit */ }
}

/* After every sign-in change. Signed out or not an admin = everything off. */
export async function loadAdmin() {
  A.is = false; A.mode = false; A.ban = null;
  if (!S.user) return;
  const [is, ban] = await Promise.all([isSuperAdmin().catch(() => false), myBan().catch(() => null)]);
  A.is = !!is; A.ban = ban; A.mode = A.is && savedMode();
}

/* Public, no sign-in needed: admin-edited player looks and the active announcement. Returns true if
   something changed (the caller redraws). */
let lastKey = '';
export async function loadPublic() {
  const [o, a] = await Promise.all([spriteOverrides().catch(() => null), activeAnnouncement().catch(() => undefined)]);
  if (o) setOverrides(o);
  if (a !== undefined) A.ann = a;
  const key = JSON.stringify([o, A.ann && A.ann.id]);
  const changed = key !== lastKey; lastKey = key;
  return changed;
}

const dayTime = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/* Header bits, drawn with the header: announcement banner, ADMIN MODE badge, suspended notice. */
export function renderAdminBits() {
  const bar = $('#annBar');
  const hidden = recall('bb-ann-hide');
  if (A.ann && String(hidden) !== String(A.ann.id)) {
    bar.hidden = false;
    bar.innerHTML = `<span class="ann-ico" aria-hidden="true">📣</span><span class="ann-text">${esc(A.ann.body)}</span>
      <button class="ann-x" data-act="annhide" data-v="${A.ann.id}" aria-label="Hide this announcement">✕</button>`;
  } else bar.hidden = true;
  $('#adminBadge').hidden = !adminOn();
  const sus = $('#suspendNote');
  sus.hidden = !A.ban;
  if (A.ban) sus.innerHTML = `<b>Your account is suspended${A.ban.until ? ' until ' + esc(dayTime(A.ban.until)) : ''}.</b>
    You can still look around, but you can't save a lineup, chat, react, or join or create leagues.${A.ban.reason ? ' Reason: ' + esc(A.ban.reason) : ''}`;
}
export function hideAnnouncement(id) { store('bb-ann-hide', String(id)); }
