/* BIG BALLIN: user avatars (Nov 29). Every avatar in the app goes through avatar() here: the header, all
   league and world boards, chat, the league roster, MY TEAM and the Locker Room. It draws the player's
   look (made in the avatar editor, saved as profiles.look; drawn by pixel-avatar.js from avatar-parts.js)
   on the navy card, plus any title they hold right now (crown, belt, world record laurel, clown wig).
   Players who haven't made a look yet get a pixel version of their old avatar (profiles.avatar 0–35,
   the Nov 9–28 cartoon set): same skin and hair; animal characters get a random look fixed by their user id.
   Animation: only my own avatar moves unless a caller asks (boards pass animate for the top 3). */
import { S } from './state.js?v=239d30c';
import { pixelAvatar, GW, GH } from './pixel-avatar.js?v=239d30c';
import { DEFAULT_LOOK, cleanLook, randomLook } from './avatar-parts.js?v=239d30c';
import { SW, rarityOf } from './swag.js?v=239d30c';

/* The old 36 avatars (by number) → their nearest pixel look. null = an animal: random look per player. */
const J = (c1, c2, o) => ({ of: 'jersey', c1, c2, ...o });
const OLD = [
  J('yellow', 'orange', { sk: 's6', hr: 'hightop' }),                                  // High top
  J('red', 'white', { sk: 's4', hr: 'headband', no: 1 }),                               // Headband
  J('navy', 'white', { sk: 's5', hr: 'afro', no: 2 }),                                  // Afro
  J('purple', 'yellow', { sk: 's2', hr: 'fade', hc: 'brown', no: 3 }),                  // Buzz cut
  J('green', 'white', { sk: 's3', hr: 'fade', hc: 'brown', no: 4 }),                    // Snapback
  J('navy', 'orange', { sk: 's4', hr: 'fade', fc: 'beard', no: 5 }),                    // Big beard
  J('yellow', 'purple', { sk: 's2', hr: 'hightop', hc: 'red', no: 6 }),                 // Red flat top
  J('orange', 'white', { sk: 's6', hr: 'headband', fc: 'beard', no: 7 }),               // Retro band
  J('navy', 'white', { sp: 'robot', sk: 'chrome', hr: 'bald', no: 8 }),                 // Robot
  J('red', 'white', { sp: 'alien', sk: 'green', ey: 'void', mo: 'flat', hr: 'antennae', no: 9 }),   // Alien
  J('black', 'orange', { sk: 's4', hr: 'bald', hd: 'ball', no: 10 }),                   // Hoop head
  null,                                                                                 // Alley cat
  J('black', 'cyan', { sk: 's5', hr: 'mohawk', hc: 'red', no: 12 }),                    // Mohawk
  J('orange', 'white', { sk: 's6', hr: 'bald', ey: 'shades', no: 13 }),                 // Chrome dome
  J('green', 'white', { sk: 's3', hr: 'buns', no: 14 }),                                // Top bun
  J('purple', 'yellow', { sk: 's5', hr: 'long', no: 15 }),                              // Long hair
  J('red', 'white', { sk: 's2', hr: 'ponytail', hc: 'blond', no: 16 }),                 // Ponytail
  J('navy', 'orange', { sk: 's4', hr: 'fade', ey: 'visor', no: 17 }),                   // Goggles
  J('yellow', 'purple', { sk: 's6', hr: 'headband', no: 18 }),                          // Durag
  J('cyan', 'white', { sk: 's3', hr: 'fade', hc: 'blond', no: 19 }),                    // Frosted tips
  J('black', 'red', { sk: 's5', hr: 'fade', hd: 'mic', no: 20 }),                       // Headphones
  J('green', 'orange', { sk: 's2', hr: 'fade', hc: 'brown', fc: 'mustache', no: 21 }),  // Stache
  J('red', 'white', { sk: 's4', hr: 'afro', ey: 'shades', no: 22 }),                    // Shades
  J('orange', 'white', { sk: 's3', hr: 'long', hc: 'brown', no: 24 }),                  // Hair band
  null, null, null, null, null,                                                         // Pup, Panda, Frog, Fox, Penguin
  { sp: 'spirit', sk: 'lavender', ey: 'void', of: 'hoodie', c1: 'cyan', c2: 'white' },  // Ghost
  { sk: 's4', ey: 'angry', of: 'hoodie', c1: 'black', c2: 'red' },                      // Ninja
  { sk: 's3', hr: 'wizard', hc: 'white', fc: 'beard', of: 'robe', c1: 'purple', c2: 'yellow', hd: 'staff' },   // Wizard
  { sk: 's2', ey: 'visor', of: 'armor', c1: 'white', c2: 'red', bk: 'jetpack' },        // Astronaut
  { sk: 'green', fc: 'stitches', mo: 'flat', of: 'hoodie', c1: 'black', c2: 'lime' },   // Zombie
  null,                                                                                 // Dino
  J('red', 'yellow', { sk: 's5', hr: 'flames', hd: 'fireball', no: 35 }),               // Fireball
];
const seeded = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };
const oldCache = new Map();
export function fromOld(i, uid) {
  const n = Number.isInteger(i) && i >= 0 && i < OLD.length ? i : 0;
  const key = n + '|' + (OLD[n] ? '' : uid || '');
  if (!oldCache.has(key)) oldCache.set(key, cleanLook(OLD[n] ? { ...DEFAULT_LOOK, ...OLD[n] } : randomLook(null, seeded(uid || n))));
  return oldCache.get(key);
}

const me = () => (S.user ? S.user.id : null);
/* Someone's look: who = a user id (their saved look, else their old avatar) or a look object. */
export function lookFor(i, who) {
  if (who && typeof who === 'object') return cleanLook(who);
  if (who && who === me() && S.profile && S.profile.look) return cleanLook(S.profile.look);
  if (who && SW.looks[who]) return cleanLook(SW.looks[who]);
  return fromOld(i, who);
}
/* Titles someone holds right now, as drawing flags. */
export function titlesOf(uid) {
  const t = (uid && SW.now[uid]) || null;
  return t ? { crown: !!t.crown, belt: !!t.belt, record: !!t.record, clown: !!t.clown } : null;
}
const scaleFor = (size) => Math.max(1, Math.floor((size || 40) / GW));

/* <img> avatar. i = the old avatar number (used until a look is saved); who = a user id or a look object.
   size: about how many pixels wide (rounded down to a whole 40-pixel step so pixels stay crisp, at least 40).
   opts.animate: true/false (default: only my own avatar moves). opts.titles: false to leave titles off. */
export function avatar(i, size, label, who, opts = {}) {
  const look = lookFor(i, who);
  const uid = typeof who === 'string' ? who : null;
  const titles = opts.titles === false ? null : titlesOf(uid);
  const animate = opts.animate != null ? opts.animate : !!(uid && uid === me());
  const gold = uid && SW.now[uid] && SW.now[uid].goldframe ? ' fr-goldframe' : '';
  return pixelAvatar(look, scaleFor(size), { bg: true, titles, animate, label: label ? 'Avatar' : '' })
    .replace('class="pava"', `class="pava ava${gold}"`);
}

/* The Locker Room trading card: the portrait big, a name plate, and the card's rarity from the aura worn
   and titles held (see swag.js rarityOf). Epic and legendary cards get a moving foil shine. */
export function avatarCard(i, who, name, width) {
  const look = lookFor(i, who);
  const uid = typeof who === 'string' ? who : null;
  const r = rarityOf(look, uid);
  const label = r === 'common' ? 'ROOKIE' : r.toUpperCase();
  const scale = Math.max(2, Math.floor(((width || 200) - 24) / GW));
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<figure class="ava-card r-${r}" style="--cw:${GW * scale + 20}px" aria-label="${esc(name)}: ${label} card">
    <div class="ac-art">${pixelAvatar(look, scale, { bg: true, titles: titlesOf(uid), animate: !!(uid && uid === me()) })}</div>
    <figcaption><b>${esc(String(name || '').toUpperCase())}</b><span>${label}</span></figcaption></figure>`;
}
export { GW, GH };
