/* BIG BALLIN: Supabase: accounts, saved lineups, leagues, leaderboards, live points.
   Everything here is optional: with no project set in cloud-config.js (or if Supabase
   can't be reached) the app plays locally exactly as before. */
import { S } from './state.js?v=cc433b1';
import { POS } from './util.js?v=cc433b1';
import { SUPABASE_URL, SUPABASE_KEY } from './cloud-config.js?v=cc433b1';

export const CLOUD = !!(SUPABASE_URL && SUPABASE_KEY);
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.115.0/+esm';
let sb = null;

export const signedIn = () => !!(S.user && S.profile);

/* Start the client, pick up a session (including one arriving from a sign-in link). */
export async function initCloud(onChange) {
  if (!CLOUD) return;
  try {
    const { createClient } = await import(LIB);
    sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
    });
    const { data } = await sb.auth.getSession();
    S.user = data.session ? data.session.user : null;
    if (S.user) await loadProfile();
    sb.auth.onAuthStateChange((_ev, session) => {
      const was = S.user ? S.user.id : null;
      S.user = session ? session.user : null;
      // Don't call Supabase inside this callback (it can deadlock); do it right after.
      if ((S.user ? S.user.id : null) !== was) setTimeout(async () => { S.profile = null; if (S.user) await loadProfile(); onChange(); }, 0);
    });
    S.cloudOk = true;
  } catch (e) {
    S.cloudOk = false;   // offline or CDN blocked: local play only
  } finally { S.cloudReady = true; }
}

/* Database error → short arcade callout + plain sentence. The database's own rules
   start their messages with a tag (LOCKED:, OVER CAP:, ...), see supabase/schema.sql. */
export function friendly(err) {
  const msg = (err && (err.message || err.error_description || String(err))) || 'Something went wrong';
  const m = msg.match(/^([A-Z][A-Z ]+):\s*(.*)$/);
  if (m) return { title: m[1] + '!', text: m[2] };
  if (/duplicate key.*profiles_name/i.test(msg)) return { title: 'NAME TAKEN!', text: 'Someone already has that name. Try another.' };
  if (/rate limit|too many/i.test(msg)) return { title: 'SLOW DOWN!', text: 'Too many tries. Wait a minute and try again.' };
  if (/failed to fetch|network/i.test(msg)) return { title: 'OFFLINE!', text: 'Couldn’t reach the server. Your lineup is saved on this device.' };
  return { title: 'OOPS!', text: msg };
}

/* ---------- Sign-in ---------- */
export async function sendLink(email) {
  const redirect = location.origin + location.pathname;
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect, shouldCreateUser: true } });
  if (error) throw error;
}
export async function verifyCode(email, token) {
  const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}
export async function signOut() { if (sb) await sb.auth.signOut(); S.user = null; S.profile = null; }

/* The signed-in player's name and avatar. A failed request (common when a home-screen app on iPhone
   opens before its connection is back) must not look like "no account yet": try 3 times, then fall back to
   the copy kept on this device, and if there is none, S.profileUnknown says to try again later
   (main.js retries when the page comes back into view) instead of asking for a name. */
const profKey = (id) => 'bb-profile-' + id;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export async function loadProfile() {
  const uid = S.user.id;
  for (let i = 0; i < 3; i++) {
    let q = sb.from('profiles').select('display_name,avatar,look').eq('id', uid);
    if (window.AbortSignal && AbortSignal.timeout) q = q.abortSignal(AbortSignal.timeout(6000));   // a stalled connection gives up
    const { data, error } = await q.maybeSingle();
    if (!error) {
      S.profile = data || null; S.profileUnknown = false;
      try { if (data) localStorage.setItem(profKey(uid), JSON.stringify(data)); } catch (e) { /* private mode */ }
      return;
    }
    await pause(700 * (i + 1));
  }
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem(profKey(uid))); } catch (e) { /* none */ }
  S.profile = kept || null;
  S.profileUnknown = !kept;
}
/* look: a new player's starting avatar (a preset); null keeps the one they have. */
export async function saveProfile(name, look) {
  const row = { id: S.user.id, display_name: name.trim() };
  if (look) row.look = look;
  const { error } = await sb.from('profiles').upsert(row);
  if (error) throw error;
  S.profile = { ...(S.profile || { avatar: 0 }), display_name: row.display_name, ...(look ? { look } : {}) };
  S.profileUnknown = false;
  try { localStorage.setItem(profKey(row.id), JSON.stringify(S.profile)); } catch (e) { /* private mode */ }
}

/* ---------- Lineups ---------- */
const COLS = { PG: 'pg', SG: 'sg', SF: 'sf', PF: 'pf', C: 'c', BN: 'bn' };

export async function loadLineup(date) {
  const { data, error } = await sb.from('lineups').select('pg,sg,sf,pf,c,bn,spent,final_score').eq('slate_date', date).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const lu = {};
  Object.keys(COLS).forEach((pos) => { lu[pos] = data[COLS[pos]] ?? null; });
  return lu;
}

/* Saves run one at a time, in order, so quick sign/cut taps can't race each other. */
let chain = Promise.resolve();
export function pushLineup(date, lineup) {
  const row = { user_id: S.user.id, slate_date: date };
  Object.keys(COLS).forEach((pos) => { row[COLS[pos]] = lineup[pos] ?? null; });
  const run = chain.then(async () => {
    const { error } = await sb.from('lineups').upsert(row, { onConflict: 'user_id,slate_date' });
    if (error) throw error;
  });
  chain = run.catch(() => {});
  return run;
}

/* ---------- Leagues ---------- */
export async function myLeagues() {
  const [lg, me] = await Promise.all([sb.from('leagues').select('id,name,code,owner').order('name'),
    sb.from('league_members').select('league_id,co_owner').eq('user_id', S.user.id)]);
  if (lg.error) throw lg.error;
  const co = new Set(((me.data) || []).filter((m) => m.co_owner).map((m) => m.league_id));
  return (lg.data || []).map((l) => ({ ...l, co_owner: co.has(l.id) }));
}
export async function createLeague(name) {
  const { data, error } = await sb.rpc('create_league', { p_name: name });
  if (error) throw error;
  return data;
}
export async function joinLeague(code) {
  const { data, error } = await sb.rpc('join_league', { p_code: code });
  if (error) throw error;
  return data;
}
export async function leaveLeague(id) {
  const { error } = await sb.rpc('leave_league', { p_league: id });
  if (error) throw error;
}

/* Every league (public list: names, member counts, tonight's leader; no invite codes). */
export async function leagueList(date) {
  const { data, error } = await sb.rpc('league_list', { p_date: date });
  if (error) throw error;
  return data || [];
}

/* ---------- Leaderboards ---------- */
export async function leaderboard(period, date, league) {
  const { data, error } = await sb.rpc('leaderboard', { p_period: period, p_date: date, p_league: league || null });
  if (error) throw error;
  return data || [];
}
export async function nightLineups(date, league) {
  const { data, error } = await sb.rpc('night_lineups', { p_date: date, p_league: league || null });
  if (error) throw error;
  return data || [];
}

/* The latest slate date before this one (last night), from the public slates table. */
export async function prevSlateDate(before) {
  const { data, error } = await sb.from('slates').select('slate_date').lt('slate_date', before).order('slate_date', { ascending: false }).limit(1);
  if (error) throw error;
  return data && data[0] ? data[0].slate_date : null;
}

/* ---------- Live points (written by the server's live job about every minute) ---------- */
export async function liveFeed(date) {
  const { data, error } = await sb.from('live_feed').select('data,updated_at').eq('slate_date', date).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const f = data.data, keys = f.keys || ['fp', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fg3m', 'min'];
  const p = {};
  Object.entries(f.p || {}).forEach(([id, arr]) => { const o = {}; keys.forEach((k, i) => { o[k] = arr[i]; }); p[id] = o; });
  return { at: f.at || data.updated_at, games: f.games || {}, p };
}

/* My season world rank after the latest scored night, and the night before (for ▲/▼). */
export async function myWorldRank() {
  const { data, error } = await sb.rpc('my_world_rank');
  if (error) throw error;
  return (data && data[0]) || null;
}

/* My own badges (for the fanfare the first time I see a new one). */
export async function myBadges() {
  const { data, error } = await sb.from('badges').select('id,kind,period,league_id').eq('user_id', S.user.id).order('id');
  if (error) throw error;
  return data || [];
}

/* Most recent badge of each kind for a league, or the world (league null). Records (Nov 21) come
   from their own query: out.record (league) / out.w_record (world; on a league page too) = the
   highest record badge, i.e. the record now, with every holder if tied. */
export async function latestWinners(league) {
  let q = sb.from('badges').select('kind,period,score,user_id,profiles(display_name)')
    .not('kind', 'in', '(record,w_record)').order('period', { ascending: false }).limit(40);
  q = league ? q.eq('league_id', league) : q.is('league_id', null);
  let r = sb.from('badges').select('kind,period,score,user_id,profiles(display_name,avatar)')
    .in('kind', ['record', 'w_record']).order('score', { ascending: false }).limit(20);
  r = league ? r.or(`league_id.eq.${league},league_id.is.null`) : r.is('league_id', null);
  const [{ data, error }, rec] = await Promise.all([q, r]);
  if (error) throw error;
  const out = {};
  ((rec && rec.data) || []).forEach((b) => {
    const cur = out[b.kind];
    if (cur && Number(cur.score) !== Number(b.score)) return;
    if (!cur) out[b.kind] = { period: b.period, score: b.score, names: [], ids: [], avatars: [] };
    out[b.kind].names.push(b.profiles ? b.profiles.display_name : '?');
    out[b.kind].ids.push(b.user_id);
    out[b.kind].avatars.push(b.profiles ? b.profiles.avatar : 0);
  });
  (data || []).forEach((b) => {
    const cur = out[b.kind];
    if (!cur || cur.period === b.period) {
      if (!cur) out[b.kind] = { period: b.period, score: b.score, names: [], ids: [] };
      out[b.kind].names.push(b.profiles ? b.profiles.display_name : '?');
      out[b.kind].ids.push(b.user_id);
    }
  });
  return out;
}

/* ---------- League chat (Nov 18): messages, reactions, instant updates ---------- */
const MSG_COLS = 'id,league_id,user_id,kind,body,created_at,profiles(display_name,avatar)';
/* World chat (Dec 8): the room id 'world' means the world_messages / world_reactions tables; its rows get
   league_id 'world' here so render-chat.js treats it like any other room. */
const W_COLS = 'id,user_id,kind,body,created_at,profiles(display_name,avatar)';
const asWorld = (m) => (m ? { ...m, league_id: 'world' } : m);
export async function chatLoad(league, limit) {
  const q = league === 'world' ? sb.from('world_messages').select(W_COLS).eq('kind', 'chat') : sb.from('league_messages').select(MSG_COLS).eq('league_id', league);
  const { data, error } = await q.order('id', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data || []).reverse().map((m) => (league === 'world' ? asWorld(m) : m));
}
export async function chatPost(league, body) {
  const { data, error } = league === 'world' ? await sb.rpc('post_world', { p_body: body })
    : await sb.rpc('post_message', { p_league: league, p_body: body });
  if (error) throw error;
  return league === 'world' ? asWorld(data) : data;
}
export async function chatDelete(id, league) {
  const { error } = await sb.rpc(league === 'world' ? 'delete_world' : 'delete_message', { p_id: id });
  if (error) throw error;
}
export async function react(league, target, emoji) {
  const { data, error } = league === 'world' ? await sb.rpc('react_world', { p_target: target, p_emoji: emoji })
    : await sb.rpc('react', { p_league: league, p_target: target, p_emoji: emoji });
  if (error) throw error;
  return data;
}
/* World chat moderators (chat_admins, set in the SQL Editor): delete any message, mute a player. */
export async function chatAdmin() {
  const { data, error } = await sb.rpc('chat_admin');
  if (error) throw error;
  return !!data;
}
export async function muteWorld(user, hours) {
  const { error } = await sb.rpc('mute_world', { p_user: user, p_hours: hours });
  if (error) throw error;
}
/* Reactions in a league on these messages ('m<id>') and on every team's night on these dates ('n<date>:<user>'). */
export async function reactionsLoad(league, msgTargets, dates) {
  if (league === 'world') {
    if (!msgTargets.length) return [];
    const { data, error } = await sb.from('world_reactions').select('target,user_id,emoji').in('target', msgTargets);
    if (error) throw error;
    return data || [];
  }
  const ors = [...(msgTargets.length ? [`target.in.(${msgTargets.join(',')})`] : []), ...dates.map((d) => `target.like.n${d}:*`)];
  if (!ors.length) return [];
  const { data, error } = await sb.from('league_reactions').select('target,user_id,emoji').eq('league_id', league).or(ors.join(','));
  if (error) throw error;
  return data || [];
}
export async function chatLatest() {
  const [lg, w] = await Promise.all([sb.rpc('chat_latest'), sb.from('world_messages').select('id,user_id').eq('kind', 'chat').order('id', { ascending: false }).limit(1)]);
  if (lg.error) throw lg.error;
  const out = lg.data || [];
  if (!w.error && w.data && w.data[0]) out.push({ league_id: 'world', last_id: w.data[0].id, last_user: w.data[0].user_id });
  return out;
}
export async function profileOf(id) {
  const { data } = await sb.from('profiles').select('display_name,avatar,look').eq('id', id).maybeSingle();
  return data || null;
}
/* One Realtime channel for every league I'm in (the database's read rules filter what arrives).
   on(table, event, newRow, oldRow). Returns a stop function. */
let chan = null;
export function chatSubscribe(on) {
  chatUnsubscribe();
  if (!sb || !S.user) return;
  chan = sb.channel('bb-chat-' + S.user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'league_messages' }, (p) => on('m', p.eventType, p.new, p.old))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'league_reactions' }, (p) => on('r', p.eventType, p.new, p.old))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'world_messages' }, (p) => on('m', p.eventType, asWorld(p.new), p.old))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'world_reactions' }, (p) => on('r', p.eventType, asWorld(p.new), asWorld(p.old)))
    .subscribe();
}
export function chatUnsubscribe() { if (chan && sb) sb.removeChannel(chan); chan = null; }

/* Pick rates (Dec 8): share of the night's lineups that started each tipped player. Public. */
export async function pickRates(date) {
  const { data, error } = await sb.rpc('pick_rates', { p_date: date });
  if (error) throw error;
  return data || [];
}

/* ---------- Achievements and streaks (Nov 18; awarded by the score job) ---------- */
export async function myAchievements() {
  const { data, error } = await sb.from('achievements').select('id,kind,slate_date,value,detail').eq('user_id', S.user.id).order('id');
  if (error) throw error;
  return data || [];
}
export async function streaksAll() {
  const { data, error } = await sb.from('streaks').select('user_id,heater,ironman').or('heater.gt.0,ironman.gt.0');
  if (error) throw error;
  return data || [];
}

/* ---------- League management (Nov 19): owner and co-commissioners ---------- */
async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw error;
  return data;
}
export const leagueRoster = (lg) => rpc('league_roster', { p_league: lg }).then((d) => d || []);
export const removeMember = (lg, user) => rpc('remove_member', { p_league: lg, p_user: user });
export const newLeagueCode = (lg) => rpc('new_league_code', { p_league: lg });
export const renameLeague = (lg, name) => rpc('rename_league', { p_league: lg, p_name: name });
export const setCoOwner = (lg, user, on) => rpc('set_co_owner', { p_league: lg, p_user: user, p_on: on });
export const handOffLeague = (lg, user) => rpc('hand_off_league', { p_league: lg, p_user: user });
export const deleteLeague = (lg) => rpc('delete_league', { p_league: lg });

/* ---------- Avatars (Nov 29): everyone's look, titles held, my earned auras, trophy case ---------- */
export async function swagAll() {
  const [l, n] = await Promise.all([sb.from('profiles').select('id,look').not('look', 'is', null),
    sb.from('swag_now').select('user_id,item,since,detail')]);
  if (l.error) throw l.error;
  if (n.error) throw n.error;
  return { looks: l.data || [], now: n.data || [] };
}
/* My earned auras (the database only shows each player their own). */
export async function myAuras() {
  const { data, error } = await sb.from('user_unlocks').select('aura_id,unlocked_at,source');
  if (error) throw error;
  return data || [];
}
/* Save my avatar. The database checks every part and that the aura was earned (BAD AVATAR / LOCKED AURA). */
export async function saveLook(look) {
  const { error } = await sb.from('profiles').update({ look }).eq('id', S.user.id);
  if (error) throw error;
  S.profile = { ...S.profile, look };
  try { localStorage.setItem(profKey(S.user.id), JSON.stringify(S.profile)); } catch (e) { /* private mode */ }
}
/* Someone's locker room: their trophies (every badge) and achievements. */
export async function lockerOf(uid) {
  const [p, b, a] = await Promise.all([
    sb.from('profiles').select('display_name,avatar,look').eq('id', uid).maybeSingle(),
    sb.from('badges').select('kind,period,score,league_id').eq('user_id', uid).order('period', { ascending: false }),
    sb.from('achievements').select('id,kind,slate_date,value,detail').eq('user_id', uid).order('id')]);
  if (b.error) throw b.error;
  return { profile: p.data, badges: b.data || [], ach: a.data || [] };
}

/* ---------- Super admins (Dec 12) ----------
   The database decides every power (supabase/schema.sql "Super admin role"); these only call it. */
const one = async (q) => { const { data, error } = await q; if (error) throw error; return data; };
/* Public reads that don't need the Supabase library, so they can start with the slate (before sign-in). */
async function restGet(path) {
  if (!CLOUD) return null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
export async function spriteOverrides() {
  const rows = await restGet('sprite_overrides?select=player_id,look');
  return Object.fromEntries((rows || []).map((r) => [r.player_id, r.look]));
}
export async function activeAnnouncement() {
  const now = new Date().toISOString();
  const rows = await restGet(`announcements?select=id,body,ends_at&starts_at=lte.${encodeURIComponent(now)}&or=(ends_at.is.null,ends_at.gt.${encodeURIComponent(now)})&order=id.desc&limit=1`);
  return (rows && rows[0]) || null;
}
export const isSuperAdmin = async () => !!(sb && S.user && await one(sb.rpc('is_super_admin')));
export async function myBan() { if (!sb || !S.user) return null; const d = await one(sb.rpc('my_ban')); return (d && d[0]) || null; }
export const adminPlayers = (q) => one(sb.rpc('admin_players', { p_q: q || '' }));
export const banPlayer = (user, reason, hours) => one(sb.rpc('ban_player', { p_user: user, p_reason: reason || '', p_hours: hours || null }));
export const unbanPlayer = (user) => one(sb.rpc('unban_player', { p_user: user }));
export const postAnnouncement = (body, hours) => one(sb.rpc('post_announcement', { p_body: body, p_hours: hours || null }));
export const endAnnouncement = (id) => one(sb.rpc('end_announcement', { p_id: id }));
export const recentAnnouncements = () => one(sb.from('announcements').select('id,body,starts_at,ends_at').order('id', { ascending: false }).limit(10));
export const adminLog = () => one(sb.from('admin_log').select('id,action,target,details,at,profiles(display_name)').order('id', { ascending: false }).limit(60));
export const saveSprite = (id, name, look) => one(sb.rpc('save_sprite', { p_player: id, p_name: name, p_look: look }));
export const resetSprite = (id) => one(sb.rpc('reset_sprite', { p_player: id }));
