/* BIG BALLIN: the avatar editor (Nov 29). LOCKER ROOM ▸ EDIT AVATAR (or ACCOUNT ▸ EDIT AVATAR).
   A big live preview, a leaderboard-size preview, presets + RANDOM, then one row per part (avatar-parts.js
   CATEGORIES). Everything is free except auras: a locked aura can be tried on ("previewing") but SAVE
   refuses it with a clear message (and the database refuses it too: LOCKED AURA).
   Picking FEMALE turns facial hair off (it can be put back). The jersey number is the only typed value. */
import { S, ui } from './state.js?v=8cd9b0e';
import { esc, flash } from './util.js?v=8cd9b0e';
import { play } from './sound.js?v=8cd9b0e';
import { saveLook, friendly } from './cloud.js?v=8cd9b0e';
import { pixelAvatar } from './pixel-avatar.js?v=8cd9b0e';
import { CATEGORIES, PRESETS, AURAS, FACES, cleanLook, randomLook } from './avatar-parts.js?v=8cd9b0e';
import { lookFor } from './avatars.js?v=8cd9b0e';
import { SW, loadMyAuras, auraEarned, AURA_RARITY, RARITY } from './swag.js?v=8cd9b0e';

export const E = { open: false, look: null, saving: false };
const me = () => (S.user ? S.user.id : null);

/* ---------- "New" dots: auras earned since the editor last showed them ---------- */
const newKey = () => 'bb-aura-new-' + me();
export function newAuras() { try { return JSON.parse(localStorage.getItem(newKey())) || []; } catch (e) { return []; } }
export function markNew(ids) { try { localStorage.setItem(newKey(), JSON.stringify([...new Set([...newAuras(), ...ids])])); } catch (e) { /* private mode */ } }
function clearNew(id) { try { localStorage.setItem(newKey(), JSON.stringify(newAuras().filter((x) => x !== id))); } catch (e) { /* ignore */ } }

export function openEditor() {
  if (!S.profile) return;
  E.open = true;
  E.look = { ...lookFor(S.profile.avatar, me()) };
  S.tab = 'locker'; S.lockerUser = null;
  play('tap');
  ui.renderAll();
  window.scrollTo({ top: 0 });
  loadMyAuras().then(ui.renderAll);
}
export function closeEditor() { E.open = false; E.look = null; ui.renderAll(); }

/* A click inside the editor (main.js passes the button). */
export function editorAct(b) {
  if (!E.look) return;
  const a = b.dataset.act;
  if (a === 'aepart') {
    const k = b.dataset.k, v = b.dataset.v;
    E.look[k] = v;
    if (k === 'bd' && v === 'f' && FACES[E.look.fc] && FACES[E.look.fc].hair) E.look.fc = 'none';
    if (k === 'au') clearNew(v);
  } else if (a === 'aepreset') {
    E.look = { ...PRESETS[b.dataset.v].look };
  } else if (a === 'aerandom') {
    const owned = Object.keys(AURAS).filter(auraEarned);
    E.look = randomLook(owned.length ? owned : null);
  } else if (a === 'aesave') { save(); return; }
  else if (a === 'aecancel') { closeEditor(); return; }
  play('tap');
  ui.renderAll();
}
/* The jersey number box: redraw only the previews (keeps typing focus). */
export function editorNumber(input) {
  if (!E.look) return;
  const n = parseInt(input.value, 10);
  E.look.no = Number.isFinite(n) ? Math.max(0, Math.min(99, n)) : 0;
  const big = document.getElementById('aeBig'), small = document.getElementById('aeSmall');
  if (big) big.innerHTML = previewBig();
  if (small) small.innerHTML = previewSmall();
}

async function save() {
  if (E.saving) return;
  const look = cleanLook(E.look);
  if (!auraEarned(look.au)) { play('buzz'); flash('AURA LOCKED!', '#FF4A3D', '#3D8BFF'); return; }
  E.saving = true; ui.renderAll();
  try {
    await saveLook(look);
    SW.looks[me()] = look;
    E.open = false; E.look = null;
    play('league');
    flash('LOOKING GOOD!', '#FFD23F', '#3D8BFF');
  } catch (e) { const f = friendly(e); play('buzz'); flash(f.title, '#FF4A3D', '#3D8BFF'); }
  finally { E.saving = false; ui.renderAll(); }
}

/* ---------- Drawing ---------- */
const previewBig = () => pixelAvatar(E.look, 4, { bg: true, animate: true, label: 'Your avatar preview' });
const previewSmall = () => `<span class="ae-rk">1</span>${pixelAvatar(E.look, 1, { bg: true, animate: true })}<b>${esc(S.profile ? S.profile.display_name : '')}</b><span class="ae-sc">212.4</span>`;

function chips(cat) {
  const { key, opts, swatch } = cat;
  const cur = E.look[key];
  const fresh = key === 'au' ? newAuras() : [];
  return Object.entries(opts).map(([id, o]) => {
    const on = cur === id;
    const name = typeof o === 'string' ? id.toUpperCase() : (o.name || id).toUpperCase();
    if (swatch) {
      const c = swatch(o);
      return `<button class="ae-sw${on ? ' on' : ''}" style="--sw:${c}" data-act="aepart" data-k="${key}" data-v="${id}" aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name)}"></button>`;
    }
    if (key === 'au') {
      const got = auraEarned(id);
      const r = RARITY[AURA_RARITY[id] || 'common'];
      return `<button class="ae-chip${on ? ' on' : ''}${got ? '' : ' locked'}" style="--rc:${r.color}" data-act="aepart" data-k="au" data-v="${id}" aria-pressed="${on}">
        ${got ? '' : '<span aria-label="locked">🔒</span>'}${esc(name)}${got && fresh.includes(id) ? '<i class="ae-new" aria-label="new">NEW</i>' : ''}</button>`;
    }
    return `<button class="ae-chip${on ? ' on' : ''}" data-act="aepart" data-k="${key}" data-v="${id}" aria-pressed="${on}">${esc(name)}</button>`;
  }).join('');
}

export function editorHtml() {
  if (!E.look) return '';
  const au = AURAS[E.look.au] || AURAS.none;
  const locked = !auraEarned(E.look.au);
  const note = locked ? `<p class="ae-lock">🔒 Unlock: ${esc(au.how || '')} · previewing</p>` : '';
  const rows = CATEGORIES.map((c) => {
    let extra = '';
    if (c.key === 'of' && E.look.of === 'jersey') {
      extra = `<label class="ae-no">NUMBER <input id="aeNo" type="number" inputmode="numeric" min="0" max="99" value="${Number(E.look.no) || 0}" aria-label="Jersey number, 0 to 99"></label>`;
    }
    return `<div class="ae-cat${c.key === 'au' ? ' ae-aura' : ''}"><h4>${esc(c.name)}</h4><div class="ae-opts${c.swatch ? ' ae-sws' : ''}">${chips(c)}</div>${extra}
      ${c.key === 'au' ? `<p class="muted ae-hint">Auras are earned. You can try any of them on; you can save the ones you've earned.</p>` : ''}</div>`;
  }).join('');
  return `<section class="ae" aria-label="Avatar editor">
    <h3 class="lg-head">EDIT AVATAR</h3>
    <div class="ae-grid">
      <div class="ae-left">
        <div class="ae-big" id="aeBig">${previewBig()}</div>
        <div class="ae-small" id="aeSmall">${previewSmall()}</div>
        <small class="muted">Leaderboard size</small>
        ${note}
        <div class="m-actions ae-actions">
          <button class="btn btn-primary" data-act="aesave" ${E.saving ? 'disabled' : ''} ${locked ? 'aria-disabled="true"' : ''}>${E.saving ? 'SAVING…' : 'SAVE'}</button>
          <button class="btn btn-ghost" data-act="aecancel">CANCEL</button>
        </div>
        ${locked ? '<p class="ae-lock small">This aura isn’t yours yet, so SAVE is off. Pick one you’ve earned (or NONE / TEAM GLOW) to save.</p>' : ''}
      </div>
      <div class="ae-right">
        <div class="ae-cat ae-presets"><h4>PRESETS</h4><div class="ae-opts">
          ${Object.entries(PRESETS).map(([k, p]) => `<button class="ae-chip" data-act="aepreset" data-v="${k}">${esc(p.name)}</button>`).join('')}
          <button class="ae-chip ae-rand" data-act="aerandom">🎲 RANDOM</button></div></div>
        ${rows}</div>
    </div></section>`;
}
