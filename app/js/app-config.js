/* BIG BALLIN: the app's own tunable values (the pipeline's live in pipeline/config.py;
   the browser can't read that file). Change a number here, push, and it's live. */

/* Tab names shown in the app. The world board's may become 'WORLD HIGH SCORES'. */
export const LABELS = { locker: 'LOCKER ROOM', build: 'BUILD LINEUP', stats: 'PLAYERS', chat: 'CHAT', score: 'MY TEAM', world: 'TOP WORLD RANKINGS', worldShort: 'WORLD' };

/* League chat: the emoji players can react with (the database allows exactly these; supabase/schema.sql
   league_reactions), how many recent messages a league's chat loads, and the box's height. */
/* mode 'world' (Dec 8): one WORLD CHAT room in its own CHAT tab, and no chat on league pages. Switch to 'league'
   to bring back a chat per league (around 100 players). */
export const CHAT = { mode: 'world', emoji: ['🔥', '😂', '💀', '🧊', '👏', '🐐'], load: 100, maxLen: 300 };

/* Streak chips next to names on the boards: shown from this many nights in a row (🔥 HEATER, 🦾 IRON MAN).
   The achievements themselves are set in pipeline/config.py ACH_*. */
export const STREAKS = { heater: 2, ironman: 7 };

/* How many rows the World Rankings board shows (plus your own row if you're further down). */
export const WORLD_ROWS = 100;

/* Live games: how often the app checks for new points (the server sends them about every minute). */
export const LIVE_REFRESH_MS = 60000;

/* Sound: most are made in the browser (Web Audio); a few are short audio files in app/sounds/. */
export const SOUND = {
  volume: 0.35,          // default volume, 0–1 (each device can change it in the SOUND panel)
  master: 0.12,          // overall loudness at volume 1 (keeps even "full" volume gentle)
  cooldownMs: 3000,      // after a reward/alert sound, others wait this long (quick taps don't start it)
  style: 'classic',      // 'classic' (plain beeps) or 'fun' (slides, swish, echo, crowd) for every sound
  pick: {},              // per-sound override, e.g. { sign: 'fun', fanfare: 'fun' } (hear both at #soundtest)
  // Sounds that play an audio file instead (both classic and fun). Keep ?v=579acfa so phones fetch new versions.
  files: { cut: 'sounds/cut.mp3?v=579acfa', point: 'sounds/point.mp3?v=579acfa', heat: 'sounds/heat.mp3?v=579acfa',
    fire: 'sounds/fire.mp3?v=579acfa', insane: 'sounds/insane.mp3?v=579acfa', nightwin: 'sounds/nightwin.mp3?v=579acfa',
    // Announcer (ElevenLabs voice "BIG BALLIN Announcer"): signing callouts and the full-lineup shout
    signed: 'sounds/signed.mp3?v=579acfa', maxcontract: 'sounds/maxcontract.mp3?v=579acfa',
    capcrusher: 'sounds/capcrusher.mp3?v=579acfa', bigballin: 'sounds/bigballin.mp3?v=579acfa' },
  fileGain: 1.5,         // file loudness vs the made-in-browser sounds (raise if the files sound quieter)
};

/* Live shouts for a player in my lineup, each once a night: FP ≥ projection + over.
   The highest level reached on a check wins (one shout per check). */
export const HOT_LEVELS = [
  { over: 0, sound: 'heat', text: (n) => n + ' IS HEATING UP!' },
  { over: 10, sound: 'fire', text: (n) => n + ' IS ON FIRE!' },
  { over: 20, sound: 'insane', text: (n) => 'THIS IS INSANE! ' + n },
];

/* Pace: projected finish = FP so far ÷ minutes played × usual minutes (season average).
   Shown only after he's played this many minutes, so 1 minute of play doesn't project 150 FP. */
export const PACE_MIN_MINUTES = 4;

/* Site policies (Dec 3, 2026): app/privacy.html and app/terms.html.
   version = the date the current policies took effect; the sign-in form asks people to agree again when it changes.
   contact = the public contact email shown on the policy pages and in the account pop-up.
   TODO: still empty, waiting for the address from the owner. Until it's set the pages say "the BIG BALLIN admin". */
export const POLICY = { version: '2026-12-08', contact: '', minAge: 13, helpline: '1-800-GAMBLER' };
