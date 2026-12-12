/* BIG BALLIN: generic pixel NBA players (sample, Dec 1; plan: docs/plan-generic-sprites.md).
   The replacement for the photo-based headshots: the same big-head pixel style as the user avatars
   (pixel-avatar.js draws both), with a GENERIC face. Only these are matched to the real player, loosely:
   skin tone, hair type and color, facial hair, body build (from roster height/weight, cuts in
   pipeline/config.py SPRITE_BUILD_CUTS), his real jersey number and plain team colors.
   No logos, no wordmarks, no copies of real uniform designs, never an attempt at his actual face.
   Player-only hair and face parts live here (not in avatar-parts.js), so the avatar editor and the
   database's avatar_catalog() don't see them. */
import { pixelAvatar, squareURL } from './pixel-avatar.js?v=cc433b1';
import { DEFAULT_LOOK, HAIRS, FACES, HAIR_COLORS, cap, sides } from './avatar-parts.js?v=cc433b1';
import { TEAM_COLORS } from './util.js?v=cc433b1';

/* Second team color for jersey trim (plain colors only). */
export const TEAM_TRIM = { ATL: '#FFFFFF', BOS: '#FFFFFF', BKN: '#FFFFFF', CHA: '#00788C', CHI: '#1A1A1A', CLE: '#FDBB30', DAL: '#FFFFFF', DEN: '#FEC524', DET: '#1D42BA', GSW: '#FFC72C', HOU: '#FFFFFF', IND: '#FDBB30', LAC: '#FFFFFF', LAL: '#FDB927', MEM: '#F5B112', MIA: '#F9A01B', MIL: '#EEE1C6', MIN: '#78BE20', NOP: '#C8A2C8', NYK: '#F58426', OKC: '#EF3B24', ORL: '#FFFFFF', PHI: '#FFFFFF', PHX: '#1D1160', POR: '#1A1A1A', SAC: '#FFFFFF', SAS: '#FFFFFF', TOR: '#FFFFFF', UTA: '#F9A01B', WAS: '#FFFFFF' };

/* Shoulder and chest widths (pixels) per build. */
export const BUILDS = { lean: [12, 18], normal: [16, 22], strong: [18, 26], big: [22, 30] };

const tex = (d, x, y) => d.noise(x, y) < 0.35;
export const SPRITE_HAIRS = {
  buzz: {
    name: 'BUZZ',
    front(d) {
      const t = d.H.top, c = d.mix(d.L.hair, d.L.skin, 0.4);
      cap(d, 4, c);
      d.H.rows.slice(0, 4).forEach(([y, x0, x1]) => { for (let x = x0; x <= x1; x++) if (tex(d, x, y)) d.px(x, y, d.dk(c, 0.25)); });
      sides(d, d.mix(d.L.hair, d.L.skin, 0.6), t + 4, t + 7);
    },
  },
  short: {
    name: 'SHORT',
    front(d) {
      const t = d.H.top, c = d.L.hair;
      cap(d, 5, c); d.rect(10, t - 2, 21, t - 2, c); d.rect(20, t - 2, 21, t - 2, d.dk(c, 0.22));
      d.rect(6, t + 5, 14, t + 5, c); d.rect(6, t + 6, 9, t + 6, c);
      sides(d, d.dk(c, 0.1), t + 5, t + 8);
    },
  },
  curly: {
    name: 'CURLY',
    front(d) {
      const t = d.H.top, c = d.L.hair, k = d.dk(c, 0.4), hi = d.lt(c, 0.18);
      cap(d, 5, c);
      for (let x = 5; x <= 26; x++) { d.px(x, t - 1, x >= 25 ? d.dk(c, 0.22) : c); if (x % 3 !== 1 && x > 5 && x < 26) d.px(x, t - 2, c); }
      for (let y = t - 2; y <= t + 4; y++) for (let x = 5; x <= 26; x++) if (d.get(x, y) === c && (x * 2 + y) % 4 === 0) d.px(x, y, (x + y) % 3 ? k : hi);
      sides(d, c, t + 5, t + 9);
    },
  },
  locs: {
    name: 'LOCS',
    back(d) {
      const t = d.H.top, c = d.L.hair;
      for (let x = 1; x <= 30; x++) { const len = 20 + Math.floor(d.noise(x, 7) * 6); for (let y = t + 2; y <= t + len; y++) d.px(x, y, (x % 2) ? c : d.dk(c, 0.35)); }
    },
    front(d) {
      const t = d.H.top, c = d.L.hair, k = d.dk(c, 0.35);
      cap(d, 5, c);
      d.H.rows.slice(0, 5).forEach(([y, x0, x1]) => { for (let x = x0 + 1; x <= x1; x += 2) d.px(x, y, k); });
      [2, 3, 4, 5, 26, 27, 28, 29].forEach((x) => { const len = 18 + Math.floor(d.noise(x, 3) * 8); for (let y = t + 4; y <= t + len; y++) d.px(x, y, (x % 2) ? c : k); });
    },
  },
  headband: {
    name: 'HEADBAND',
    front(d) {
      const t = d.H.top, c = d.L.hair, b = d.L.band || '#FFFFFF';
      cap(d, 5, c); sides(d, d.dk(c, 0.1), t + 6, t + 8);
      d.rect(4, t + 3, 27, t + 5, b); d.rect(26, t + 3, 27, t + 5, d.dk(b, 0.2)); d.rect(4, t + 5, 27, t + 5, d.dk(b, 0.1));
    },
  },
};
export const SPRITE_FACES = {
  /* Lighter than the avatar editor's BEARD (Dec 1): a trimmed beard, color between skin and hair,
     thin along the jaw, fuller on the chin, cheeks left bare. */
  beard: {
    name: 'BEARD',
    draw(d) {
      const c = d.mix(d.L.skin, d.L.hair, 0.72), sh = d.dk(c, 0.15);
      d.H.rows.forEach(([y, x0, x1]) => {
        if (y >= d.my - 3) { d.px(x0, y, c); d.px(x1, y, sh); }
        if (y === d.H.bottom) for (let x = x0; x <= x1; x++) d.px(x, y, x >= x1 - 1 ? sh : c);
      });
      d.rect(13, d.my + 2, 18, d.H.bottom, c); d.rect(18, d.my + 2, 18, d.H.bottom, sh);
      d.rect(4, d.ey + 4, 4, d.my - 3, c); d.rect(27, d.ey + 4, 27, d.my - 3, sh);
      d.rect(12, d.my - 1, 19, d.my - 1, c);
    },
  },
  stubble: {
    name: 'STUBBLE',
    draw(d) {
      const c = d.mix(d.L.skin, d.L.hair, 0.45);
      d.H.rows.forEach(([y, x0, x1]) => { if (y >= d.my - 1) for (let x = x0; x <= x1; x++) if ((x + y) % 2 === 0) d.px(x, y, c); });
      for (let y = d.ey + 4; y < d.my - 1; y++) [4, 5, 26, 27].forEach((x) => { if ((x + y) % 2 === 0) d.px(x, y, c); });
      for (let x = 11; x <= 20; x++) if ((x + d.my) % 2) d.px(x, d.my - 1, c);
    },
  },
};

/* ---------- Style B: 16-BIT PRO (Dec 1, the alternative to the arcade look) ----------
   Same parts and builds, drawn with more detail: brows, smaller real eyes, a nose, lips, a lit left side
   and hair highlights. Still a generic face. */
const PRO = {
  head(d) {
    const s = d.L.skin, hi = d.lt(s, 0.14), sd = d.dk(s, 0.22);
    d.H.rows.forEach(([y, x0]) => { if (y >= d.H.top + 3 && y <= d.my + 1) d.px(x0 + 1, y, hi); });
    d.rect(12, d.H.bottom + 1, 19, d.H.bottom + 1, d.dk(s, 0.35));
    const n = d.ey + 3; d.px(16, n, sd); d.px(16, n + 1, sd); d.px(14, n + 2, sd); d.px(15, n + 2, d.dk(s, 0.12)); d.px(17, n + 2, sd);
    d.px(15, n, d.lt(s, 0.08));
  },
  eyes(d) {
    const y = d.ey, brow = d.dk(d.L.hair, 0.05), lid = d.dk(d.L.skin, 0.45);
    [[8, 11], [20, 23]].forEach(([a, b]) => {
      d.rect(a, y - 2, b, y - 2, brow);                 // brow
      d.rect(a, y, b, y, lid);                          // upper lid
      d.rect(a, y + 1, b, y + 2, '#F4F1EA');            // white
      d.rect(a + 1, y + 1, a + 2, y + 2, '#2A1A12');    // iris
      d.px(a + 1, y + 1, '#6B5446');                    // catch light
    });
  },
  mouth(d, mo) {
    const m = d.my, s = d.L.skin, lip = d.mix(s, '#B4505A', 0.22), line = d.dk(s, 0.5);
    if (mo === 'grin') { d.rect(12, m, 19, m, line); d.rect(13, m, 18, m, '#F4F1EA'); d.rect(13, m + 1, 18, m + 1, lip); d.px(11, m - 1, line); d.px(20, m - 1, line); }
    else if (mo === 'smirk') { d.rect(13, m, 18, m, line); d.px(19, m - 1, line); d.rect(14, m + 1, 17, m + 1, lip); }
    else { d.rect(13, m, 18, m, line); d.rect(14, m + 1, 17, m + 1, lip); }
  },
  after(d) {
    const h = d.L.hair, hl = d.lt(h, 0.3);
    for (let y = d.H.top - 4; y <= d.H.top + 2; y++) for (let x = 6; x <= 16; x++) if (d.get(x, y) === h && (x + y * 2) % 5 === 0) d.px(x, y, hl);
  },
};
export const STYLES = { arcade: { name: 'ARCADE' }, pro: { name: '16-BIT PRO', ...PRO } };

/* The parts a super admin can pick for an NBA player (sprite-admin.html). The database accepts the
   same lists (sprite_catalog() in supabase/schema.sql; node supabase/test/check-sprite-catalog.mjs).
   band: '' = white headband. */
export const SPRITE_OPTIONS = {
  sk: ['s1', 's2', 's3', 's4', 's5', 's6'],
  hr: ['bald', 'buzz', 'fade', 'short', 'curly', 'afro', 'locs', 'braids', 'headband', 'long', 'mohawk', 'hightop', 'ponytail'],
  hc: ['black', 'brown', 'blond', 'white', 'red'],
  fc: ['none', 'stubble', 'beard', 'goatee', 'mustache'],
  band: ['', '#1A1A1A'],
};
/* Looks a super admin changed (table sprite_overrides, loaded at startup): player id → {sk, hr, hc, fc, band?}.
   They win over the slate's p.look, so a SAVE shows right away without waiting for the next slate run. */
export const OVERRIDES = {};
let OVERRIDES_READY = false;   // false until the table has loaded once (until then the slate's look stands)
export function setOverrides(map) { Object.keys(OVERRIDES).forEach((k) => delete OVERRIDES[k]); Object.assign(OVERRIDES, map || {}); OVERRIDES_READY = true; }

/* One player's parts (see docs/sprites/sample-parts.json): { id, team, no, sk, hr, hc, fc, mo, build, band }
   → the look + renderer options. */
export function spriteFor(p, style = 'arcade') {
  const look = { ...DEFAULT_LOOK, sk: p.sk, mo: p.mo || 'flat', fc: 'none', hr: 'fade', of: 'jersey', no: p.no | 0, au: 'none' };
  const hair = SPRITE_HAIRS[p.hr] || HAIRS[p.hr] || HAIRS.fade;
  const face = SPRITE_FACES[p.fc] || FACES[p.fc] || FACES.none;
  const sprite = {
    key: [style, p.sk, p.hr, p.hc, p.fc, p.mo, p.build, p.team, p.no, p.band].join('|'),
    c1: TEAM_COLORS[p.team] || '#2E2E4D', c2: TEAM_TRIM[p.team] || '#FFFFFF',
    hairColor: HAIR_COLORS[p.hc] || HAIR_COLORS.black, hair, face, build: BUILDS[p.build] || BUILDS.normal, band: p.band,
    ...(style === 'pro' ? PRO : {}),
  };
  return { look, opts: { sprite, animate: false, titles: null } };
}
/* The app's player picture: a square 40×40 PNG (data URL) in the 16-BIT PRO style on a dark team-color
   background, from the slate's p.look (pipeline/sprites.py). '' when the player has no look (older slates):
   the caller then shows the jersey number. */
export function playerPic(p) {
  if (!p || !p.look) return '';
  // An admin's look wins; if the slate was built with one that has since been RESET, use the file's look (base).
  const o = OVERRIDES[p.id] || (p.look.admin && OVERRIDES_READY ? p.look.base : null);
  const parts = { ...p.look, ...(o ? { band: undefined, ...o } : {}), team: p.team, no: parseInt(p.num, 10) || 0 };
  const { look, opts } = spriteFor(parts, 'pro');
  const team = TEAM_COLORS[p.team] || '#2E2E4D';
  const n = parseInt(team.slice(1), 16), bg = '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * 0.5).toString(16).padStart(2, '0')).join('');
  return squareURL(look, opts, bg);
}
/* <img> of a player sprite (40×44 per scale step). */
export function playerSprite(p, scale = 1, label = '', style = 'arcade') {
  const { look, opts } = spriteFor(p, style);
  return pixelAvatar(look, scale, { ...opts, label });
}

/* ---------- Style C: TEAM DUOTONE (Dec 1 option) ----------
   Style B's drawing, repainted in four shades of the team color (dark → team → light → trim), like a
   screen print. Outline stays black, the jersey number stays the trim color. Returns a data URL. */
const DUO = new Map();
export function duotoneURL(p, scale = 3) {
  const key = JSON.stringify(p) + scale;
  if (DUO.has(key)) return Promise.resolve(DUO.get(key));
  const html = playerSprite(p, 1, '', 'pro');
  const src = html.match(/src="([^"]+)"/)[1];
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, w, h), px = data.data;
      const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
      const team = hex(TEAM_COLORS[p.team] || '#2E2E4D'), white = [242, 240, 232];
      const shade = (c, t) => c.map((v) => Math.round(v * t));
      const tint = (c, t) => c.map((v, i) => Math.round(v + (white[i] - v) * t));
      // Dark team colors are lifted so the face never disappears into the background.
      const tl = (0.3 * team[0] + 0.59 * team[1] + 0.11 * team[2]) / 255, mid = tl < 0.35 ? tint(team, 0.35 - tl) : team;
      const ramp = [shade(mid, 0.45), shade(mid, 0.75), mid, tint(mid, 0.45), tint(mid, 0.8)];
      const lum = (i) => (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
      // The face (head area) sets this sprite's own light range, so every skin tone uses the full ramp.
      // (Eye whites and teeth are left out: they'd squash the skin into the dark end.)
      const ls = [];
      for (let y = 8; y < 26; y++) for (let x = 8; x < 32; x++) { const i = (y * w + x) * 4; if (px[i + 3] < 10) continue; const l = lum(i); if (l > 0.09 && l < 0.85) ls.push(l); }
      ls.sort((p1, p2) => p1 - p2);
      const lo = ls.length ? ls[Math.floor(ls.length * 0.1)] : 0.1, hi = ls.length ? ls[Math.floor(ls.length * 0.92)] : 0.9;
      const span = Math.max(0.12, hi - lo);
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 10) continue;
        const l = lum(i);
        if (l < 0.09) continue; // outline
        const t = l >= 0.85 ? 0.999 : Math.max(0, Math.min(0.999, 0.15 + 0.7 * (l - lo) / span));
        const c = ramp[Math.floor(t * ramp.length)];
        px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
      }
      ctx.putImageData(data, 0, 0);
      const big = document.createElement('canvas'); big.width = w * scale; big.height = h * scale;
      const bx = big.getContext('2d'); bx.imageSmoothingEnabled = false; bx.drawImage(cv, 0, 0, w * scale, h * scale);
      const url = big.toDataURL('image/png'); DUO.set(key, url); res(url);
    };
    img.src = src;
  });
}
