/* BIG BALLIN: SHARE MY NIGHT (Dec 8). Draws a 1080×1350 picture of my night (score, cap bonus, rank, my five
   with their pixel faces and points) and opens the phone's share sheet, or downloads the PNG on a computer.
   The numbers are collected by render-score.js while it draws MY TEAM (shareData), so they always match it. */
import { flash } from './util.js?v=948df7b';

const W = 1080, H = 1350;
const C = { bg: '#0B0B12', panel: '#151525', line: '#2E2E4D', text: '#F4F1E8', muted: '#A9A7C2', yel: '#FFD23F', red: '#FF4A3D', blu: '#3D8BFF', grn: '#3DDC84' };

const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

function fitText(ctx, text, font, size, maxW) {
  let s = size;
  do { ctx.font = `${s}px ${font}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 12);
}

/* Exported so the picture can be previewed without sharing it. */
export async function draw(d) {
  await document.fonts.ready;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.imageSmoothingEnabled = false;
  // Background: dark sky with the arcade grid at the bottom.
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1A0B2E'); g.addColorStop(0.55, C.bg); g.addColorStop(1, '#0B0820');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(155, 92, 255, 0.35)'; x.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const y = 1150 + i * i * 4; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
  for (let i = -8; i <= 8; i++) { x.beginPath(); x.moveTo(W / 2 + i * 30, 1150); x.lineTo(W / 2 + i * 160, H); x.stroke(); }

  // Logo with the red/blue drop shadows.
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = "120px 'Bungee'";
  [[12, C.blu], [6, C.red], [0, C.yel]].forEach(([o, col]) => { x.fillStyle = col; x.fillText('BIG BALLIN', W / 2 + o, 165 + o); });
  x.font = "26px 'Press Start 2P'"; x.fillStyle = C.muted;
  x.fillText(d.label, W / 2, 230);

  // Score.
  x.font = "190px 'Bungee'"; x.fillStyle = C.yel;
  x.fillText(d.final, W / 2, 440);
  x.font = "34px 'Barlow Condensed', sans-serif"; x.fillStyle = C.text;
  x.fillText(`${d.raw} FP × ${String(d.bonus).replace(/^×/, '')} CAP BONUS`, W / 2, 495);
  if (d.rank) { x.font = "30px 'Press Start 2P'"; x.fillStyle = C.blu; x.fillText(d.rank, W / 2, 560); }

  // My five (plus the 6th man if he subbed in).
  const rows = d.players.slice(0, 6);
  const top = 610, rh = rows.length > 5 ? 96 : 114;
  const pics = await Promise.all(rows.map((p) => (p.pic ? img(p.pic) : null)));
  rows.forEach((p, i) => {
    const y = top + i * rh;
    x.fillStyle = C.panel; x.strokeStyle = p.hot ? C.red : C.line; x.lineWidth = 4;
    x.beginPath(); x.roundRect(80, y, W - 160, rh - 14, 14); x.fill(); x.stroke();
    if (pics[i]) x.drawImage(pics[i], 96, y + 7, rh - 28, rh - 28);
    x.textAlign = 'left';
    x.font = "22px 'Press Start 2P'"; x.fillStyle = C.muted;
    x.fillText(p.pos, 96 + rh - 14, y + (rh - 14) / 2 + 10);
    x.fillStyle = C.text;
    fitText(x, p.name.toUpperCase(), "'Bungee'", 38, 470);
    x.fillText(p.name.toUpperCase(), 96 + rh + 72, y + (rh - 14) / 2 + 14);
    x.textAlign = 'right';
    x.font = "46px 'Bungee'"; x.fillStyle = p.hot ? C.red : C.yel;
    x.fillText(p.fp, W - 104, y + (rh - 14) / 2 + 17);
  });

  x.textAlign = 'center';
  x.font = "30px 'Barlow Condensed', sans-serif"; x.fillStyle = C.text;
  x.fillText('Free daily fantasy basketball · no money, ever', W / 2, H - 92);
  x.font = "26px 'Press Start 2P'"; x.fillStyle = C.yel;
  x.fillText(location.host.toUpperCase() || 'BIGBALLIN.APP', W / 2, H - 42);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

export async function shareNight(d) {
  if (!d) return;
  flash('MAKING IT…', '#FFD23F', '#3D8BFF');
  try {
    const blob = await draw(d);
    const file = new File([blob], `big-ballin-${d.date}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: `I put up ${d.final} on BIG BALLIN. Beat that: ${location.origin}${location.pathname}` });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      flash('SAVED!', '#FFD23F', '#3D8BFF');
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;   // closed the share sheet
    console.warn('BIG BALLIN share:', e);
    flash('COULDN’T MAKE IT', '#FF4A3D', '#3D8BFF');
  }
}
