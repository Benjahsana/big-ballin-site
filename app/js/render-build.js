/* BIG BALLIN: Build tab: lineup slots, fill bar, filters and free agents (cards or list). */
import { S } from './state.js?v=948df7b';
import { $, POS, BN, POSNAME, slotLabel, esc, money, where, slotsFor, chg, jersey, fitNames, color, recall } from './util.js?v=948df7b';
import { liveOf, isLocked, slotOf, spent, filledCount, capBonusFor, potentialBonus, bonusText, signState, benchOn, benchBudget, benchSpent } from './lineup.js?v=948df7b';
import { W, WINDOWS, winLabel, SORTS, sortDef, PRICE_BANDS, maxForSlot, filteredPool, injuryTag, form, fmtForm, formCls } from './filters.js?v=948df7b';

/* Welcome card for first-time visitors (Dec 8; gone after LET'S GO or the close button, remembered as bb-welcome),
   then while the lineup is empty a one-line "what next" hint. */
function renderWelcome() {
  const box = $('#welcome');
  if (!box) return;
  const filled = filledCount();
  if (!recall('bb-welcome') && !filled) {
    const cb = S.slate.cap_bonus || { max: 1.1 };
    box.innerHTML = `<section class="welcome" aria-label="Welcome">
      <button class="wl-x" data-act="welcome" aria-label="Close">×</button>
      <h2>WELCOME TO BIG BALLIN</h2>
      <p class="muted">Free daily fantasy basketball. No money, ever. A new game every night.</p>
      <ol class="wl-steps">
        <li><b>PICK 5</b><span>A PG, SG, SF, PF and C from tonight's games, under the ${money(S.slate.cap)} cap.</span></li>
        <li><b>BEAT THE PROJECTION</b><span>${S.slate.price_per_fp ? `Every player costs $${S.slate.price_per_fp}M per projected point, so` : 'Prices follow projections, so'} the game is spotting who'll outplay his. FORM shows who's hot.</span></li>
        <li><b>SPEND LESS, SCORE MORE</b><span>Cap you don't use boosts your score, up to ×${cb.max.toFixed(2)}.</span></li>
      </ol>
      <button class="btn btn-primary" data-act="welcome" data-go="1">LET'S GO</button></section>`;
  } else {
    box.innerHTML = streakLine(filled) + (filled ? homeNudge(filled) : `<p class="next-hint">👇 Next: tap <b>SIGN</b> on a player below to fill your ${esc((POSNAME[S.poolPos] || 'first').toLowerCase())} slot.</p>`);
  }
}

/* Daily streak (Dec 8): the IRON MAN count (full lineup on every slate night in a row, kept by the score job). */
function streakLine(filled) {
  const s = S.user && S.streaks && S.streaks[S.user.id];
  const n = s ? s.ironman || 0 : 0;
  if (!n) return '';
  return filled >= 5
    ? `<p class="streak-line">🔥 <b>DAY ${n + 1}</b> of your streak: lineup's in. Come back tomorrow to keep it going.</p>`
    : `<p class="streak-line">🔥 <b>${n}-NIGHT STREAK.</b> Fill all 5 tonight to make it ${n + 1}.</p>`;
}

/* Home-screen nudge (Dec 8): on a phone browser (not the home-screen app), once the lineup is full. Android/Chrome
   gets an INSTALL button (beforeinstallprompt, kept in S.installPrompt); iPhone gets the Share steps. */
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
function homeNudge(filled) {
  if (filled < 5 || recall('bb-a2hs') || standalone() || !matchMedia('(pointer: coarse)').matches) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (!S.installPrompt && !ios) return '';
  return `<section class="a2hs" aria-label="Add to home screen"><span class="a2hs-ic">📲</span>
    <div><b>Put BIG BALLIN on your home screen</b><span>${S.installPrompt ? 'One tap to set tomorrow\'s lineup.'
      : 'Tap <b>Share</b> <span aria-hidden="true">⬆︎</span> at the bottom of Safari, then <b>Add to Home Screen</b>. Tomorrow\'s lineup is one tap away.'}</span></div>
    ${S.installPrompt ? '<button class="btn btn-primary" data-act="a2hs" data-go="1">ADD</button>' : ''}
    <button class="wl-x" data-act="a2hs" aria-label="Not now">×</button></section>`;
}

export function renderSlots() {
  renderWelcome();
  const slots = benchOn() ? [...POS, BN] : POS;
  $('#slots').innerHTML = slots.map((pos) => {
    const p = S.lineup[pos] ? S.byId[S.lineup[pos]] : null;
    const bench = pos === BN;
    const active = (S.poolPos === pos ? ' is-active' : '') + (bench ? ' bench' : '');
    const head = bench
      ? `<div class="slot-head"><span class="slot-pos">6TH MAN</span><span class="muted">Any position</span></div>
         <div class="bench-meter" title="A separate ${money(benchBudget())} bench budget, not part of the $${S.slate.cap}M cap: it never changes your cap bonus">BENCH ${money(benchBudget() - benchSpent())} LEFT</div>`
      : `<div class="slot-head"><span class="slot-pos">${pos}</span><span class="muted">${POSNAME[pos]}</span></div>`;
    if (!p) return `<div class="slot${active}">${head}<button class="slot-empty" data-act="choose" data-pos="${pos}">${bench
      ? '+ SIGN A 6TH MAN<small>Plays only if a starter sits out</small>' : `+ SIGN A ${pos}`}</button></div>`;
    const locked = isLocked(p);
    return `<div class="slot is-filled${active}">${head}
      <div class="who">${jersey(p, 'sm')}<div class="who-text"><span class="pname fit" style="font-size:21px">${esc(p.name)} ${injuryTag(p)}</span><span class="sub">${esc(where(p))}</span></div></div>
      <div class="slot-price" style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
        <span class="price" style="text-align:left">${money(p.price)}</span>
        ${locked ? '<span class="badge">LOCKED</span>' : `<span class="yel" style="font-weight:700">${p.proj.toFixed(1)} proj</span>`}
      </div>
      ${locked && liveOf(p) ? `<div class="slot-live"><b class="live-fp">${liveOf(p).fp.toFixed(1)}</b><span>FP</span><span class="muted">of ${p.proj.toFixed(1)} proj</span></div>` : ''}
      <div class="slot-actions">
        <button class="btn btn-ghost" data-act="stats" data-id="${p.id}">STATS</button>
        <button class="btn btn-plain" data-act="choose" data-pos="${pos}" ${locked ? 'disabled' : ''}>SWAP</button>
        <button class="btn btn-cut" data-act="cut" data-pos="${pos}" ${locked ? 'disabled' : ''} aria-label="Cut ${esc(p.name)}">CUT</button>
      </div></div>`;
  }).join('');
  fitNames($('#slots'));
}

/* "NOW FILLING" bar: slot chips (also the position filter), max for the slot, cap left, bonus. */
function renderFillBar() {
  const filled = filledCount();
  const left = S.slate.cap - spent();
  const chips = ['ALL', ...POS, ...(benchOn() ? [BN] : [])].map((v) => {
    const has = v !== 'ALL' && S.lineup[v];
    return `<button class="fb-chip${has ? ' has' : ''}${v === BN ? ' bench' : ''}" data-act="poolpos" data-v="${v}" aria-pressed="${S.poolPos === v}"
      aria-label="${v === 'ALL' ? 'All positions' : `${POSNAME[v]}${has ? ', filled' : ', empty'}`}">${slotLabel(v)}${has ? '<span class="ck">✓</span>' : ''}</button>`;
  }).join('');
  const bonus = filled === 5 ? capBonusFor(spent(), 5) : potentialBonus();
  let info;
  if (S.poolPos === 'ALL') info = filled === 5
    ? `<b class="yel">LINEUP FULL</b> · ${money(left)} left · bonus <b class="blu">${bonusText(bonus)}</b>`
    : `Browsing all positions · ${money(left)} left`;
  else if (S.poolPos === BN) info = `<span class="fb-now">NOW FILLING <b class="yel">6TH MAN</b></span>
      <span>Any position · up to <b>${money(benchBudget())}</b> from the bench budget</span>
      <span>Not part of the cap or the bonus · subs in only if a starter sits</span>`;
  else info = `<span class="fb-now">NOW FILLING <b class="yel">${S.poolPos}</b></span>
      <span>Max for this slot <b>${money(Math.max(0, maxForSlot(S.poolPos)))}</b></span>
      <span>${money(left)} left · bonus <b class="blu">${bonusText(bonus)}</b></span>`;
  // Phones (Nov 26): big money numbers instead of the info sentence (CSS shows .fb-money only at 700px and narrower).
  const open = POS.filter((p) => !S.lineup[p]).length;
  const mid = S.poolPos === BN ? ['BENCH LEFT', money(benchBudget() - benchSpent()), '']
    : S.poolPos !== 'ALL' ? ['MAX ' + S.poolPos, money(Math.max(0, maxForSlot(S.poolPos))), '']
    : open ? ['AVG / SLOT', money(Math.max(0, left) / open), ''] : ['SIGNED', '5/5', 'yel'];
  const pct = Math.min(100, Math.max(0, (spent() / S.slate.cap) * 100));
  const money3 = `<div class="fb-money" aria-label="Budget">
      <div class="fbm"><span>CAP LEFT</span><b class="${left < 0 ? 'red' : 'yel'}">${money(left)}</b></div>
      <div class="fbm"><span>${mid[0]}</span><b class="${mid[2]}">${mid[1]}</b></div>
      <div class="fbm"><span>BONUS</span><b class="blu">${bonusText(bonus)}</b></div>
    </div>
    <div class="fb-meter" aria-hidden="true"><i style="width:${pct.toFixed(1)}%"></i></div>`;
  $('#fillbar').innerHTML = `${money3}<div class="fb-chips" role="group" aria-label="Pick a slot to fill">${chips}</div><div class="fb-info">${info}</div>`;
}

function seg(items, cur, act) {
  return items.map(([v, l]) => `<button class="seg-b" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('');
}

function activeFilterCount() {
  return (S.poolGame !== 'ALL') + (S.poolPrice !== 'ALL') + S.poolFits + !S.hideOut
    + (S.poolSort !== 'proj' || S.poolDir !== -1) + (S.win !== 'season');
}

function renderControls() {
  const n = activeFilterCount();
  $('#filters').classList.toggle('open', S.filtersOpen);
  $('#filtersBtn').textContent = (S.filtersOpen ? 'HIDE FILTERS' : 'FILTERS') + (n && !S.filtersOpen ? ` (${n})` : '');
  $('#filtersBtn').setAttribute('aria-expanded', String(S.filtersOpen));
  $('#filtersBtn').setAttribute('aria-pressed', String(n > 0));
  $('#poolSort').value = S.poolSort;
  $('#poolDir').textContent = S.poolDir < 0 ? 'HIGH ▼' : 'LOW ▲';
  $('#poolGame').value = S.poolGame;
  $('#poolPrice').value = S.poolPrice;
  $('#fitsBtn').setAttribute('aria-pressed', String(S.poolFits));
  $('#outBtn').setAttribute('aria-pressed', String(S.hideOut));
  $('#poolWin').innerHTML = seg(WINDOWS, S.win, 'win');
  $('#poolView').innerHTML = seg([['cards', 'CARDS'], ['list', 'LIST']], S.view, 'view');
}

/* Tip time for a player's game ("7:30 PM"), from the slate. */
function tip(p) {
  const g = S.games[p.game_id];
  const d = g && g.tip_utc ? new Date(g.tip_utc) : null;
  return d && !isNaN(d) ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
}
const one = (v) => (v == null ? '–' : Number(v).toFixed(1));
const WIN_SHORT = { l2: 'L2', l5: 'L5', l10: 'L10', season: 'SZN' };

/* Arcade card: team-color banner, big price, three scoreboard boxes, big stat digits, buttons. */
function card(p) {
  const st = signState(p);
  const over = st.cls === 'btn-danger';
  const w = W(p), sort = sortDef();
  // Four big stat digits: PTS REB AST + the stat you sorted by (else MIN).
  const fourth = ['proj', 'price', 'form', 'fp', 'pts', 'reb', 'ast', 'chg'].includes(sort.k) ? SORTS.find((x) => x.k === 'min') : sort;
  const dig = (l, v, on) => `<div${on ? ' class="on"' : ''}><b>${v}</b><span>${l}</span></div>`;
  return `<article class="acard${slotOf(p.id) ? ' on' : ''}${p.injury === 'OUT' ? ' is-out' : ''}">
      <div class="ac-top" style="background:${color(p.team)}">${jersey(p, 'md')}
        <div class="ac-id"><h3 class="ac-name fit">${esc(p.name)}</h3>
          <span class="ac-sub">${esc(slotsFor(p).join('/'))} · ${esc(where(p))}${tip(p) ? ' · ' + esc(tip(p)) : ''}</span>
          ${injuryTag(p) ? `<span>${injuryTag(p)}</span>` : ''}</div>
      </div>
      <div class="ac-price"><span class="lab">PRICE</span><span class="chg">${chg(p)}</span><b class="${over ? 'red' : 'yel'}${sort.k === 'price' ? ' on' : ''}">${money(p.price)}</b></div>
      <div class="ac-boxes">
        <div${sort.k === 'proj' ? ' class="on"' : ''}><span>PROJ</span><b class="yel">${p.proj.toFixed(1)}</b></div>
        <div${sort.k === 'form' ? ' class="on"' : ''} title="Last 5 games' average fantasy points minus tonight's projection"><span>FORM</span><b class="${formCls(form(p)) || 'blu'}">${fmtForm(form(p))}</b></div>
        <div${sort.k === 'fp' ? ' class="on"' : ''}><span>${WIN_SHORT[S.win] || ''} FP</span><b>${one(w.fp)}</b></div>
      </div>
      <div class="ac-digits">${dig('PTS', one(w.pts), sort.k === 'pts')}${dig('REB', one(w.reb), sort.k === 'reb')}${dig('AST', one(w.ast), sort.k === 'ast')}${dig(fourth.s, fourth.f(p), fourth.k === sort.k)}</div>
      <div class="row-btns">
        <button class="btn btn-ghost" data-act="stats" data-id="${p.id}">STATS</button>
        <button class="btn ${st.cls}" data-act="sign" data-id="${p.id}" ${st.off ? 'disabled' : ''}>${st.label}</button>
      </div></article>`;
}

/* LIST view: the same columns in the same order for every row; tap a header to sort by it.
   A sort that isn't one of these columns (blocks, FT%...) gets one extra column at the end. */
const LCOLS = ['price', 'proj', 'form', 'fp', 'pts', 'reb', 'ast', 'min'];
const LCLS = { price: 'c-price', proj: 'yel', form: 'blu', fp: 'k-hide', pts: 'k-hide', reb: 'k-hide', ast: 'k-hide', min: 'k-hide' };
function listCols() {
  const cols = LCOLS.map((k) => SORTS.find((x) => x.k === k));
  if (!LCOLS.includes(S.poolSort)) cols.push(sortDef());
  return cols;
}
function renderListHead() {
  const head = $('#poolHead');
  head.hidden = S.view !== 'list';
  if (head.hidden) return;
  const cols = listCols();
  head.innerHTML = `<span class="lc-av"></span><span class="lc-name">PLAYER</span>${cols.map((c) => {
    const on = S.poolSort === c.k;
    const lab = c.k === 'fp' ? `${WIN_SHORT[S.win] || ''} FP` : c.s;
    return `<button class="lc ${LCLS[c.k] || ''}${on ? ' on' : ''}" data-act="lsort" data-k="${c.k}" aria-sort="${on ? (S.poolDir < 0 ? 'descending' : 'ascending') : 'none'}">${lab}${on ? (S.poolDir < 0 ? ' ▼' : ' ▲') : ''}</button>`;
  }).join('')}<span class="lc-btn"></span>`;
}
function row(p) {
  const st = signState(p);
  const over = st.cls === 'btn-danger';
  const cells = listCols().map((c) => {
    const on = S.poolSort === c.k ? ' on' : '';
    if (c.k === 'price') return `<span class="lc c-price${on}${over ? ' red' : ''}">${money(p.price)}</span>`;
    const cls = c.k === 'form' ? formCls(form(p)) || 'blu' : LCLS[c.k] || '';
    return `<span class="lc ${cls}${on}">${c.f(p)}</span>`;
  }).join('');
  return `<div class="lrowp${slotOf(p.id) ? ' on' : ''}${p.injury === 'OUT' ? ' is-out' : ''}">
      <span class="lc-av">${jersey(p, 'sm')}</span>
      <span class="lc-name"><button class="pr-name" data-act="stats" data-id="${p.id}">${esc(p.name)}</button> ${injuryTag(p)}
        <span class="sub">${esc(slotsFor(p).join('/'))} · ${esc(where(p))}${tip(p) ? ' · ' + esc(tip(p)) : ''}</span></span>
      ${cells}
      <button class="btn ${st.cls} pr-btn" data-act="sign" data-id="${p.id}" ${st.off ? 'disabled' : ''}>${slotOf(p.id) ? 'ON TEAM' : st.label}</button>
    </div>`;
}

export function renderPool() {
  renderFillBar();
  renderControls();
  renderListHead();
  const list = filteredPool();
  const shown = list.slice(0, S.poolLimit);
  const hiddenOut = S.hideOut ? S.slate.players.filter((p) => p.injury === 'OUT').length : 0;
  $('#poolCount').textContent = `Showing ${shown.length} of ${list.length}` + (hiddenOut ? ` · ${hiddenOut} OUT hidden` : '');
  $('#moreBtn').hidden = shown.length >= list.length;
  const pool = $('#pool');
  pool.className = S.view === 'list' ? 'plist' : 'pool';
  if (!list.length) {
    pool.innerHTML = `<p class="muted" style="margin:0">No players match. Try clearing a filter${S.poolFits ? ' or turning off FITS MY CAP' : ''}.</p>`;
    return;
  }
  pool.innerHTML = shown.map(S.view === 'list' ? row : card).join('');
  fitNames(pool);
}

/* Called once after the slate loads: fills the game and sort menus. */
export function setupPoolControls() {
  const t = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : ' · ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
  $('#poolGame').innerHTML = `<option value="ALL">All games</option>` +
    (S.slate.games || []).map((g) => `<option value="${esc(g.game_id)}">${esc(g.away)} @ ${esc(g.home)}${t(g.tip_utc)}</option>`).join('');
  $('#poolSort').innerHTML = SORTS.map((s) => `<option value="${s.k}">Sort: ${s.l}</option>`).join('');
  const bands = benchOn() ? [...PRICE_BANDS, ['bench', `Fits bench (≤ ${money(benchBudget())})`]] : PRICE_BANDS;
  $('#poolPrice').innerHTML = bands.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
}
