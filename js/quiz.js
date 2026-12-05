/* פשיטא: the quiz tab: the quiz on words and concepts, and the content quiz on the course of the sugyot */
import './dict.js';   /* first: keeps the modules running in order */
import { $, CN, D, pickBtn, pickPereks, pickSheet, pkText, PEREKS, S, SC, ST, afterHtml, bindScope, bindSeg, dafName, dafNum, dpRangeBind, dpRangeHtml, esc, isDue, lazyHas, makeCQuestion, makeQuestion, need, noteAnswer, optionsHtml, ordPk, pid, pkOf, promptHtml, qCard, sample, save, saveSc, scopeHtml, scopeItems, shuffle, toast, track } from './state.js';
import { doneButtons, reviewHtml } from './learn.js';
import { pickFresh, pushRecent, quizTally } from './core.js';
import { drillOn } from './dict.js';
import { closeSheet, sheetOpen } from './settings.js';
import { R, goBack, nav } from './main.js';

/* ---------- quiz ---------- */
ST.quiz = null;
const quizCfg = { len: 10, mode: 'lex' };
/* in a choice by chapters or by pages, wrong answers for a concept come from the chosen part first, and a small part is completed from the rest of the glossary.
   For a word the wrong answers always come from the whole deck: that is what makes a look-alike a look-alike */
function narrowed() { return (SC.by === 'perek' && SC.pereks.length > 0) || SC.by === 'daf'; }
/* the store the quiz asks (1.18): its own choice, S.settings.qkind (words or concepts), apart from SC.kind of the learning
   screen, which the quiz never changes. Before a first choice it follows the learning screen (both = words) */
function qkind() {
  const k = S.settings.qkind;
  if (k === 'concepts' && CN.length) return 'concepts';
  if (k === 'words') return 'words';
  return SC.kind === 'concepts' && CN.length ? 'concepts' : 'words';
}
function makeQ(e, tough, cpool) { return e.cn ? makeCQuestion(e, tough, cpool) : makeQuestion(e, tough); }
function startQuiz(items, extra) {
  const cpool = narrowed() && !(extra && extra.daily) ? items.filter(e => e.cn) : null;
  ST.quiz = Object.assign({ kind: qkind(), qs: items.map(e => makeQ(e, false, cpool && cpool.length ? cpool : null)), pos: 0, right: 0, wrong: [], stage: 'ask', picked: null }, extra || {});
  nav('quiz', 'run', R.tab === 'quiz' && R.sub === 'done');
}
/* no levels anywhere (24.11.2026). From the whole store the quiz asks only the chosen store (the common words);
   the rare words of the expanded store come only with a choice by chapters or pages */
function quizItems() { const all = scopeItems(qkind()); return SC.by === 'all' ? all.filter(e => e.cn || !e.ext) : all; }
/* the title of the setup, with the best result beside it (a quiet pill), so the start button stays high on a phone */
function headHtml(b) { return '<div class="qhead"><h2>חידון אמריקאי</h2>' + (b ? '<span class="qbest" title="התוצאה הטובה ביותר שלך">שיא ' + b + '%</span>' : '') + '</div>'; }
function lenCard(n, noun) {
  return qCard('שאלות', '<div class="seg" id="qlen">' + [10, 20, 40].map(k => '<button data-v="' + k + '" aria-pressed="' + (quizCfg.len === k) + '">' + k + '</button>').join('') + '</div>' +
    (n && n < quizCfg.len ? '<p class="small muted">בבחירה הזו יש ' + noun(n) + ', וזה יהיה אורך החידון.</p>' : ''), 'qlencard');
}
function renderQuizSetup() {
  if (quizCfg.mode === 'content' && !lazyHas(['content'])) {
    const v = ST.view; v.innerHTML = '<p class="loading">טוען...</p>';
    need(['content']).then(() => { if (R.tab === 'quiz' && !R.sub) { const k = ST.view; ST.view = v; try { renderQuizSetup(); } finally { ST.view = k; } } }, () => { v.innerHTML = '<p class="loading">לא הצלחתי לטעון את הנתונים. בדקו את החיבור לרשת ונסו שוב.</p>'; });
    return;
  }
  if (quizCfg.mode === 'content' && CT.length) return renderTQSetup();
  const kind = qkind();
  /* "by topic" belongs to concepts: with words the choice goes back to everything (the store of the learning screen stays) */
  if (SC.by === 'topic' && kind !== 'concepts') { SC.by = 'all'; saveSc(); }
  const src = quizItems(), n = src.length, key = { words: 'quiz-', concepts: 'cquiz-', both: 'mquiz-' }[kind] + 'mid', b = S.best[key];
  const few = narrowed() && kind !== 'words' && src.filter(e => e.cn).length < 4 && src.some(e => e.cn);
  ST.view.innerHTML = '<div class="qsetup">' + headHtml(b) + qCard('', modeSeg() + scopeHtml(true, true, kind) +
    (few ? '<p class="small muted">פחות מארבעה מושגים: תשובות שגויות יושלמו משאר המילון.</p>' : ''), 'qmain') +
    lenCard(n, k => k + ' ערכים') +
    '<button class="btn wide" id="qstart"' + (n ? '' : ' disabled') + '>' + (n ? 'התחלת החידון' : 'אין ערכים בבחירה הזו') + '</button></div>';
  bindMode(); bindScope(renderQuizSetup, kind);
  bindSeg('qlen', v => { quizCfg.len = +v; renderQuizSetup(); });
  const len = quizCfg.len;
  const go = () => { const items = quizItems(); if (!items.length) { toast('אין ערכים בבחירה הזו'); return; } startQuiz(sample(items, Math.min(len, items.length)), { bestKey: key, again: go }); };
  $('qstart').onclick = go;
}
/* the short daily round that the reminder opens: ten entries, mistakes first, then what is due, then what was learned, then anything */
function startDaily() {
  const all = D.concat(CN), take = [], seen = new Set();
  const add = list => { for (const e of shuffle(list)) { if (take.length >= 10) return; if (!seen.has(e)) { seen.add(e); take.push(e); } } };
  add(all.filter(e => S.miss[pid(e)])); add(all.filter(isDue)); add(all.filter(e => S.prog[pid(e)])); add(all);
  if (sheetOpen && S.onboarded) closeSheet();
  startQuiz(shuffle(take), { kind: 'both', daily: true, again: startDaily });
}
/* the top of a question: where in the round, the right answers so far and the run of right answers in a row (from two) */
function liveHtml(z) {
  return '<span class="qlive" id="qlive" aria-live="polite"><b class="qok" title="תשובות נכונות">✓ ' + (z.right || 0) + '</b>' +
    ((z.streak || 0) >= 2 ? '<b class="qfire" title="ברצף">🔥 ' + z.streak + '</b>' : '') + '</span>';
}
function topHtml(z, pre) {
  return '<div class="row between qtop"><span class="small muted">' + (pre || '') + 'שאלה ' + (z.pos + 1) + ' מתוך ' + z.qs.length + '</span>' + liveHtml(z) + '<button class="link" id="quit">סיום</button></div>' +
    '<div class="progress"><i style="width:' + Math.round(z.pos / z.qs.length * 100) + '%"></i></div>';
}
function renderQuiz() {
  const z = ST.quiz, q = z.qs[z.pos];
  if (!q) { finishQuiz(); return; }
  if (q.ct) { renderTQ(); return; }
  const shown = z.stage === 'shown';
  ST.view.innerHTML = topHtml(z, z.daily ? 'חזרה יומית, ' : '') +
    '<section class="card">' + promptHtml(q) + optionsHtml(q, shown, z.picked) +
    (shown ? afterHtml(q.e) + '<button class="btn wide" id="next">' + (z.pos + 1 < z.qs.length ? 'הבא' : 'לתוצאות') + '</button>' : '') + '</section>';
  $('quit').onclick = finishQuiz;
  ST.view.querySelectorAll('.opt').forEach(b => { b.onclick = () => {
    z.picked = +b.dataset.i; z.stage = 'shown'; const ok = q.opts[z.picked] === q.e;
    quizTally(z, ok); if (!ok) z.wrong.push(q.e);
    noteAnswer(q.e, ok); save(); renderQuiz();
    if (!ok && q.e.cn) { const ex = ST.view.querySelector('.explain'); if (ex && ex.scrollIntoView) ex.scrollIntoView({ block: 'nearest' }); }
  }; });
  const nx = $('next'); if (nx) nx.onclick = () => { z.pos++; z.stage = 'ask'; z.picked = null; renderQuiz(); ST.view.scrollTop = 0; };
}
function finishQuiz() {
  const z = ST.quiz; z.answered = z.pos + (z.stage === 'shown' ? 1 : 0);
  if (z.answered) track('quiz_complete', { topic: z.kind === 'content' ? 'content' : z.daily ? 'daily' : z.drill ? 'mistakes' : (z.kind || 'words'), score: Math.round(z.right / z.answered * 100), right: z.right, answered: z.answered, total: z.qs.length });
  /* a record is broken when a whole round beats the best result saved before it (a first round sets the best, quietly) */
  if (z.bestKey && z.answered === z.qs.length && !z.saved) {
    const pct = Math.round(z.right / z.qs.length * 100), prev = S.best[z.bestKey];
    z.newBest = !!prev && pct > prev; z.saved = true;
    if (!prev || pct > prev) { S.best[z.bestKey] = pct; save(); }
  }
  nav('quiz', 'done', true);
}
/* the name of a round, for the end screen and for the shared result */
function roundName(z) {
  if (z.kind === 'content') return z.drill ? 'חידון תוכן, תרגול טעויות' : 'חידון תוכן הסוגיה';
  if (z.daily) return 'חזרה יומית';
  if (z.drill) return 'תרגול טעויות';
  return 'חידון ' + (z.kind === 'concepts' ? 'מושגים' : 'מילים וביטויים');
}
function renderQuizDone() {
  const z = ST.quiz, n = z.answered || 0, m = z.wrong.length;
  ST.view.innerHTML = '<div class="result qdone">' + (z.newBest ? '<span class="qrec" id="qrec">שיא חדש!</span>' : '') +
    '<div class="big">' + z.right + '/' + n + '</div><p>' + (n ? Math.round(z.right / n * 100) + '% נכון, ' + roundName(z) : 'לא נענו שאלות') + '</p>' +
    ((z.maxStreak || 0) >= 3 ? '<p class="qmax" id="qmax">🔥 רצף שיא בסיבוב: ' + z.maxStreak + ' תשובות נכונות</p>' : '') +
    (m && z.kind !== 'content' ? '<p class="small muted">הטעויות נכנסו לרשימת הטעויות החוזרות.</p>' : '') +
    (m ? doneButtons('עוד סיבוב', m) : '<button class="btn wide" id="again">עוד סיבוב</button>') +
    '<button class="link" id="back">' + (z.drill ? 'חזרה לרשימת הטעויות' : 'חזרה') + '</button></div>';
  $('again').onclick = () => { if (z.again) z.again(); else { ST.quiz = null; goBack(); } };
  const mb = $('mist'); if (mb) mb.onclick = () => nav('quiz', 'review');
  $('back').onclick = () => { ST.quiz = null; goBack(); };
}
function renderQuizReview() {
  const z = ST.quiz;
  ST.view.innerHTML = '<div class="row between"><h2>הטעויות בחידון</h2><button class="link" id="back">חזרה</button></div>' +
    (z.kind === 'content'
      ? '<div class="review">' + z.wrong.map(x => '<div><b>' + esc(x.q) + '</b><br><span>' + esc(x.ans) + '</span><br><span class="src">' + esc(ctSource(x)) + '</span></div>').join('') + '</div>'
      : reviewHtml(z.wrong.map(e => ({ e })))) +
    (z.wrong.length ? '<button class="btn wide" id="drill">חידון קצר על הטעויות האלה</button>' : '');
  $('back').onclick = goBack;
  const dr = $('drill'); if (dr) dr.onclick = () => z.kind === 'content' ? tqDrill(z.wrong.slice(), true) : drillOn(z.wrong.slice(), true);
}

/* ---------- content quiz: questions on the course of the sugyot ---------- */
/* content.js loads when the content quiz is first needed (see LAZY below) */
let CTOPICS = [], CT = [], CT_D0 = 2, CT_D1 = 2;
function ctInit() {
  CTOPICS = (window.CTOPICS || []).map(t => Array.isArray(t) ? { n: t[0], pk: t[1] } : { n: t, pk: -1 });
  CT = (window.CQ || []).map((r, i) => ({ i, a: r[0], t: r[1], lv: r[2], q: r[3], ans: r[4], dis: [r[5], r[6], r[7]], quote: r[8], src: r[9], basis: r[10], note: r[11], pk: Number.isInteger(r[12]) ? r[12] : pkOf(r[0]) }));
  CT_D0 = CT.length ? dafNum(Math.min.apply(null, CT.map(x => x.a))) : 2; CT_D1 = CT.length ? dafNum(Math.max.apply(null, CT.map(x => x.a))) : 2;
  restoreTq();
}
const TQ = { by: 'all', topic: -1, d0: CT_D0, d1: CT_D1, pereks: [] };
function saveTq() { S.settings.tq = { by: TQ.by, topic: TQ.topic, d0: TQ.d0, d1: TQ.d1, pereks: TQ.pereks.slice() }; save(); }
function restoreTq() {
  const c = S.settings.tq || {};
  TQ.by = c.by === 'topic' || c.by === 'daf' || c.by === 'perek' ? c.by : 'all';
  TQ.pereks = (Array.isArray(c.pereks) ? c.pereks : []).filter((k, i, l) => Number.isInteger(k) && k >= 0 && k < PEREKS.length && l.indexOf(k) === i).sort((x, y) => x - y);
  TQ.topic = Number.isInteger(c.topic) && c.topic >= 0 && c.topic < CTOPICS.length ? c.topic : -1;
  TQ.d0 = Number.isInteger(c.d0) && c.d0 >= CT_D0 && c.d0 <= CT_D1 ? c.d0 : CT_D0;
  TQ.d1 = Number.isInteger(c.d1) && c.d1 >= TQ.d0 && c.d1 <= CT_D1 ? c.d1 : CT_D1;
  /* before content.js has loaded, a content quiz chosen last time stays chosen; the screen waits for the file */
  quizCfg.mode = S.settings.qmode === 'content' && (CT.length || !lazyHas(['content'])) ? 'content' : 'lex';
}
function tqWhere(x) { return TQ.by === 'perek' ? (!TQ.pereks.length || TQ.pereks.indexOf(x.pk) >= 0) : TQ.by === 'topic' ? (TQ.topic < 0 || x.t === TQ.topic) : TQ.by === 'daf' ? (dafNum(x.a) >= TQ.d0 && dafNum(x.a) <= TQ.d1) : true; }
function tqItems() { return CT.filter(tqWhere); }
function nQuestions(n) { return n === 1 ? 'שאלה אחת' : n + ' שאלות'; }
function ctSource(x) { return ['גמרא', 'משנה', 'משנה וגמרא'][x.src] + ', ' + dafName(x.a) + ', פרק ' + ordPk(x.pk) + ' (' + PEREKS[x.pk][0] + ')'; }
/* the switch at the top of the quiz screen: the three stores of the lexicon, and the content of the sugya */
function modeSeg() {
  const cur = quizCfg.mode === 'content' ? 'content' : qkind();
  const opts = [['words', 'מילים']].concat(CN.length ? [['concepts', 'מושגים']] : [], CT.length || !lazyHas(['content']) ? [['content', 'סוגיות']] : []);
  return opts.length > 1 ? '<div class="seg" id="qmode" aria-label="על מה החידון">' + opts.map(o => '<button data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>').join('') + '</div>' : '';
}
function bindMode() {
  bindSeg('qmode', v => {
    if (v === 'content') quizCfg.mode = 'content';
    else { quizCfg.mode = 'lex'; S.settings.qkind = v; if (SC.by === 'topic' && v !== 'concepts') { SC.by = 'all'; saveSc(); } }
    S.settings.qmode = quizCfg.mode; save(); renderQuizSetup();
  });
}
function renderTQSetup() {
  const items = tqItems(), n = items.length, b = S.best.tquiz;
  let sub = '';
  if (TQ.by === 'perek') sub = pickBtn('tq-pk', 'פרקים', pkText(TQ.pereks, PEREKS.filter((pk, k) => CT.some(x => x.pk === k)).length));
  else if (TQ.by === 'topic') sub = pickBtn('tq-topic', 'נושא', TQ.topic < 0 ? 'כל הנושאים (' + CTOPICS.length + ')' : CTOPICS[TQ.topic].n);
  else if (TQ.by === 'daf') sub = dpRangeHtml('tq', TQ.d0, TQ.d1, CT_D0, CT_D1);
  ST.view.innerHTML = '<div class="qsetup">' + headHtml(b) + qCard('', modeSeg() +
      '<div class="seg grid2 qby" id="tq-by"><button data-v="all" aria-pressed="' + (TQ.by === 'all') + '">הכול</button>' +
      '<button data-v="perek" aria-pressed="' + (TQ.by === 'perek') + '">לפי פרק</button><button data-v="topic" aria-pressed="' + (TQ.by === 'topic') + '">לפי נושא</button><button data-v="daf" aria-pressed="' + (TQ.by === 'daf') + '">לפי דף</button></div>' +
      (sub ? '<div class="qsub">' + sub + '</div>' : '') +
      '<p class="qcount" id="tq-count">' + (n ? nQuestions(n) : 'אין שאלות בבחירה הזו') + '</p>', 'qmain') +
    lenCard(n, nQuestions) +
    '<button class="btn wide" id="qstart"' + (n ? '' : ' disabled') + '>' + (n ? 'התחלת החידון' : 'אין שאלות בבחירה הזו') + '</button></div>';
  bindMode();
  const done = () => { saveTq(); renderTQSetup(); };
  bindSeg('tq-by', v => { TQ.by = v; done(); });
  bindSeg('qlen', v => { quizCfg.len = +v; renderTQSetup(); });
  const pkEl = $('tq-pk'); if (pkEl) pkEl.onclick = () => pickPereks(TQ.pereks, k => CT.filter(x => x.pk === k).length, sel => { TQ.pereks = sel; done(); });
  /* 70-odd topics: grouped by chapter in the order of the tractate, with a search on top */
  const tp = $('tq-topic');
  if (tp) tp.onclick = () => pickSheet({ title: 'בחירת נושא', search: CTOPICS.length > 15, sel: [TQ.topic],
    allRow: { v: -1, t: 'כל הנושאים', n: CT.length },
    rows: CTOPICS.map((t, j) => ({ v: j, t: t.n, n: CT.filter(x => x.t === j).length, pk: t.pk })).filter(r => r.pk >= 0).sort((x, y) => x.pk - y.pk || x.v - y.v).map(r => Object.assign(r, { g: ordPk(r.pk) + '. ' + PEREKS[r.pk][0] })),
    done: sel => { TQ.topic = sel.length ? sel[0] : -1; done(); } });
  dpRangeBind('tq', TQ, CT_D0, CT_D1, () => { saveTq(); const n2 = tqItems().length, c = $('tq-count'); if (c) c.textContent = n2 ? nQuestions(n2) : 'אין שאלות בבחירה הזו'; $('qstart').disabled = !n2; });
  const len = quizCfg.len;
  const go = () => {
    const src = tqItems(); if (!src.length) { toast('אין שאלות בבחירה הזו'); return; }
    /* not the questions just asked (core.js pickFresh): the last ones asked are kept in S.settings.tqRecent */
    const ids = pickFresh(src.map(x => x.i), S.settings.tqRecent, Math.min(len, src.length));
    S.settings.tqRecent = pushRecent(S.settings.tqRecent, ids); save();
    ST.quiz = { kind: 'content', qs: shuffle(ids.map(i => CT[i])).map(tqQ), pos: 0, right: 0, wrong: [], stage: 'ask', picked: null, bestKey: 'tquiz', again: go };
    nav('quiz', 'run', R.tab === 'quiz' && R.sub === 'done');
  };
  $('qstart').onclick = go;
}
function tqQ(x) { return { ct: x, opts: shuffle([x.ans].concat(x.dis)) }; }
/* a short round on the content questions answered wrong (as "חידון קצר על הטעויות האלה" of the lexicon) */
function tqDrill(list, replace) {
  const go = () => { ST.quiz = { kind: 'content', drill: true, qs: shuffle(list).map(tqQ), pos: 0, right: 0, wrong: [], stage: 'ask', picked: null, again: go }; nav('quiz', 'run', replace || (R.tab === 'quiz' && R.sub === 'done')); replace = false; };
  go();
}
/* once an answer is chosen, the source is shown under the answers: where it is, the words of the Mishnah or the Gemara, and a note when there is one */
function ctAfterHtml(x) {
  return '<div class="explain"><span class="label">המקור</span><p class="quote">' + esc(x.quote) + '</p><span class="src">' + esc(ctSource(x)) + '</span>' +
    (x.note ? '<p class="cfull">' + esc(x.note) + '</p>' : '') +
    (x.basis === 1 ? '<span class="src">התשובה נשענת על פירוש רש"י.</span>' : x.basis === 2 ? '<span class="src">התשובה מנוסחת כפירוש, ואינה לשון המקור.</span>' : '') + '</div>';
}
function renderTQ() {
  const z = ST.quiz, q = z.qs[z.pos], x = q.ct, shown = z.stage === 'shown';
  ST.view.innerHTML = topHtml(z) +
    '<section class="card"><span class="tag">' + esc(CTOPICS[x.t].n) + '</span><p class="qtext">' + esc(x.q) + '</p>' +
    '<div class="opts">' + q.opts.map((o, i) => {
      let cls = 'opt long'; if (shown) { if (o === x.ans) cls += ' right'; else if (z.picked === i) cls += ' wrong'; }
      return '<button class="' + cls + '" data-i="' + i + '"' + (shown ? ' disabled' : '') + '>' + esc(o) + '</button>';
    }).join('') + '</div>' +
    (shown ? ctAfterHtml(x) + '<button class="btn wide" id="next">' + (z.pos + 1 < z.qs.length ? 'הבא' : 'לתוצאות') + '</button>' : '') + '</section>';
  $('quit').onclick = finishQuiz;
  ST.view.querySelectorAll('.opt').forEach(b => { b.onclick = () => {
    z.picked = +b.dataset.i; z.stage = 'shown';
    const ok = q.opts[z.picked] === x.ans; quizTally(z, ok); if (!ok) z.wrong.push(x);
    renderTQ();
    const ex = ST.view.querySelector('.explain'); if (ex && ex.scrollIntoView) ex.scrollIntoView({ block: 'nearest' });
  }; });
  const nx = $('next'); if (nx) nx.onclick = () => { z.pos++; z.stage = 'ask'; z.picked = null; renderQuiz(); ST.view.scrollTop = 0; };
}

/* on a computer: 1 to 4 choose an answer, Enter or Space go on to the next question */
document.addEventListener('keydown', ev => {
  if (!(R.tab === 'quiz' && R.sub === 'run' && ST.quiz) || sheetOpen || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
  const v = $('p-quiz'); if (!v) return;
  if (/^[1-4]$/.test(ev.key)) {
    const o = v.querySelector('.opt[data-i="' + (+ev.key - 1) + '"]');
    if (o && !o.disabled) { ev.preventDefault(); o.click(); }
  } else if (ev.key === 'Enter' || ev.key === ' ') {
    const nx = $('next'); if (nx) { ev.preventDefault(); nx.click(); }
  }
});

export { ctInit, makeQ, quizCfg, quizItems, renderQuiz, renderQuizDone, renderQuizReview, renderQuizSetup, restoreTq, startDaily };
