/* BIG BALLIN: user avatar renderer (Nov 29). Draws a look (avatar-parts.js) as an 8-bit big-head portrait
   (head and shoulders, the body cut by the bottom edge) on a 40×44 canvas: the 32×40 character plus
   4 pixels of room on the left, right and top for auras. Then keeps the result as an image.
   Draw order: back gear → back hair → body/outfit → neck item → head → face extras → eyes → mouth →
   front hair/headwear → titles → item in hand → outline (any empty pixel touching the figure) → aura
   behind → effects and aura on top. Shading = a darker right side on every filled shape.
   Sizes are whole multiples of the grid (scale 1 = 40×44, 2 = 80×88…), drawn with image-rendering:
   pixelated, so pixels stay crisp. bg = the navy card background (boards, chat, header).
   Animation: 12 frames at 6 a second, only for looks that move, only while on screen, the tab is visible
   and the device doesn't ask for reduced motion (then everyone shows frame 0, a still). */
import { INK, PALETTE, SKINS, HAIR_COLORS, SPECIES, EYES, MOUTHS, SPECIES_MOUTH, FACES, HAIRS, OUTFITS, BACKS, NECKS, HANDS, AURAS, TITLE_ART, cleanLook } from './avatar-parts.js?v=a60fd35';

export const GW = 40, GH = 44, FRAMES = 12, FPS = 6;
const OX = 4, OY = 4, OUTLINE = '#0B0810';

/* ---------- Colors ---------- */
function rgb(c) {
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const m = c.match(/hsl\(([\d.]+),([\d.]+)%,([\d.]+)%\)/);
  if (m) { const h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100; const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
  return [255, 0, 255];
}
const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
const dk = (c, t) => mix(c, '#0A0612', t);
const lt = (c, t) => mix(c, '#FFFFFF', t);
const noise = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
/* Smooth noise (blobs about `size` pixels across), for flames. */
const smooth = (x, y, size) => { const X = x / size, Y = y / size, x0 = Math.floor(X), y0 = Math.floor(Y), tx = X - x0, ty = Y - y0, e = (t) => t * t * (3 - 2 * t);
  const a = noise(x0, y0), b = noise(x0 + 1, y0), c = noise(x0, y0 + 1), d = noise(x0 + 1, y0 + 1);
  return a + (b - a) * e(tx) + (c - a) * e(ty) + (a - b - c + d) * e(tx) * e(ty); };

/* ---------- Drawing one frame into pixel grids ---------- */
/* P (optional) = a generic NBA player sprite (player-sprite.js): exact colors, its own hair/face parts
   (not in the avatar editor) and a body build. Without P this draws a user avatar exactly as before. */
function build(look, frame, titles, P = null) {
  const L0 = cleanLook(look);
  const sp = SPECIES[L0.sp], fem = L0.bd === 'f';
  const main = new Array(GW * GH).fill(null), fx = [];
  const at = (x, y) => (x >= 0 && y >= 0 && x < GW && y < GH ? y * GW + x : -1);
  const d = {
    f: frame, dk, lt, mix, noise,
    px(x, y, c) { const i = at(Math.round(x) + OX, Math.round(y) + OY); if (i >= 0) main[i] = c || null; },
    clear(x, y) { d.px(x, y, null); },
    get(x, y) { const i = at(x + OX, y + OY); return i >= 0 ? main[i] : null; },
    rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) d.px(x, y, c); },
    both(x, y, c) { d.px(x, y, c); d.px(31 - x, y, c); },
    bothRect(x0, y0, x1, y1, c) { d.rect(x0, y0, x1, y1, c); d.rect(31 - x1, y0, 31 - x0, y1, c); },
    rows(list, c, shade) { const s = dk(c, 0.2); list.forEach(([y, x0, x1]) => { for (let x = x0; x <= x1; x++) d.px(x, y, shade && x >= x1 - 1 && x1 - x0 > 2 ? s : c); }); },
    sym: (w) => [16 - w / 2, 15 + w / 2],
    circle(cx, cy, rx, ry, c, shade) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) d.px(x, y, shade && x > cx + rx * 0.4 ? dk(c, 0.22) : c);
      }
    },
    fx(x, y, c, a) { const i = at(Math.round(x) + OX, Math.round(y) + OY); if (i >= 0) fx.push([i, c, a]); },
  };
  const skin = sp.skin || SKINS[L0.sk].c;
  d.L = { skin, hair: (P && P.hairColor) || HAIR_COLORS[L0.hc], c1: (P && P.c1) || PALETTE[L0.c1], c2: (P && P.c2) || PALETTE[L0.c2], no: L0.no, fem, sp: L0.sp, band: P && P.band };
  const widths = sp.widths(fem);
  d.H = { top: sp.top, bottom: sp.top + widths.length - 1, rows: widths.map((w, i) => [sp.top + i, 16 - w / 2, 15 + w / 2]) };
  d.ey = sp.ey; d.my = sp.my;
  d.mc = fem ? '#C8325A' : INK;
  // shoulders and chest, cut by the bottom edge (female: 1 pixel narrower each side)
  const tw = (P && P.build) || (fem ? [14, 20] : [16, 22]);
  d.T = Array.from({ length: 15 }, (_, i) => { const w = tw[Math.min(i, 1)]; return [25 + i, 16 - w / 2, 15 + w / 2]; });
  const ax = 16 - tw[1] / 2; // arms sit just outside the chest
  d.A = { L: [ax - 3, ax - 1], R: [32 - ax, 34 - ax] };
  d.hand = { x: d.A.R[0] - 1, y: 35 };

  // 1–2 back gear, back hair
  BACKS[L0.bk].draw(d);
  const HR = (P && P.hair) || HAIRS[L0.hr], FC = (P && P.face) || FACES[L0.fc];
  if (HR.back) HR.back(d);
  // 3 body: neck, bare arms and hands (sleeves cover them), then the outfit
  d.rect(12, d.H.bottom - 1, 19, 24, skin); d.rect(18, 23, 19, 24, dk(skin, 0.22));
  d.rect(d.A.L[0], 27, d.A.L[1], 39, skin); d.rect(d.A.R[0], 27, d.A.R[1], 39, dk(skin, 0.15));
  d.rect(d.A.L[0] + 1, 26, d.A.L[1], 26, skin); d.rect(d.A.R[0], 26, d.A.R[1] - 1, 26, dk(skin, 0.15));
  OUTFITS[L0.of].draw(d);
  // 4 neck item
  NECKS[L0.nk].draw(d);
  // 5 head
  d.rows(d.H.rows, skin, true);
  if (sp.ears) sp.ears(d);
  if (sp.extra) sp.extra(d);
  if (P && P.head) P.head(d); // player sprite: skin shading, nose…
  // 6 face extras (+ blush on female)
  FC.draw(d);
  if (fem && L0.sp !== 'robot' && L0.sp !== 'skeleton') { const b = mix(skin, '#FF6F8F', 0.45); [6, 7, 24, 25].forEach((x) => d.px(x, d.ey + 4, b)); }
  // 7 eyes (skeletons get sockets first)
  if (sp.sockets) { [[7, 12], [19, 24]].forEach(([a, b]) => { d.rect(a, d.ey - 1, b, d.ey + 3, INK); [[a, d.ey - 1], [b, d.ey - 1], [a, d.ey + 3], [b, d.ey + 3]].forEach(([x, y]) => d.px(x, y, skin)); }); }
  if (sp.sockets && (L0.ey === 'normal' || L0.ey === 'angry')) { d.rect(9, d.ey + 1, 10, d.ey + 1, '#FFFFFF'); d.rect(21, d.ey + 1, 22, d.ey + 1, '#FFFFFF'); }
  else if (P && P.eyes) P.eyes(d);
  else EYES[L0.ey].draw(d);
  if (fem && EYES[L0.ey].lashes && !sp.sockets) { d.px(7, d.ey, INK); d.px(7, d.ey - 1, INK); d.px(8, d.ey - 1, INK); d.px(24, d.ey, INK); d.px(24, d.ey - 1, INK); d.px(23, d.ey - 1, INK); }
  // 8 mouth
  if (sp.mouth) SPECIES_MOUTH[sp.mouth](d); else if (P && P.mouth) P.mouth(d, L0.mo); else MOUTHS[L0.mo].draw(d);
  // 9 front hair / headwear, then titles held
  HR.front(d);
  if (P && P.after) P.after(d); // player sprite: hair highlights…
  if (titles) {
    if (titles.laurel || titles.record) TITLE_ART.laurel(d);
    if (titles.clown) TITLE_ART.clown(d);
    if (titles.belt) TITLE_ART.belt(d);
    if (titles.crown && L0.hr !== 'crown') { let top = 40; for (let y = -4; y < 40 && top === 40; y++) for (let x = 10; x <= 21; x++) if (d.get(x, y)) { top = y; break; } TITLE_ART.crown(d, Math.max(-1, top)); }
  }
  // 10 item in hand
  HANDS[L0.hd].draw(d);
  return { main, fx, L0, sp };
}

/* ---------- Outline, aura, compose ---------- */
function compose(look, frame, opts) {
  const { main, fx, L0, sp } = build(look, frame, opts.titles, opts.sprite);
  const N = GW * GH, out = new Array(N).fill(null);
  const isFig = (i) => main[i] !== null;
  const outline = [];
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x; if (isFig(i)) continue;
    let touch = false;
    for (let dy = -1; dy <= 1 && !touch; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < GW && Y < GH && isFig(Y * GW + X)) { touch = true; break; } }
    if (touch) outline.push(i);
  }
  const outlineColor = new Map(outline.map((i) => [i, OUTLINE]));
  // distance (in rings) from the outlined figure
  const dist = new Array(N).fill(99);
  let edge = [];
  for (let i = 0; i < N; i++) if (isFig(i) || outlineColor.has(i)) { dist[i] = 0; edge.push(i); }
  const ring = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  for (let n = 1; n <= 5; n++) {
    const next = [];
    edge.forEach((i) => { const x = i % GW, y = (i / GW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const j = Y * GW + X; if (dist[j] === 99) { dist[j] = n; next.push(j); ring[n].push([X, Y]); } } });
    edge = next;
  }
  const back = [], top = [];
  const figure = [];
  for (let i = 0; i < N; i++) if (isFig(i) || outlineColor.has(i)) figure.push([i % GW, (i / GW) | 0]);
  let midY = 0; figure.forEach(([, y]) => { midY += y; }); midY = figure.length ? midY / figure.length : GH / 2;
  const a = {
    W: GW, H: GH, f: frame, ring, figure, midY, noise, smooth, c1: PALETTE[L0.c1], c2: PALETTE[L0.c2],
    outline: outline.map((i) => [i % GW, (i / GW) | 0]),
    back(x, y, c, al) { if (x >= 0 && y >= 0 && x < GW && y < GH) back.push([y * GW + x, c, al]); },
    top(x, y, c, al) { if (x >= 0 && y >= 0 && x < GW && y < GH) top.push([y * GW + x, c, al]); },
    recolorOutline(fn) { outline.forEach((i) => outlineColor.set(i, fn(i % GW, (i / GW) | 0))); },
  };
  const aura = AURAS[opts.aura === undefined ? L0.au : opts.aura] || AURAS.none;
  aura.draw(a);

  // RGBA buffer
  const px = new Float32Array(N * 4);
  const blend = (i, c, al) => { const [r, g, b] = rgb(c), k = i * 4, A = px[k + 3]; const oa = al + A * (1 - al); if (oa <= 0) return; px[k] = (r * al + px[k] * A * (1 - al)) / oa; px[k + 1] = (g * al + px[k + 1] * A * (1 - al)) / oa; px[k + 2] = (b * al + px[k + 2] * A * (1 - al)) / oa; px[k + 3] = oa; };
  if (opts.bg) background(blend);
  back.forEach(([i, c, al]) => blend(i, c, al));
  const fa = sp.alpha || 1;
  for (let i = 0; i < N; i++) { if (main[i]) blend(i, main[i], fa); else if (outlineColor.has(i)) blend(i, outlineColor.get(i), fa); }
  fx.forEach(([i, c, al]) => blend(i, c, al));
  top.forEach(([i, c, al]) => blend(i, c, al));
  return px;
}

/* The card background: the mockup's dark navy. */
function background(blend) { for (let i = 0; i < GW * GH; i++) blend(i, '#14142B', 1); }

/* ---------- Images (kept per look + frame) ---------- */
const CACHE = new Map();
const keyOf = (look, opts) => JSON.stringify([cleanLook(look), opts.bg ? 1 : 0, opts.aura === undefined ? '' : opts.aura, opts.titles ? Object.keys(opts.titles).filter((k) => opts.titles[k]).sort().join() : '', opts.sprite ? opts.sprite.key : '']);
let canvas = null;
export function frameURL(look, frame = 0, opts = {}) {
  const key = keyOf(look, opts) + '|' + frame;
  if (CACHE.has(key)) return CACHE.get(key);
  const px = compose(look, frame, opts);
  const h = GH;
  if (!canvas) canvas = document.createElement('canvas');
  canvas.width = GW; canvas.height = h;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(GW, h);
  for (let i = 0; i < GW * h; i++) { const k = i * 4; img.data[k] = px[k]; img.data[k + 1] = px[k + 1]; img.data[k + 2] = px[k + 2]; img.data[k + 3] = Math.round(px[k + 3] * 255); }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  if (CACHE.size > 3000) CACHE.clear();
  CACHE.set(key, url);
  return url;
}

/* Does this look move? (Animated parts or an animated aura.) */
export function isAnimated(look, opts = {}) {
  const L = cleanLook(look), au = opts.aura === undefined ? L.au : opts.aura;
  return !!(HAIRS[L.hr].anim || EYES[L.ey].anim || BACKS[L.bk].anim || HANDS[L.hd].anim || (AURAS[au] || {}).anim);
}

/* <img> for a look. scale = pixels per grid pixel (1 → 40×44).
   opts: { bg, titles, aura (override), animate (false = always still), label } */
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function pixelAvatar(look, scale = 1, opts = {}) {
  const w = GW * scale, h = GH * scale;
  const moving = opts.animate !== false && isAnimated(look, opts) && !reduced();
  let data = '';
  if (moving) { const id = 'pa' + (++animSeq); ANIM.set(id, { look, opts, frame: 0 }); data = ` data-pa="${id}"`; ensureTicker(); }
  const alt = opts.label ? ` alt="${String(opts.label).replace(/"/g, '&quot;')}"` : ' alt="" aria-hidden="true"';
  return `<img class="pava" src="${frameURL(look, 0, opts)}" width="${w}" height="${h}"${alt}${data} draggable="false">`;
}

/* ---------- Animation ticker: one timer for the page, only visible images move ---------- */
const ANIM = new Map(); let animSeq = 0, timer = null, observer = null;
const onScreen = new Set();
function ensureTicker() {
  if (typeof window === 'undefined') return;
  if (!observer && 'IntersectionObserver' in window) observer = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) onScreen.add(e.target); else onScreen.delete(e.target); }));
  if (timer) return;
  timer = setInterval(tick, 1000 / FPS);
}
let globalFrame = 0;
function tick() {
  if (document.hidden) return;
  globalFrame = (globalFrame + 1) % FRAMES;
  const imgs = document.querySelectorAll('img[data-pa]');
  if (globalFrame === 0 && ANIM.size > imgs.length) { const live = new Set([...imgs].map((el) => el.dataset.pa)); [...ANIM.keys()].forEach((k) => { if (!live.has(k)) ANIM.delete(k); }); }
  imgs.forEach((el) => {
    if (observer && !el.dataset.obs) { observer.observe(el); el.dataset.obs = '1'; onScreen.add(el); }
    if (observer && !onScreen.has(el)) return;
    const a = ANIM.get(el.dataset.pa); if (!a) return;
    el.src = frameURL(a.look, globalFrame, a.opts);
  });
}

/* A square still (the top GW rows: the bottom 4 cut) on a solid background color, as a PNG data URL.
   Used for the NBA player pictures (player-sprite.js), which sit in square frames. */
export function squareURL(look, opts = {}, bgColor = '#14142B') {
  const key = keyOf(look, opts) + '|sq|' + bgColor;
  if (CACHE.has(key)) return CACHE.get(key);
  const px = compose(look, 0, opts), [br, bgc, bb] = rgb(bgColor);
  if (!canvas) canvas = document.createElement('canvas');
  canvas.width = GW; canvas.height = GW;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(GW, GW);
  for (let i = 0; i < GW * GW; i++) {
    const k = i * 4, a = px[k + 3];
    img.data[k] = px[k] * a + br * (1 - a); img.data[k + 1] = px[k + 1] * a + bgc * (1 - a); img.data[k + 2] = px[k + 2] * a + bb * (1 - a); img.data[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  if (CACHE.size > 3000) CACHE.clear();
  CACHE.set(key, url);
  return url;
}
