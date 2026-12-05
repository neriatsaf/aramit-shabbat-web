/* פשיטא: compact 720x720 branded share image card (HTML5 Canvas), loaded dynamically only when sharing */

const W = 720;
const H = 720;

const C = {
  bg: '#f2e9d8',
  border: '#d8c9b0',
  borderInner: '#e4d7be',
  title: '#5b2a17',
  muted: '#6b5340',
  gold: '#a6782a',
  pillBg: '#e7dac2',
  green: '#3E9B5F',
  yellow: '#D4A84F',
  grey: '#7A8394',
  clue: '#d8c9b0',
  clueStroke: '#c5b497',
  inner: '#b79b6c',
  flameOuter: '#c85a24',
  flameInner: '#e69f38'
};

const F_SERIF = '"Frank Ruhl Libre", "Noto Serif Hebrew", "David", serif';
const F_SANS = '"Assistant", "Noto Sans Hebrew", "Segoe UI", Arial, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}

function fmtMMSS(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
}

function drawPill(ctx, text, cx, cy, opts) {
  const o = opts || {};
  ctx.save();
  ctx.direction = o.dir || 'rtl';
  ctx.font = o.font || ('700 20px ' + F_SANS);
  const tw = ctx.measureText(text).width;
  const px = o.px || 18;
  const h = o.h || 34;
  const w = tw + px * 2 + (o.iconW || 0);
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fillStyle = o.bg || C.pillBg;
  ctx.fill();
  ctx.fillStyle = o.fg || C.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx - (o.iconW ? o.iconW / 2 : 0), cy + 1);
  ctx.restore();
  return w;
}

function drawFlame(ctx, cx, cy, size) {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - 12 * s, cy - 12 * s);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.bezierCurveTo(16.5, 7, 20, 10.5, 20, 15);
  ctx.bezierCurveTo(20, 19.4, 16.4, 22, 12, 22);
  ctx.bezierCurveTo(7.6, 22, 4, 19.4, 4, 15);
  ctx.bezierCurveTo(4, 11.8, 6.2, 9.2, 8.2, 7.2);
  ctx.bezierCurveTo(8, 9.2, 8.8, 10.6, 10, 11.2);
  ctx.bezierCurveTo(9.4, 8, 10.5, 4.5, 12, 2);
  ctx.closePath();
  ctx.fillStyle = C.flameOuter;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 10.5);
  ctx.bezierCurveTo(14.3, 13, 15.8, 14.8, 15.8, 17);
  ctx.bezierCurveTo(15.8, 19.1, 14.1, 20.4, 12, 20.4);
  ctx.bezierCurveTo(9.9, 20.4, 8.2, 19.1, 8.2, 17);
  ctx.bezierCurveTo(8.2, 14.8, 9.7, 13, 12, 10.5);
  ctx.closePath();
  ctx.fillStyle = C.flameInner;
  ctx.fill();
  ctx.restore();
}

function drawStreak(ctx, streak, cy) {
  if (!(streak >= 1)) return;
  const label = streak === 1 ? '1 יום ברצף' : streak + ' ימים ברצף';
  ctx.save();
  ctx.direction = 'rtl';
  ctx.font = '700 22px ' + F_SANS;
  const tw = ctx.measureText(label).width;
  const iconSize = 22;
  const gap = 8;
  const totalW = tw + gap + iconSize;
  const px = 20;
  const h = 38;
  roundRect(ctx, W / 2 - totalW / 2 - px, cy - h / 2, totalW + px * 2, h, h / 2);
  ctx.fillStyle = C.pillBg;
  ctx.fill();
  const rightEdge = W / 2 + totalW / 2;
  drawFlame(ctx, rightEdge - iconSize / 2, cy - 1, iconSize);
  ctx.fillStyle = C.title;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rightEdge - iconSize - gap, cy + 1);
  ctx.restore();
}

function drawWordleGrid(ctx, rows, topY, bottomY) {
  const list = Array.isArray(rows) ? rows.slice(0, 6) : [];
  const n = list.length;
  if (!n) return;
  const availH = bottomY - topY;
  const gap = n >= 6 ? 8 : 10;
  const tile = Math.min(54, Math.floor((availH - (n - 1) * gap) / n));
  const gridW = 5 * tile + 4 * gap;
  const gridH = n * tile + (n - 1) * gap;
  const x0 = Math.round((W - gridW) / 2);
  const y0 = Math.round(topY + (availH - gridH) / 2);
  const rad = Math.max(6, Math.round(tile * 0.16));
  const colorOf = v => (v === 'g' ? C.green : v === 'y' ? C.yellow : C.grey);

  for (let r = 0; r < n; r++) {
    const row = list[r] || [];
    for (let col = 0; col < 5; col++) {
      /* RTL: col 0 (first letter of Hebrew word) is on the right, col 4 on the left */
      const x = x0 + (4 - col) * (tile + gap);
      const y = y0 + r * (tile + gap);
      roundRect(ctx, x, y, tile, tile, rad);
      ctx.fillStyle = colorOf(row[col]);
      ctx.fill();
    }
  }
}

function drawCrosswordGrid(ctx, board, topY, bottomY) {
  if (!board || !board.R || !board.C || !Array.isArray(board.cells)) return;
  const R = board.R;
  const cols = board.C;
  const availH = bottomY - topY;
  const maxBox = Math.min(286, availH);
  const gap = 4;
  const cell = Math.max(8, Math.floor(Math.min((maxBox - (cols - 1) * gap) / cols, (maxBox - (R - 1) * gap) / R)));
  const gridW = cols * cell + (cols - 1) * gap;
  const gridH = R * cell + (R - 1) * gap;
  const x0 = Math.round((W - gridW) / 2);
  const y0 = Math.round(topY + (availH - gridH) / 2);
  const rad = Math.max(3, Math.round(cell * 0.18));

  for (let r = 0; r < R; r++) {
    for (let c = 0; c < cols; c++) {
      const kind = board.cells[r * cols + c];
      if (!kind) continue;
      /* RTL: col 0 is on the right, col C-1 on the left */
      const x = x0 + (cols - 1 - c) * (cell + gap);
      const y = y0 + r * (cell + gap);
      roundRect(ctx, x, y, cell, cell, rad);
      if (kind === 'L') {
        ctx.fillStyle = C.green;
        ctx.fill();
      } else if (kind === 'K') {
        ctx.fillStyle = C.clue;
        ctx.fill();
        ctx.strokeStyle = C.clueStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = C.inner;
        ctx.fill();
      }
    }
  }
}

async function waitFonts() {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.ready) return;
  try {
    await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
  } catch (e) { /* continue with fallback fonts */ }
}

async function renderShareCard(opts) {
  await waitFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  /* warm parchment background */
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  /* subtle outer and inner frame */
  roundRect(ctx, 22, 22, W - 44, H - 44, 24);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  roundRect(ctx, 30, 30, W - 60, H - 60, 18);
  ctx.strokeStyle = C.borderInner;
  ctx.lineWidth = 1;
  ctx.stroke();

  /* header: brand + challenge name and edition */
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.title;
  ctx.font = '900 48px ' + F_SERIF;
  ctx.fillText('פשיטא', W / 2, 92);

  const isWd = opts.type === 'wordle';
  let sub;
  if (isWd) {
    sub = opts.ed
      ? (opts.arch ? 'וורדל \u2066#' + opts.ed + '\u2069 (ארכיון)' : 'וורדל יומי \u2066#' + opts.ed + '\u2069')
      : 'וורדל יומי';
  } else {
    sub = opts.ed
      ? (opts.arch ? 'תשחץ \u2066#' + opts.ed + '\u2069 (ארכיון)' : 'התשחץ היומי \u2066#' + opts.ed + '\u2069')
      : 'תשחץ מסכת שבת';
  }
  ctx.fillStyle = C.muted;
  ctx.font = '700 25px ' + F_SANS;
  ctx.fillText(sub, W / 2, 134);

  /* header divider */
  ctx.beginPath();
  ctx.moveTo(76, 156);
  ctx.lineTo(W - 76, 156);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  /* hero metric + optional hint badge */
  const hasStreak = !opts.arch && opts.streak >= 1;
  const gridBottom = hasStreak ? 556 : 604;
  let gridTop = 258;

  if (isWd) {
    const score = (opts.won ? String(opts.tries) : 'X') + '/6';
    ctx.save();
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.title;
    ctx.font = '900 60px ' + F_SERIF;
    ctx.fillText(score, W / 2, 224);
    ctx.restore();

    if (opts.hint) {
      drawPill(ctx, 'עם רמז', W / 2, 254, { fg: C.gold, font: '700 18px ' + F_SANS, h: 30, px: 16 });
      gridTop = 282;
    }
    drawWordleGrid(ctx, opts.rows, gridTop, gridBottom);
  } else {
    const timeStr = fmtMMSS(opts.secs);
    ctx.save();
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.title;
    ctx.font = '900 60px ' + F_SERIF;
    ctx.fillText(timeStr, W / 2, 224);
    ctx.restore();

    if (opts.hints > 0) {
      const hTxt = opts.hints === 1 ? 'רמז אחד' : opts.hints + ' רמזים';
      drawPill(ctx, hTxt, W / 2, 254, { fg: C.gold, font: '700 18px ' + F_SANS, h: 30, px: 16 });
      gridTop = 282;
    }
    drawCrosswordGrid(ctx, opts.board, gridTop, gridBottom);
  }

  /* streak line */
  if (hasStreak) drawStreak(ctx, opts.streak, 588);

  /* footer divider */
  ctx.beginPath();
  ctx.moveTo(76, 626);
  ctx.lineTo(W - 76, 626);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  /* clean footer: Hebrew subtitle on right, domain on left */
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.muted;
  ctx.font = '600 20px ' + F_SANS;
  ctx.fillText('הארמית של מסכת שבת', W - 76, 658);
  ctx.restore();

  ctx.save();
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.title;
  ctx.font = '700 20px ' + F_SANS;
  ctx.fillText('pshita.tsafrir.com', 76, 658);
  ctx.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('canvas toBlob failed'));
    }, 'image/png');
  });
}

async function shareCard(opts, hooks) {
  const h = hooks || {};
  const game = opts.type === 'wordle' ? 'wordle' : 'crossword';
  const blob = await renderShareCard(opts);
  const name = 'pshita-' + game + (opts.ed ? '-' + opts.ed : '') + '.png';
  const title = opts.type === 'wordle'
    ? 'פשיטא | וורדל יומי' + (opts.ed ? ' #' + opts.ed : '')
    : 'פשיטא | התשחץ היומי' + (opts.ed ? ' #' + opts.ed : '');
  /* the link opens the same game at once (1.18.2): ?wordle or ?xw */
  const shareText = 'פשיטא | ' + (h.url || 'https://pshita.tsafrir.com/' + (game === 'wordle' ? '?wordle' : '?xw'));
  const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;

  /* mobile / browsers supporting Web Share with files */
  if (file && navigator.share && navigator.canShare) {
    let can = false;
    try { can = !!navigator.canShare({ files: [file] }); } catch (e) { can = false; }
    if (can) {
      try {
        await navigator.share({ files: [file], title, text: shareText });
        if (h.track) h.track('share_result', { game, format: 'image' });
        return 'share';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'abort';
        /* fall through to clipboard / download */
      }
    }
  }

  /* desktop / browsers supporting clipboard image write */
  if (navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      if (h.track) h.track('share_result', { game, format: 'image' });
      if (h.toast) h.toast('התמונה הועתקה, אפשר להדביק בוואטסאפ');
      return 'clipboard';
    } catch (e) { /* fall through to download */ }
  }

  /* automatic PNG download fallback */
  const a = document.createElement('a');
  const href = URL.createObjectURL(blob);
  a.href = href;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 5000);
  if (h.track) h.track('share_result', { game, format: 'image' });
  if (h.toast) h.toast('התמונה נשמרה, אפשר לשלוח בוואטסאפ');
  return 'download';
}

export { renderShareCard, shareCard };
