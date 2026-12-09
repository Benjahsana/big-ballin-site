/* BIG BALLIN: "62% PICKED" (Dec 8). The share of a night's lineups that started a player, from SQL pick_rates()
   (only players whose game has tipped). Loaded on first use per night and refreshed every few minutes;
   pickTag() is called while drawing, so the boards and MY TEAM show it without their own loading code. */
import { S, ui } from './state.js?v=64d7807';
import { pickRates } from './cloud.js?v=64d7807';

const P = {};          // date → { at, rates: { player id → share 0..1 }, n }
const busy = {};
const AGE = 180000;    // refresh after 3 minutes (new tip-offs reveal more picks)

function load(date) {
  if (busy[date]) return;
  busy[date] = true;
  pickRates(date).then((rows) => {
    const rates = {};
    rows.forEach((r) => { if (r.lineups) rates[r.player_id] = r.picks / r.lineups; });
    P[date] = { at: Date.now(), rates, n: rows.length ? rows[0].lineups : 0 };
    ui.renderAll();
  }).catch(() => { P[date] = { at: Date.now(), rates: {}, n: 0 }; }).finally(() => { busy[date] = false; });
}

/* Share of lineups that picked him on the night being drawn (S.slate.date), or null. */
export function pickShare(pid) {
  const date = S.slate && S.slate.date;
  if (!date || !S.cloudOk) return null;
  const got = P[date];
  if (!got || Date.now() - got.at > AGE) load(date);
  if (!got || got.n < 2) return null;    // one lineup = 100%, which says nothing
  return got.rates[pid] != null ? got.rates[pid] : null;
}
export function pickTag(pid) {
  const v = pickShare(pid);
  return v == null ? '' : `<span class="pick-pct" title="Share of lineups that started him tonight">${Math.round(v * 100)}% PICKED</span>`;
}
