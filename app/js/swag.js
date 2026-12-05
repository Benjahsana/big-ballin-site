/* BIG BALLIN: titles, auras and who looks like what (Nov 19, avatar creator since Nov 29).
   Avatars are built in the editor (render-avatar-editor.js) from free parts; the only earned part is the
   AURA (the unlock rules are pipeline/config.py AURA_*, decided by the database's award_auras()).
   The Nov 19 swag gear (afro, chains, tie-dye…) was retired on Nov 29: every hair, chain and outfit is now
   free in the editor. Titles stay: worn automatically while held (swag_now, rebuilt each morning).
   This file keeps the public data: everyone's saved look, current titles, and my own earned auras. */
import { S } from './state.js?v=cbfa8fa';
import { CLOUD, swagAll, myAuras } from './cloud.js?v=cbfa8fa';
import { AURAS } from './avatar-parts.js?v=cbfa8fa';

export const RARITY = {
  common: { name: 'COMMON', color: '#A9A7C2' },
  rare: { name: 'RARE', color: '#3D8BFF' },
  epic: { name: 'EPIC', color: '#B26BFF' },
  legendary: { name: 'LEGENDARY', color: '#FFD23F' },
};
/* How rare each aura is (sets the Locker Room card's color). */
export const AURA_RARITY = { none: 'common', team: 'common', neon: 'rare', sparkles: 'rare', fire: 'epic', lightning: 'epic', flashing: 'epic', gold: 'legendary', cosmic: 'legendary', rainbow: 'legendary' };

/* Titles: worn automatically while you hold them (swag_now, rebuilt each morning by the score job). */
export const TITLES = {
  crown: { name: 'CROWN', icon: '👑', what: 'Won last night' },
  belt: { name: 'TITLE BELT', icon: '🥇', what: 'Won the latest week' },
  goldframe: { name: 'GOLD FRAME', icon: '🖼️', what: 'Won the latest month' },
  clown: { name: 'CLOWN WIG', icon: '🤡', what: 'Last place last night (WORLD)' },
  record: { name: 'WORLD RECORD LAUREL', icon: '🌟', what: 'Best single night in BIG BALLIN history' },
};

/* ---------- Public data: everyone's look, current titles; my earned auras ---------- */
export const SW = { looks: {}, now: {}, auras: null, at: 0 };
export async function loadSwag(force) {
  if (!CLOUD || !S.cloudOk || (!force && Date.now() - SW.at < 5 * 60000)) return;
  SW.at = Date.now();
  try {
    const { looks, now } = await swagAll();
    SW.looks = Object.fromEntries(looks.map((l) => [l.id, l.look]));
    SW.now = {};
    now.forEach((t) => { (SW.now[t.user_id] = SW.now[t.user_id] || {})[t.item] = t; });
  } catch (e) { SW.at = 0; }
}
/* My earned auras: { aura id → { unlocked_at, source } } (free ones included). */
export async function loadMyAuras() {
  if (!S.user) { SW.auras = null; return SW.auras; }
  try {
    const rows = await myAuras();
    SW.auras = Object.fromEntries(rows.map((r) => [r.aura_id, r]));
  } catch (e) { if (!SW.auras) SW.auras = {}; }
  Object.keys(AURAS).forEach((k) => { if (AURAS[k].free && !SW.auras[k]) SW.auras[k] = { free: true }; });
  return SW.auras;
}
export const auraEarned = (id) => !!(AURAS[id] && (AURAS[id].free || (SW.auras && SW.auras[id])));

/* The card's rarity: the aura worn, raised by titles held (month gold frame or world record = legendary,
   night crown or week belt = at least epic). */
const RANK = ['common', 'rare', 'epic', 'legendary'];
export function rarityOf(look, uid) {
  let best = RANK.indexOf(AURA_RARITY[(look && look.au) || 'none'] || 'common');
  const t = (uid && SW.now[uid]) || {};
  if (t.goldframe || t.record) best = 3;
  else if (t.crown || t.belt) best = Math.max(best, 2);
  return RANK[best];
}
