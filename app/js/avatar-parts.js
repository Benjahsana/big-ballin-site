/* BIG BALLIN: user avatar parts (Nov 29). Every option in the avatar creator lives here: its id, its name
   and how it is drawn. The renderer (pixel-avatar.js) only knows the grid, the draw order, the outline,
   the shading and the aura engine, so a NEW PART = one entry here (plus its id in the database's
   avatar_catalog() list in supabase/schema.sql, which refuses ids it doesn't know).

   Look (matches the approved mockup): a big-head head-and-shoulders portrait that fills its frame.
   Grid: the character is 32×40 pixels (x 0–31, y 0–39; the canvas adds 4 pixels on the left, right and
   top, so x −4…35 and y −4…39 are drawable). The body is cut by the bottom edge (no legs).
   Center line between x 15 and 16. Head: x 4–27, eyes on row d.ey, mouth on row d.my.
   d = the drawing kit the renderer passes in:
     d.px(x,y,c)  d.rect(x0,y0,x1,y1,c)  d.both(x,y,c) (x and its mirror 31−x)  d.bothRect(...)
     d.rows([[y,x0,x1],…], c, shade)  (shade = darker right side)   d.circle(cx,cy,rx,ry,c,shade)
     d.fx(x,y,c,alpha) (effects layer, on top, no outline)   d.get(x,y)   d.clear(x,y)
     d.dk(c,t) / d.lt(c,t) / d.mix(a,b,t)   d.noise(x,y) 0–1   d.f = animation frame 0–11
     d.L = {skin, hair, c1, c2, no, fem, sp}   d.H = {top, bottom, rows}   d.ey / d.my (eye / mouth row)
     d.T = torso rows   d.A = {L:[x0,x1], R:[x0,x1]} arms   d.hand = {x, y} (right hand area)
   Names are shown in the editor. Unlock rules for auras: pipeline/config.py AURA_* (the server decides). */

export const INK = '#16121F';

/* ---------- Colors ---------- */
export const PALETTE = {
  navy: '#1F3C93', red: '#D4213D', yellow: '#F5C518', green: '#0F7B5B', purple: '#5E2C91', orange: '#F57A1F',
  black: '#1A1A2E', white: '#EEEDF2', cyan: '#36D6F0', pink: '#F25BB8', lime: '#3BDB57', brown: '#7A4A23',
};
export const SKINS = {
  s1: { name: 'Porcelain', c: '#F6D7BC' }, s2: { name: 'Peach', c: '#E5B38A' }, s3: { name: 'Honey', c: '#C98E5E' },
  s4: { name: 'Bronze', c: '#A8693E' }, s5: { name: 'Cocoa', c: '#7C4A26' }, s6: { name: 'Espresso', c: '#4E2E18' },
  green: { name: 'Slime', c: '#73D65A', wild: true }, blue: { name: 'Ice', c: '#55A9F5', wild: true },
  lavender: { name: 'Lavender', c: '#B4A2F5', wild: true }, pinkred: { name: 'Hot', c: '#F25C72', wild: true },
  gold: { name: 'Gold', c: '#F5C842', wild: true }, chrome: { name: 'Chrome', c: '#B8C2CF', wild: true },
};
export const HAIR_COLORS = {
  black: '#17120F', brown: '#5A3418', blond: '#E2BC55', white: '#EDEBF2',
  red: '#C2411F', neon: '#3BEB66', pink: '#F25BC8', blue: '#3D7BF5',
};
const GOLD = '#F5C518', GOLD_DK = '#B8860B', GOLD_LT = '#FFF1A6';

/* ---------- Heads (x 4–27) ---------- */
const HUMAN_M = [16, 20, 22, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 22, 22, 20, 16];
const HUMAN_F = [16, 20, 22, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 22, 20, 18, 16, 12];
const SKULL = [16, 20, 22, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 22, 20, 18, 16, 14];
const ALIEN = [10, 14, 18, 20, 22, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 22, 22, 20, 18, 16, 14, 12, 10];
const ROBOT = [22, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 22];

function humanEars(d) {
  const s = d.L.skin;
  d.rect(2, d.ey, 3, d.ey + 3, s); d.rect(28, d.ey, 29, d.ey + 3, d.dk(s, 0.2));
  d.px(3, d.ey + 1, d.dk(s, 0.25)); d.px(28, d.ey + 1, d.dk(s, 0.35));
}

export const SPECIES = {
  human: { name: 'HUMAN', top: 3, widths: (fem) => (fem ? HUMAN_F : HUMAN_M), ey: 11, my: 17, ears: humanEars },
  alien: { name: 'ALIEN', top: 0, widths: () => ALIEN, ey: 10, my: 17 },
  robot: {
    name: 'ROBOT', top: 3, widths: () => ROBOT, ey: 10, my: 16, mouth: 'grill',
    ears(d) { [1, 28].forEach((x, i) => { d.rect(x, 9, x + 2, 13, '#7D8699'); d.rect(x + (i ? 1 : 0), 10, x + (i ? 2 : 1), 11, '#D8DEE8'); }); },
    extra(d) {
      const m = d.dk(d.L.skin, 0.32);
      [[6, 5], [25, 5], [6, 20], [25, 20]].forEach(([x, y]) => d.px(x, y, m));
      d.rect(5, 7, 26, 7, d.dk(d.L.skin, 0.14)); d.rect(15, 3, 16, 6, d.dk(d.L.skin, 0.2));
    },
  },
  skeleton: {
    name: 'SKELETON', top: 3, widths: () => SKULL, ey: 11, my: 17, skin: '#E9E4D4', mouth: 'teeth', sockets: true,
    extra(d) { d.rect(15, d.my - 2, 16, d.my - 2, INK); d.px(15, d.my - 3, INK); d.px(16, d.my - 3, INK); },
  },
  spirit: { name: 'SPIRIT', top: 3, widths: (fem) => (fem ? HUMAN_F : HUMAN_M), ey: 11, my: 17, alpha: 0.72, ears: humanEars },
};
export const BODIES = { m: { name: 'MALE' }, f: { name: 'FEMALE' } };

/* ---------- Eyes (left eye x 8–11, right eye x 20–23, rows d.ey…d.ey+2) ---------- */
function whites(d, y) { d.rect(8, y, 11, y + 2, '#FFFFFF'); d.rect(20, y, 23, y + 2, '#FFFFFF'); }
export const EYES = {
  normal: { name: 'NORMAL', lashes: true, draw(d) { const y = d.ey; whites(d, y); d.rect(9, y + 1, 10, y + 2, INK); d.rect(21, y + 1, 22, y + 2, INK); d.px(8, y, d.L.skin); d.px(23, y, d.L.skin); } },
  angry: {
    name: 'ANGRY', lashes: true,
    draw(d) {
      const y = d.ey; whites(d, y); d.rect(9, y + 1, 10, y + 2, INK); d.rect(21, y + 1, 22, y + 2, INK);
      const b = d.L.sp === 'skeleton' ? INK : d.dk(d.L.hair, 0.15);
      d.both(7, y - 2, b); d.both(8, y - 2, b); d.both(9, y - 1, b); d.both(10, y - 1, b); d.both(11, y - 1, b);
      d.px(8, y, b); d.px(23, y, b);
    },
  },
  shades: {
    name: 'SHADES',
    draw(d) { const y = d.ey, k = '#0E0D16'; d.rect(4, y, 27, y, k); d.rect(6, y, 14, y + 2, k); d.rect(17, y, 25, y + 2, k); d.rect(15, y, 16, y + 1, k); d.rect(8, y + 1, 9, y + 1, '#6F8BFF'); d.rect(19, y + 1, 20, y + 1, '#6F8BFF'); },
  },
  laser: {
    name: 'LASER', lashes: true, anim: true,
    draw(d) {
      const y = d.ey; d.rect(8, y, 11, y + 2, '#FF2A2A'); d.rect(20, y, 23, y + 2, '#FF2A2A'); d.rect(9, y + 1, 10, y + 1, '#FFD6D6'); d.rect(21, y + 1, 22, y + 1, '#FFD6D6');
      const a = 0.25 + 0.12 * Math.sin((d.f / 12) * Math.PI * 2);
      [9.5, 21.5].forEach((cx) => { for (let yy = y - 3; yy <= y + 5; yy++) for (let x = cx - 4.5; x <= cx + 4.5; x++) { const r = Math.hypot(x - cx, yy - y - 1); if (r >= 2.2 && r <= 4.2) d.fx(x, yy, '#FF3B3B', a * (4.6 - r) / 2.4); } });
    },
  },
  cyclops: {
    name: 'CYCLOPS',
    draw(d) {
      const y = d.ey; d.rect(12, y - 1, 19, y + 3, '#FFFFFF');
      [[12, y - 1], [19, y - 1], [12, y + 3], [19, y + 3]].forEach(([x, yy]) => d.px(x, yy, d.L.skin));
      d.rect(15, y, 16, y + 2, INK); d.rect(13, y - 2, 18, y - 2, d.dk(d.L.skin, 0.3));
    },
  },
  star: {
    name: 'STAR', lashes: true,
    draw(d) { const y = d.ey + 1; [10, 21].forEach((cx) => { d.rect(cx - 2, y, cx + 2, y, GOLD); d.rect(cx, y - 2, cx, y + 2, GOLD); d.rect(cx - 1, y - 1, cx + 1, y + 1, GOLD); d.px(cx, y, '#FFFFFF'); }); },
  },
  visor: {
    name: 'VISOR',
    draw(d) { const y = d.ey; d.rect(4, y, 27, y + 2, '#2FD8F5'); d.rect(7, y, 13, y, '#B8F6FF'); d.rect(3, y - 1, 4, y + 3, '#4A4A70'); d.rect(27, y - 1, 28, y + 3, '#4A4A70'); },
  },
  void: {
    name: 'VOID',
    draw(d) { const y = d.ey; [[7, 12], [19, 24]].forEach(([a, b]) => { d.rect(a, y - 1, b, y + 3, INK); [[a, y - 1], [b, y - 1], [a, y + 3], [b, y + 3]].forEach(([x, yy]) => d.px(x, yy, d.L.skin)); d.px(a + 1, y, '#7E6AC0'); d.px(a + 2, y, '#7E6AC0'); }); },
  },
};

/* ---------- Mouths (x 11–20, rows d.my…; d.mc = mouth color, lip color on female) ---------- */
export const MOUTHS = {
  grin: { name: 'GRIN', draw(d) { const m = d.my; d.rect(11, m, 20, m, d.mc); d.rect(13, m, 18, m, '#FFFFFF'); d.rect(12, m + 1, 19, m + 1, d.mc); d.px(10, m - 1, d.mc); d.px(21, m - 1, d.mc); } },
  smirk: { name: 'SMIRK', draw(d) { const m = d.my; d.rect(12, m + 1, 18, m + 1, d.mc); d.px(19, m, d.mc); d.px(20, m - 1, d.mc); } },
  flat: { name: 'FLAT', draw(d) { d.rect(12, d.my, 19, d.my, d.mc); } },
  shout: {
    name: 'SHOUT',
    draw(d) { const m = d.my; d.rect(11, m, 20, m + 3, '#2A0E14'); d.rect(12, m, 19, m, '#FFFFFF'); d.rect(13, m + 3, 18, m + 3, '#E8566B'); [[11, m + 3], [20, m + 3]].forEach(([x, y]) => d.px(x, y, d.get(10, y))); },
  },
  fangs: { name: 'FANGS', draw(d) { const m = d.my; d.rect(11, m, 20, m, INK); d.rect(12, m + 1, 12, m + 2, '#FFFFFF'); d.rect(19, m + 1, 19, m + 2, '#FFFFFF'); } },
};
export const SPECIES_MOUTH = {
  grill(d) { const m = d.my; d.rect(9, m, 22, m + 3, '#2E323D'); for (let x = 10; x <= 21; x += 2) d.rect(x, m, x, m + 3, '#9AA3B5'); },
  teeth(d) { const m = d.my; d.rect(9, m, 22, m + 2, '#FFFFFF'); for (let x = 10; x <= 21; x += 2) d.rect(x, m, x, m + 2, INK); d.rect(9, m + 1, 22, m + 1, INK); d.rect(10, m + 3, 21, m + 3, INK); },
};

/* ---------- Face extras ---------- */
export const FACES = {
  none: { name: 'NONE', draw() {} },
  beard: {
    name: 'BEARD', hair: true,
    draw(d) {
      const h = d.L.hair, sh = d.dk(h, 0.2);
      d.H.rows.forEach(([y, x0, x1]) => { if (y >= d.my - 2) for (let x = x0; x <= x1; x++) d.px(x, y, x >= x1 - 1 ? sh : h); });
      d.rect(4, d.ey + 3, 5, d.my - 2, h); d.rect(26, d.ey + 3, 27, d.my - 2, sh);
      d.rect(11, d.my, 20, d.my + 1, d.L.skin);
    },
  },
  goatee: { name: 'GOATEE', hair: true, draw(d) { const h = d.L.hair; d.rect(13, d.my + 2, 18, d.H.bottom, h); d.rect(11, d.my - 1, 20, d.my - 1, h); d.rect(17, d.my + 2, 18, d.H.bottom, d.dk(h, 0.2)); } },
  mustache: { name: 'MUSTACHE', hair: true, draw(d) { const h = d.L.hair; d.rect(11, d.my - 1, 20, d.my - 1, h); d.rect(10, d.my, 10, d.my + 1, h); d.rect(21, d.my, 21, d.my + 1, h); } },
  paint: { name: 'WAR PAINT', draw(d) { const c = d.L.c2; d.rect(5, d.ey + 4, 10, d.ey + 4, c); d.rect(6, d.ey + 6, 10, d.ey + 6, c); d.rect(21, d.ey + 4, 26, d.ey + 4, c); d.rect(21, d.ey + 6, 25, d.ey + 6, c); } },
  stitches: { name: 'STITCHES', draw(d) { const y = d.ey + 5, c = '#4A2A3A'; d.rect(4, y, 10, y, c); [5, 7, 9].forEach((x) => { d.px(x, y - 1, c); d.px(x, y + 1, c); }); } },
};

/* ---------- Hair and headwear ---------- */
function cap(d, n, c) {
  const sh = d.dk(c, 0.22), rows = d.H.rows.slice(0, n);
  rows.forEach(([y, x0, x1]) => { for (let x = x0; x <= x1; x++) d.px(x, y, x >= x1 - 1 ? sh : c); });
  const [, x0, x1] = rows[0];
  for (let x = x0 + 2; x <= x1 - 2; x++) d.px(x, d.H.top - 1, x >= x1 - 3 ? sh : c);
}
function sides(d, c, from, to) { d.rect(4, from, 5, to, c); d.rect(26, from, 27, to, d.dk(c, 0.2)); }
function fade(d) { const t = d.H.top; cap(d, 5, d.L.hair); sides(d, d.dk(d.L.hair, 0.1), t + 5, t + 8); }
function longBack(d) { const t = d.H.top, c = d.L.hair; d.rect(1, t + 2, 30, t + 30, c); d.rect(26, t + 2, 30, t + 30, d.dk(c, 0.22)); }
function longFront(d) { const t = d.H.top, c = d.L.hair; cap(d, 5, c); d.rect(5, t + 5, 13, t + 5, c); d.rect(4, t + 5, 5, t + 17, c); d.rect(26, t + 5, 27, t + 17, d.dk(c, 0.2)); }
/* Headwear sits on short hair (male) or long hair (female). */
/* Shared with player-sprite.js (generic NBA player sprites). */
export { cap, sides, fade };
const under = { back(d) { if (d.L.fem) longBack(d); }, front(d) { if (d.L.fem) longFront(d); else fade(d); } };

export const HAIRS = {
  bald: { name: 'BALD', front(d) { const t = d.H.top, s = d.lt(d.L.skin, 0.35); d.rect(9, t + 1, 11, t + 1, s); d.px(9, t + 2, s); } },
  fade: { name: 'FADE', front: fade },
  afro: { name: 'AFRO', back(d) { d.circle(15.5, d.H.top + 6, 16, 12, d.L.hair, true); }, front(d) { cap(d, 6, d.L.hair); sides(d, d.L.hair, d.H.top + 6, d.H.top + 9); } },
  long: { name: 'LONG', back: longBack, front: longFront },
  ponytail: {
    name: 'PONYTAIL',
    back(d) { const t = d.H.top, c = d.dk(d.L.hair, 0.12); for (let i = 0; i < 18; i++) { const x = 27 + Math.min(3, Math.floor(i / 4)); d.rect(x, t + 3 + i, x + 3, t + 3 + i, c); } },
    front(d) { fade(d); d.rect(27, d.H.top + 2, 28, d.H.top + 4, d.L.c2); },
  },
  buns: { name: 'BUNS', back(d) { d.circle(6, d.H.top - 1, 4, 4, d.L.hair, true); d.circle(25, d.H.top - 1, 4, 4, d.L.hair, true); }, front(d) { cap(d, 5, d.L.hair); } },
  braids: {
    name: 'BRAIDS',
    front(d) {
      const t = d.H.top, c = d.L.hair, k = d.dk(c, 0.35); cap(d, 5, c);
      d.H.rows.slice(0, 5).forEach(([y, x0, x1]) => { for (let x = x0 + 1; x <= x1; x += 3) d.px(x, y, k); });
      [[2, 4], [27, 29]].forEach(([a, b]) => { for (let y = t + 6; y <= t + 26; y++) d.rect(a, y, b, y, y % 2 ? c : k); d.rect(a, t + 27, b, t + 27, d.L.c2); });
    },
  },
  mohawk: {
    name: 'MOHAWK',
    front(d) { const t = d.H.top, c = d.L.hair; d.rect(12, t - 4, 19, t + 5, c); d.rect(18, t - 4, 19, t + 5, d.dk(c, 0.2)); [12, 14, 16, 18].forEach((x) => d.clear(x, t - 4)); sides(d, d.dk(d.L.skin, 0.12), t + 5, t + 8); },
  },
  flames: {
    name: 'FLAMES', anim: true,
    front(d) {
      const t = d.H.top; cap(d, 4, '#D02A18');
      for (let x = 5; x <= 26; x++) {
        const hgt = 3 + Math.floor(d.noise(x, Math.floor(d.f / 2)) * 5) + (x > 9 && x < 22 ? 2 : 0);
        for (let i = 0; i < hgt; i++) d.px(x, t + 1 - i, i > hgt - 2 ? '#FFE14D' : i > hgt * 0.45 ? '#FF9F1C' : '#E8341C');
      }
    },
  },
  hightop: {
    name: 'HIGH-TOP',
    front(d) {
      const t = d.H.top, c = d.L.hair, tex = d.dk(c, 0.4);
      d.rect(6, t - 5, 25, t + 3, c); d.rect(24, t - 5, 25, t + 3, d.dk(c, 0.22)); d.rect(7, t - 5, 23, t - 5, d.lt(c, 0.15));
      for (let y = t - 3; y <= t + 2; y += 2) for (let x = 8 + (y % 4 ? 2 : 0); x <= 22; x += 4) d.px(x, y, tex);
      sides(d, d.dk(d.L.skin, 0.22), t + 4, t + 8);
    },
  },
  headband: { name: 'HEADBAND', back: under.back, front(d) { under.front(d); const y = d.H.top + 5; d.rect(4, y, 27, y + 1, d.L.c2); d.rect(26, y, 27, y + 1, d.dk(d.L.c2, 0.2)); } },
  crown: {
    name: 'CROWN', back: under.back,
    front(d) {
      under.front(d); const t = d.H.top;
      d.rect(7, t - 1, 24, t + 2, GOLD); d.rect(23, t - 1, 24, t + 2, GOLD_DK);
      [[7, 8], [15, 16], [23, 24]].forEach(([a, b]) => d.rect(a, t - 4, b, t - 2, GOLD));
      [11, 20].forEach((x) => d.rect(x, t - 2, x + 1, t - 2, GOLD));
      d.px(11, t, '#D4213D'); d.px(15, t, '#36A5F0'); d.px(16, t, '#36A5F0'); d.px(20, t, '#D4213D'); d.px(8, t - 1, GOLD_LT);
    },
  },
  halo: {
    name: 'HALO', back: under.back, anim: true,
    front(d) {
      under.front(d); const y = d.H.top - 5;
      d.rect(10, y - 1, 21, y - 1, '#FFE14D'); d.both(8, y, '#FFE14D'); d.both(9, y, '#FFE14D'); d.rect(10, y + 1, 21, y + 1, '#E8B820');
      const a = 0.25 + 0.1 * Math.sin((d.f / 12) * Math.PI * 2);
      for (let x = 7; x <= 24; x++) { d.fx(x, y - 2, '#FFF6B0', a); d.fx(x, y + 2, '#FFF6B0', a); }
    },
  },
  horns: {
    name: 'HORNS', back: under.back,
    front(d) {
      under.front(d); const t = d.H.top, c = '#B32435', hi = '#E2525E';
      [[5, 8, t + 1], [4, 7, t], [3, 6, t - 1], [3, 5, t - 2], [3, 4, t - 3], [4, 4, t - 4]].forEach(([a, b, y]) => { for (let x = a; x <= b; x++) d.both(x, y, x === a ? hi : c); });
    },
  },
  wizard: {
    name: 'WIZARD HAT',
    front(d) {
      const t = d.H.top, c = d.L.c1, sh = d.dk(c, 0.25), h = d.L.hair;
      d.rect(4, t + 5, 5, t + 12, h); d.rect(26, t + 5, 27, t + 12, d.dk(h, 0.2));
      for (let i = 0; i <= 8; i++) { const w = Math.max(2, 20 - i * 2.2), x0 = Math.round(16 - w / 2), x1 = Math.round(15 + w / 2); for (let x = x0; x <= x1; x++) d.px(x, t + 2 - i, x >= x1 - 1 ? sh : c); }
      d.rect(2, t + 3, 29, t + 4, c); d.rect(2, t + 4, 29, t + 4, sh);
      d.rect(7, t + 1, 24, t + 2, d.L.c2);
      d.rect(15, t - 6, 16, t - 4, d.L.c2); d.rect(14, t - 5, 17, t - 5, d.L.c2);
    },
  },
  viking: {
    name: 'VIKING',
    front(d) {
      const t = d.H.top, m = '#9AA3B5', h = d.L.hair;
      d.rect(4, t + 7, 5, t + 18, h); d.rect(26, t + 7, 27, t + 18, d.dk(h, 0.2));
      cap(d, 7, m); d.rect(4, t + 6, 27, t + 6, '#6B7385'); [8, 15, 23].forEach((x) => d.px(x, t + 6, '#D8DEE8'));
      d.rect(15, t - 1, 16, t + 6, '#6B7385');
      [[2, 4, t + 3], [1, 3, t + 2], [0, 2, t + 1], [0, 1, t], [0, 1, t - 1], [1, 1, t - 2], [1, 1, t - 3]].forEach(([a, b, y]) => { for (let x = a; x <= b; x++) d.both(x, y, '#F1E8D0'); });
    },
  },
  antennae: {
    name: 'ANTENNAE',
    front(d) { const t = d.H.top; HAIRS.bald.front(d); d.rect(9, t - 4, 9, t - 1, '#4A4A70'); d.rect(22, t - 4, 22, t - 1, '#4A4A70'); d.rect(8, t - 6, 10, t - 5, d.L.c2); d.rect(21, t - 6, 23, t - 5, d.L.c2); },
  },
};

/* ---------- Outfits (torso d.T rows 25–39, arms d.A rows 26–39; cut by the bottom edge) ---------- */
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
function number(d, n, c, y) {
  const s = String(Math.max(0, Math.min(99, n | 0))), x0 = s.length === 2 ? 12 : 14;
  [...s].forEach((ch, i) => { const g = DIGITS[+ch]; for (let k = 0; k < 15; k++) if (g[k] === '1') d.px(x0 + i * 5 + (k % 3), y + Math.floor(k / 3), c); });
}
function torso(d, c) { d.rows(d.T, c, true); }
function sleeves(d, c, from = 26) { const { L, R } = d.A; d.rect(L[0], from, L[1], 39, c); d.rect(R[0], from, R[1], 39, d.dk(c, 0.18)); }
function vneck(d, trim, depth) {
  for (let i = 0; i < depth; i++) { const a = 12 + i, b = 19 - i; if (a > b) break; d.rect(a, 25 + i, b, 25 + i, d.L.skin); d.px(a - 1, 25 + i, trim); d.px(b + 1, 25 + i, trim); }
}

export const OUTFITS = {
  jersey: {
    name: 'JERSEY', number: true,
    draw(d) {
      const { c1, c2 } = d.L; torso(d, c1); vneck(d, c2, 4); d.rect(15, 29, 16, 29, c2);
      d.T.forEach(([y, x0, x1]) => { if (y >= 26) { d.px(x0, y, c2); d.px(x1, y, c2); } });
      number(d, d.L.no, c2, 31);
      d.rect(d.T[3][1], 38, d.T[3][2], 38, c2);
    },
  },
  hoodie: {
    name: 'HOODIE',
    draw(d) {
      const { c1, c2 } = d.L, k = d.dk(c1, 0.3);
      d.rect(8, 20, 11, 25, k); d.rect(20, 20, 23, 25, k);
      torso(d, c1); sleeves(d, c1); d.rect(11, 25, 20, 25, k);
      d.rect(13, 26, 13, 30, c2); d.rect(18, 26, 18, 30, c2);
      d.rect(9, 33, 22, 37, d.dk(c1, 0.12)); d.rect(9, 33, 22, 33, k);
    },
  },
  robe: {
    name: 'ROBE',
    draw(d) {
      const { c1, c2 } = d.L;
      torso(d, c1); sleeves(d, c1); d.rect(d.A.L[0] - 1, 34, d.A.L[1], 39, c1); d.rect(d.A.R[0], 34, d.A.R[1] + 1, 39, d.dk(c1, 0.2));
      d.rect(12, 25, 19, 26, d.dk(c1, 0.3)); d.rect(15, 27, 16, 39, c2); d.rect(7, 36, 24, 36, c2);
      [[9, 29], [21, 30], [11, 33], [20, 34], [8, 38], [23, 38], [10, 31]].forEach(([x, y]) => d.px(x, y, GOLD_LT));
    },
  },
  armor: {
    name: 'ARMOR',
    draw(d) {
      const { c1, c2 } = d.L, lt = d.lt(c1, 0.3), k = d.dk(c1, 0.3);
      torso(d, c1); sleeves(d, k);
      d.rect(8, 28, 23, 35, lt); d.rect(22, 28, 23, 35, c1); d.rect(13, 30, 18, 33, c2); d.rect(14, 31, 17, 32, d.dk(c2, 0.35));
      d.rect(d.A.L[0] - 2, 25, d.A.L[1] + 3, 28, '#C9D0DC'); d.rect(d.A.R[0] - 3, 25, d.A.R[1] + 2, 28, '#9AA3B5');
      d.rect(d.A.L[0] - 2, 27, d.A.L[1] + 3, 27, c2); d.rect(d.A.R[0] - 3, 27, d.A.R[1] + 2, 27, d.dk(c2, 0.2));
      d.rect(6, 37, 25, 38, c2);
    },
  },
  tux: {
    name: 'TUX',
    draw(d) {
      const { c1, c2 } = d.L, k = d.dk(c1, 0.35);
      torso(d, c1); sleeves(d, c1);
      for (let y = 25; y <= 36; y++) { const w = Math.max(0, 8 - Math.floor((y - 25) * 0.75)); if (w) d.rect(16 - w / 2, y, 15 + w / 2, y, '#F4F1E8'); }
      [[11, 26], [12, 28], [12, 30], [13, 32], [13, 34]].forEach(([x, y]) => d.both(x, y, k));
      d.rect(12, 25, 14, 27, c2); d.rect(17, 25, 19, 27, c2); d.rect(15, 26, 16, 26, d.dk(c2, 0.25));
      [29, 32, 35].forEach((y) => d.px(15, y, INK));
    },
  },
  hero: {
    name: 'HERO SUIT',
    draw(d) {
      const { c1, c2 } = d.L;
      torso(d, c1); sleeves(d, c1); d.rect(12, 25, 19, 25, d.dk(c1, 0.25));
      [[18, 27], [17, 28], [16, 29], [15, 30], [14, 31], [15, 31], [16, 31], [17, 31], [16, 32], [15, 33], [14, 34], [17, 27], [16, 28], [15, 29]].forEach(([x, y]) => d.px(x, y, c2));
      d.rect(d.T[3][1], 37, d.T[3][2], 38, c2); d.rect(14, 37, 17, 38, GOLD_LT);
      d.rect(d.A.L[0], 35, d.A.L[1], 39, c2); d.rect(d.A.R[0], 35, d.A.R[1], 39, d.dk(c2, 0.2));
    },
  },
};

/* ---------- Back gear (drawn first, behind everything) ---------- */
function wing(d, rows, c, lines) { rows.forEach(([y, a, b]) => { for (let x = a; x <= b; x++) { d.px(x, y, c); d.px(31 - x, y, d.dk(c, 0.12)); } }); (lines || []).forEach(([x, y, cc]) => d.both(x, y, cc)); }
export const BACKS = {
  none: { name: 'NONE', draw() {} },
  cape: {
    name: 'CAPE',
    // the main color, darker, with a trim-color edge and a tall collar behind the head
    draw(d) {
      const c = d.dk(d.L.c1, 0.3), e = d.L.c2;
      d.rect(5, 18, 26, 25, c); d.rect(5, 18, 5, 25, e); d.rect(26, 18, 26, 25, e);
      for (let y = 25; y <= 39; y++) { const x0 = Math.max(-2, 1 - Math.floor((y - 25) / 3)), x1 = 31 - x0; d.rect(x0, y, x1, y, c); d.px(x0, y, e); d.px(x1, y, e); }
    },
  },
  angel: {
    name: 'ANGEL WINGS',
    draw(d) {
      wing(d, [[19, 0, 4], [20, -2, 4], [21, -3, 4], [22, -4, 4], [23, -4, 4], [24, -4, 4], [25, -4, 4], [26, -4, 3], [27, -4, 3], [28, -3, 3], [29, -3, 2], [30, -2, 2], [31, -1, 2], [32, 0, 2]], '#F4F1E8',
        [[-3, 24, '#C9C4D8'], [-3, 25, '#C9C4D8'], [-1, 27, '#C9C4D8'], [-1, 28, '#C9C4D8'], [1, 30, '#C9C4D8'], [-2, 22, '#C9C4D8'], [0, 21, '#C9C4D8']]);
    },
  },
  bat: {
    name: 'BAT WINGS',
    draw(d) {
      wing(d, [[18, 2, 4], [19, 0, 4], [20, -2, 4], [21, -3, 4], [22, -4, 4], [23, -4, 4], [24, -4, 4], [25, -4, 4], [26, -4, 4], [27, -4, -3], [27, -1, 0], [27, 2, 4], [28, 3, 4]], '#4A2466',
        [[-2, 21, '#2A1238'], [-2, 22, '#2A1238'], [-2, 23, '#2A1238'], [-2, 24, '#2A1238'], [-2, 25, '#2A1238'], [1, 20, '#2A1238'], [1, 21, '#2A1238'], [1, 22, '#2A1238'], [1, 23, '#2A1238'], [1, 24, '#2A1238'], [1, 25, '#2A1238']]);
    },
  },
  jetpack: {
    name: 'JETPACK', anim: true,
    draw(d) {
      const m = '#9AA3B5';
      [[-2, 2], [29, 33]].forEach(([a, b], i) => {
        d.rect(a, 21, b, 34, i ? d.dk(m, 0.15) : m); d.rect(a, 24, b, 25, d.L.c2); d.rect(a + 1, 35, b - 1, 35, '#4A4A70');
        const len = 2 + Math.floor(d.noise(a, d.f) * 3);
        for (let k = 0; k < len; k++) for (let x = a + 1; x <= b - 1; x++) d.fx(x, 36 + k, k === 0 ? '#FFE14D' : k < len - 1 ? '#FF9F1C' : '#FF4A1C', 0.95);
      });
    },
  },
};

/* ---------- Neck ---------- */
export const NECKS = {
  none: { name: 'NONE', draw() {} },
  chain: {
    name: 'GOLD CHAIN',
    draw(d) { [[10, 25], [11, 26], [12, 27], [13, 28], [14, 29], [17, 29], [18, 28], [19, 27], [20, 26], [21, 25]].forEach(([x, y], i) => d.px(x, y, i % 2 ? GOLD_DK : GOLD)); d.rect(14, 30, 17, 32, GOLD); d.rect(15, 30, 16, 31, GOLD_LT); d.px(17, 32, GOLD_DK); },
  },
  medal: { name: 'MEDAL', draw(d) { [[11, 25], [12, 26], [13, 27], [14, 28]].forEach(([x, y]) => { d.px(x, y, d.L.c2); d.px(31 - x, y, d.L.c2); }); d.rect(13, 29, 18, 34, GOLD); [[13, 29], [18, 29], [13, 34], [18, 34]].forEach(([x, y]) => d.clear(x, y)); d.rect(14, 30, 15, 31, GOLD_LT); d.rect(17, 32, 17, 33, GOLD_DK); } },
  scarf: { name: 'SCARF', draw(d) { const c = d.L.c2; d.rect(8, 22, 23, 26, c); d.rect(8, 24, 23, 24, d.L.c1); d.rect(17, 27, 20, 35, c); d.rect(17, 30, 20, 30, d.L.c1); d.px(17, 36, c); d.px(19, 36, c); } },
};

/* ---------- In hand (lower right, at d.hand) ---------- */
export const HANDS = {
  none: { name: 'NONE', draw() {} },
  ball: {
    name: 'BASKETBALL',
    draw(d) { const cx = d.hand.x + 1.5, cy = 34.5; d.circle(cx, cy, 4.3, 4.3, '#F28C28', true); d.rect(Math.round(cx), 30, Math.round(cx), 39, INK); d.rect(Math.round(cx - 4), 35, Math.round(cx + 4), 35, INK); d.px(Math.round(cx - 2), 32, '#FFC285'); },
  },
  fireball: {
    name: 'FIREBALL', anim: true,
    draw(d) {
      const cx = d.hand.x + 1.5, cy = 35; d.circle(cx, cy, 3.4, 3.4, '#FF9F1C', false); d.rect(Math.round(cx) - 1, cy - 1, Math.round(cx), cy, '#FFE14D');
      for (let i = -3; i <= 3; i++) { const h = 1 + Math.floor(d.noise(cx + i, d.f) * 4) + (Math.abs(i) < 2 ? 2 : 0); for (let k = 0; k < h; k++) d.fx(cx + i, cy - 3 - k, k >= h - 1 ? '#FFE14D' : '#FF6A1C', 0.92); }
    },
  },
  staff: {
    name: 'STAFF',
    draw(d) {
      const x = 29; d.rect(x, 9, x + 1, 39, '#7A4A2A'); d.rect(x + 1, 9, x + 1, 39, '#5A3418');
      d.circle(x + 0.5, 6, 2.8, 2.8, GOLD, true); d.px(x - 1, 5, '#FFFFFF');
      for (let yy = 0; yy <= 12; yy++) for (let xx = x - 6; xx <= x + 7; xx++) { const r = Math.hypot(xx - x - 0.5, yy - 6); if (r > 3.3 && r < 6) d.fx(xx, yy, GOLD, 0.28 * (6 - r) / 2.7); }
    },
  },
  trophy: {
    name: 'TROPHY',
    draw(d) { const x = d.hand.x - 2; d.rect(x, 29, x + 6, 29, GOLD); d.rect(x, 30, x + 6, 32, GOLD); d.rect(x + 1, 33, x + 5, 33, GOLD); d.rect(x + 5, 30, x + 6, 33, GOLD_DK); d.px(x - 1, 30, GOLD); d.px(x - 1, 31, GOLD); d.px(x + 7, 30, GOLD_DK); d.px(x + 7, 31, GOLD_DK); d.rect(x + 2, 34, x + 4, 35, GOLD_DK); d.rect(x + 1, 36, x + 5, 37, '#8A5A12'); d.px(x + 1, 30, GOLD_LT); },
  },
  mic: {
    name: 'MIC',
    draw(d) { const x = d.hand.x; d.rect(x, 29, x + 3, 32, '#B8BDC8'); d.px(x + 1, 30, '#6B6B80'); d.px(x + 3, 31, '#6B6B80'); d.px(x + 2, 29, '#E6E9F0'); d.rect(x + 1, 33, x + 2, 39, INK); },
  },
};

/* ---------- Titles (held now, drawn automatically; see swag.js TITLES) ---------- */
export const TITLE_ART = {
  crown(d, top) { const t = top - 1; d.rect(10, t - 1, 21, t, GOLD); d.rect(20, t - 1, 21, t, GOLD_DK); [10, 15, 16, 21].forEach((x) => d.rect(x, t - 3, x, t - 2, GOLD)); d.px(13, t - 1, '#D4213D'); d.px(18, t - 1, '#D4213D'); },
  laurel(d) { const t = d.H.top; for (let i = 0; i < 8; i++) { const y = t + 4 + i * 2, x = 1 + Math.round(Math.abs(i - 3.5) * 0.5); d.both(x, y, i % 2 ? GOLD_DK : GOLD); d.both(x + 1, y + 1, GOLD); } },
  belt(d) { d.rect(d.T[3][1], 35, d.T[3][2], 37, '#3A2A1A'); d.rect(11, 33, 20, 38, GOLD); d.rect(19, 33, 20, 38, GOLD_DK); d.rect(15, 35, 16, 36, '#D4213D'); },
  clown(d) { const t = d.H.top; [[2, t + 7, '#FF4A3D'], [29, t + 7, '#3DE0FF'], [1, t + 13, '#3DE0FF'], [30, t + 13, '#FF4A3D']].forEach(([x, y, c]) => d.circle(x, y, 3, 3, c, false)); d.rect(15, d.my - 3, 16, d.my - 2, '#FF2A2A'); },
};

/* ---------- Auras (the unlockables). a = the aura kit, in canvas pixels (40×44):
   a.ring[n] = empty pixels exactly n away from the outlined figure (n 1–5), a.outline = outline pixels,
   a.figure = every figure pixel, a.back(x,y,c,alpha) behind the figure, a.top(x,y,c,alpha) on top,
   a.recolorOutline(fn(x,y) → color), a.f frame 0–11, a.c1 / a.c2 the outfit colors, a.noise(x,y).
   free = anyone can save it; the others are earned (rules: pipeline/config.py AURA_*). ---------- */
const NEON = ['#FF3DCB', '#3DE0FF', '#FFE14D', '#5CFF5C'];
function sparkle(a, x, y, size, c) { a.top(x, y, '#FFFFFF', 1); if (size > 0) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => a.top(x + dx, y + dy, c, 0.95)); if (size > 1) [[2, 0], [-2, 0], [0, 2], [0, -2]].forEach(([dx, dy]) => a.top(x + dx, y + dy, c, 0.6)); }
const TWINKLE = [0, 1, 2, 1, 0, -1, -1, -1, 0, 1, 2, 1];
function spots(a, n, seed, ring = 3) { const r = a.ring[ring]; if (!r.length) return []; const out = []; for (let i = 0; i < n; i++) out.push(r[Math.floor(a.noise(i * 7 + seed, 3) * r.length)]); return out; }
/* Speckles: scattered pixels in rings 2–max, thinning out with distance (the mockup's sparkly edge). */
function speckle(a, max, chance, color, seed) {
  for (let n = 2; n <= max; n++) a.ring[n].forEach(([x, y]) => { if (a.noise(x * 3 + seed, y * 7 + Math.floor(a.f / 2) * 13) < chance * (max + 1 - n) / (max - 1)) a.back(x, y, typeof color === 'function' ? color(x, y, n) : color, 1); });
}

export const AURAS = {
  none: { name: 'NONE', free: true, draw() {} },
  team: { name: 'TEAM GLOW', free: true, draw(a) { a.ring[1].forEach(([x, y]) => a.back(x, y, a.c1, 0.75)); a.ring[2].forEach(([x, y]) => a.back(x, y, a.c1, 0.3)); } },
  neon: {
    name: 'NEON EDGES', how: 'Play 7 scored nights',
    draw(a) { a.recolorOutline(() => a.c2); a.ring[1].forEach(([x, y]) => a.back(x, y, a.c2, 0.7)); a.ring[2].forEach(([x, y]) => a.back(x, y, a.c2, 0.32)); a.ring[3].forEach(([x, y]) => a.back(x, y, a.c2, 0.12)); },
  },
  sparkles: {
    name: 'SPARKLES', anim: true, how: 'Finish top 3 on a league night (league of 3+)',
    draw(a) {
      speckle(a, 4, 0.22, (x, y) => (a.noise(x, y) > 0.5 ? '#FFFFFF' : '#FFE9A0'), 3);
      spots(a, 6, 1).forEach(([x, y], i) => { const s = TWINKLE[(a.f + i * 2) % 12]; if (s >= 0) sparkle(a, x, y, s, i % 2 ? '#FFE14D' : '#BFF4FF'); });
    },
  },
  fire: {
    name: 'FIRE', anim: true, how: '3 nights in a row above your own season average (after 5 nights)',
    // a hot yellow edge, an orange band with gaps, then flickering red and orange sparks that rise (y + frame)
    draw(a) {
      a.ring[1].forEach(([x, y]) => a.back(x, y, '#FFD23F', 1));
      a.ring[2].forEach(([x, y]) => { const v = a.noise(x * 5, y + a.f * 3); if (v < 0.72) a.back(x, y, v < 0.35 ? '#FF9F1C' : '#FFD23F', 1); });
      for (let n = 3; n <= 5; n++) a.ring[n].forEach(([x, y]) => { const v = a.noise(x * 9 + n, y + a.f * 2); const up = y < a.midY ? 1 : 0.6; if (v < (0.42 - (n - 3) * 0.11) * up) a.back(x, y, v < 0.12 ? '#FFD23F' : v < 0.25 ? '#FF7A1C' : '#E2321C', 1); });
    },
  },
  lightning: {
    name: 'LIGHTNING', anim: true, how: 'Biggest cap bonus in your league that night (league of 3+)',
    draw(a) {
      a.ring[1].forEach(([x, y]) => a.back(x, y, '#9BEBFF', 0.6));
      speckle(a, 4, 0.18, (x, y) => (a.noise(x, y) > 0.6 ? '#FFFFFF' : '#3DE0FF'), 9);
      const step = Math.floor(a.f / 3);
      spots(a, 3, 11 + step * 5).forEach(([x, y], i) => {
        let cx = x, cy = y; const dir = x < 20 ? -1 : 1;
        for (let k = 0; k < 6; k++) { a.top(cx, cy, '#FFFFFF', 1); a.top(cx + dir, cy, '#3DE0FF', 0.85); cy += 1; cx += (k + i) % 2 ? dir : -dir; }
      });
    },
  },
  flashing: {
    name: 'FLASHING', anim: true, how: '300+ final points in one night',
    // the color changes every 3 frames at 6 frames a second = 2 changes a second (stays under 3 flashes a second)
    draw(a) { const c = NEON[Math.floor(a.f / 3) % NEON.length]; a.recolorOutline(() => c); a.ring[1].forEach(([x, y]) => a.back(x, y, c, 0.85)); a.ring[2].forEach(([x, y]) => a.back(x, y, c, 0.35)); },
  },
  gold: {
    name: 'GOLD SHINE', anim: true, how: 'Win a league week',
    draw(a) {
      a.recolorOutline(() => GOLD); a.ring[1].forEach(([x, y]) => a.back(x, y, GOLD_LT, 0.75)); a.ring[2].forEach(([x, y]) => a.back(x, y, GOLD, 0.35));
      const off = (a.f / 12) * 90 - 20;
      a.figure.forEach(([x, y]) => { const v = x + y - off; if (v >= 0 && v < 3) a.top(x, y, '#FFFFFF', 0.5); });
      spots(a, 4, 5).forEach(([x, y], i) => { const s = TWINKLE[(a.f + i * 3) % 12]; if (s >= 0) sparkle(a, x, y, Math.min(1, s), GOLD); });
    },
  },
  cosmic: {
    name: 'COSMIC', anim: true, how: 'Win a league month',
    draw(a) {
      for (let y = 0; y < a.H; y++) for (let x = 0; x < a.W; x++) { const v = a.noise(x * 3, y * 5); if (v > 0.955) a.back(x, y, '#FFFFFF', 0.35 + 0.6 * Math.abs(Math.sin((a.f / 12) * Math.PI * 2 + v * 40))); }
      a.ring[1].forEach(([x, y]) => a.back(x, y, '#C08CFF', 0.95)); a.ring[2].forEach(([x, y]) => a.back(x, y, '#8A4DFF', 0.7));
      speckle(a, 5, 0.28, (x, y) => (a.noise(x * 2, y) > 0.5 ? '#B48CFF' : '#6A3DE0'), 21);
    },
  },
  rainbow: {
    name: 'RAINBOW', anim: true, how: 'Win a league season',
    draw(a) {
      const hue = (x, y) => ((Math.atan2(y - a.midY, x - 20) * 180) / Math.PI + 360 + a.f * 30) % 360;
      [1, 2, 3].forEach((n) => a.ring[n].forEach(([x, y]) => a.back(x, y, `hsl(${Math.round(hue(x, y))},100%,${n === 2 ? 55 : 62}%)`, n === 3 ? 0.55 : 1)));
    },
  },
};

/* ---------- Picker order (the editor's rows) ---------- */
export const CATEGORIES = [
  { key: 'sp', name: 'SPECIES', opts: SPECIES },
  { key: 'bd', name: 'BODY', opts: BODIES },
  { key: 'sk', name: 'SKIN', opts: SKINS, swatch: (o) => o.c },
  { key: 'ey', name: 'EYES', opts: EYES },
  { key: 'mo', name: 'MOUTH', opts: MOUTHS },
  { key: 'fc', name: 'FACE', opts: FACES },
  { key: 'hr', name: 'HAIR & HATS', opts: HAIRS },
  { key: 'hc', name: 'HAIR COLOR', opts: HAIR_COLORS, swatch: (c) => c },
  { key: 'of', name: 'OUTFIT', opts: OUTFITS },
  { key: 'c1', name: 'MAIN COLOR', opts: PALETTE, swatch: (c) => c },
  { key: 'c2', name: 'TRIM COLOR', opts: PALETTE, swatch: (c) => c },
  { key: 'bk', name: 'BACK', opts: BACKS },
  { key: 'nk', name: 'NECK', opts: NECKS },
  { key: 'hd', name: 'IN HAND', opts: HANDS },
  { key: 'au', name: 'AURA', opts: AURAS },
];

/* ---------- Looks ---------- */
export const LOOK_VERSION = 1;
export const DEFAULT_LOOK = { v: 1, sp: 'human', bd: 'm', sk: 's3', ey: 'normal', mo: 'grin', fc: 'none', hr: 'fade', hc: 'black', of: 'jersey', c1: 'navy', c2: 'white', no: 23, bk: 'none', nk: 'none', hd: 'none', au: 'none' };
const P = (o) => ({ ...DEFAULT_LOOK, ...o });
export const PRESETS = {
  arcade: { name: 'ARCADE', look: P({ sk: 's5', ey: 'shades', mo: 'shout', fc: 'goatee', hr: 'flames', of: 'jersey', c1: 'red', c2: 'yellow', no: 0, nk: 'chain', hd: 'ball', au: 'fire' }) },
  baller: { name: 'BALLER', look: P({ sk: 's4', ey: 'normal', mo: 'smirk', hr: 'hightop', of: 'jersey', c1: 'purple', c2: 'yellow', no: 23, nk: 'chain', hd: 'ball', au: 'team' }) },
  sorceress: { name: 'SORCERESS', look: P({ bd: 'f', sk: 's2', ey: 'star', mo: 'smirk', hr: 'wizard', hc: 'white', of: 'robe', c1: 'purple', c2: 'yellow', hd: 'staff', au: 'cosmic' }) },
  queen: { name: 'QUEEN', look: P({ bd: 'f', sk: 's6', hr: 'crown', hc: 'black', of: 'robe', c1: 'red', c2: 'yellow', bk: 'cape', nk: 'medal', au: 'gold' }) },
  athlete: { name: 'SUPER ATHLETE', look: P({ sk: 's3', ey: 'angry', mo: 'shout', fc: 'paint', hr: 'headband', hc: 'black', of: 'jersey', c1: 'green', c2: 'yellow', no: 7, nk: 'medal', hd: 'ball', au: 'sparkles' }) },
  alien: { name: 'ALIEN', look: P({ sp: 'alien', sk: 'green', ey: 'void', mo: 'flat', hr: 'antennae', of: 'armor', c1: 'white', c2: 'cyan', bk: 'jetpack', au: 'lightning' }) },
  outlandish: { name: 'OUTLANDISH', look: P({ sp: 'skeleton', ey: 'laser', mo: 'fangs', hr: 'crown', of: 'tux', c1: 'black', c2: 'red', bk: 'bat', nk: 'chain', hd: 'trophy', au: 'rainbow' }) },
};

/* The same look with a free aura if its aura is an earned one (a new player's starting preset). */
export const withFreeAura = (look) => ({ ...look, au: AURAS[look.au] && AURAS[look.au].free ? look.au : 'team' });

/* A known-good look: unknown ids fall back to the default, the number is clamped to 0–99. */
export function cleanLook(look) {
  const out = { ...DEFAULT_LOOK };
  if (!look || typeof look !== 'object') return out;
  CATEGORIES.forEach(({ key, opts }) => { if (look[key] in opts) out[key] = look[key]; });
  const n = parseInt(look.no, 10);
  out.no = Number.isFinite(n) ? Math.max(0, Math.min(99, n)) : DEFAULT_LOOK.no;
  return out;
}

/* A random look. auras: the aura ids it may use (default: the free ones). rnd: a 0–1 random source. */
export function randomLook(auras, rnd = Math.random) {
  const pick = (o) => { const k = Object.keys(o); return k[Math.floor(rnd() * k.length)]; };
  const look = { v: 1 };
  CATEGORIES.forEach(({ key, opts }) => { look[key] = pick(opts); });
  if (rnd() < 0.7) look.sp = 'human';
  if (rnd() < 0.6) look.sk = ['s1', 's2', 's3', 's4', 's5', 's6'][Math.floor(rnd() * 6)];
  if (rnd() < 0.5) look.bk = 'none';
  if (rnd() < 0.4) look.hd = 'none';
  if (rnd() < 0.4) look.fc = 'none';
  if (look.bd === 'f' && FACES[look.fc].hair) look.fc = 'none';
  while (look.c2 === look.c1) look.c2 = pick(PALETTE);
  look.no = Math.floor(rnd() * 100);
  const ok = auras || Object.keys(AURAS).filter((k) => AURAS[k].free);
  look.au = ok[Math.floor(rnd() * ok.length)];
  return look;
}
