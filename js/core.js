/* פשיטא: the core logic with no screen, no storage and no browser in it, so node can load it (tests/unit): day numbers and
   the study streak, one review of an entry (FSRS with the Leitner stages kept), the scoring of "איפה בגמרא?", and reading a
   backup file. state.js, locator.js and settings.js call these; they never touch the page themselves.
   No imports: a module with none runs before the modules that use it, so it never breaks the order of the others */

/* ---------- days ---------- */
/* the local day of a date as a whole number (days since 1.1.1970 by the clock of the device): one number a calendar day */
function dayNum(d) { return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
/* the days of study of a state from before 1.13, which kept no list: the day each entry was first learned (f) and the day
   of its last review (ls) */
function seedStudyDays(prog) {
  const set = new Set();
  Object.values(prog || {}).forEach(p => { if (p && Number.isInteger(p.f)) set.add(p.f); if (p && Number.isInteger(p.ls)) set.add(p.ls); });
  return [...set].sort((a, b) => a - b).slice(-800);
}
/* adds a day to a sorted list of day numbers, once, keeping the last 800; returns the same list */
function addDay(list, d) {
  if (list.indexOf(d) < 0) { list.push(d); list.sort((a, b) => a - b); if (list.length > 800) list.splice(0, list.length - 800); }
  return list;
}
/* a run of days in a row: the current one (counting back from today t, or from yesterday while today is still open) and the longest */
function dayRunsAt(days, t) {
  const s = new Set(days); let cur = 0, d = s.has(t) ? t : t - 1;
  while (s.has(d)) { cur++; d--; }
  let best = 0, run = 0, prev = null;
  [...s].sort((a, b) => a - b).forEach(x => { run = prev !== null && x === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = x; });
  return { cur, best };
}

/* ---------- spaced study ---------- */
const INTERVALS = [0, 1, 3, 7, 14, 30, 60];
const KNOWN_BOX = 4, KNOWN_RUN = 3, MAX_IVL = 180;
const r2 = x => Math.round(x * 100) / 100;
/* the FSRS state of an entry saved by an older version (or marked known, or begun), made from its Leitner stage.
   t: today's day number; F: the engine (www/fsrs.js), or null where it is missing */
function fsrsState(p, t, F) {
  if (!F || !p || (p.s > 0 && p.df >= 1 && p.df <= 10 && Number.isInteger(p.ls))) return p;
  const c = F.fromLeitner(p.b, p.x, p.n); p.s = r2(c.s); p.df = r2(c.d); if (!(p.ls <= t)) delete p.ls;
  if (!Number.isInteger(p.ls)) p.ls = Number.isInteger(p.d) ? Math.max(p.f || 0, p.d - INTERVALS[Math.min(6, Math.max(0, p.b | 0))]) : t;
  return p;
}
/* one answer about an entry: p is its record (changed in place and returned), ok whether it was right, recall whether it was a
   free recall (a turned card), t today's day number, F the engine, mode the study mode ('mcq' needs no free recall for known).
   r counts the rounds in a row (one a day at most) in which the entry was remembered; at three it becomes known, provided one
   of them was a free recall. A miss sets the count back to zero. The stage b (0 to 6) and the due day d follow the interval,
   so every screen and older backups go on working */
function gradeProg(p, ok, recall, t, F, mode) {
  const first = !(p.s > 0) && !p.n, wasKnown = p.b >= KNOWN_BOX;
  p.n++;
  if (F) {
    const c = first ? F.next(null, 0, ok ? 3 : 1) : (fsrsState(p, t, F), F.next({ s: p.s, d: p.df }, t - p.ls, ok ? 3 : 1));
    p.s = r2(c.s); p.df = r2(c.d); p.ls = t;
  }
  if (ok) {
    if (p.rd !== t) { p.r = (p.r || 0) + 1; p.rd = t; }
    if (recall) p.fr = 1;
    let ivl, b;
    if (F) { ivl = F.interval(p.s, 0.9, MAX_IVL); b = Math.max(p.b, F.boxOf(ivl)); }
    else { b = Math.min(p.b + 1, 6); ivl = INTERVALS[b]; }
    const needRecall = !F || mode !== 'mcq';
    if (needRecall && !wasKnown && !p.fr && b >= KNOWN_BOX) { b = KNOWN_BOX - 1; ivl = Math.min(ivl, INTERVALS[b]); }
    if (needRecall && p.r >= KNOWN_RUN && p.fr && b < KNOWN_BOX) { b = KNOWN_BOX; ivl = Math.max(ivl, INTERVALS[KNOWN_BOX]); if (F) p.s = Math.max(p.s, INTERVALS[KNOWN_BOX]); }
    p.b = b; p.d = t + ivl;
  }
  else { p.x++; p.b = Math.max(0, Math.min(p.b, 1) - 1); p.d = t; p.r = 0; p.rd = t; delete p.fr; }
  return p;
}

/* ---------- "איפה בגמרא?" ---------- */
/* 100 a passage: the exact page 100, one page off 85, two 70, three 55, further in the chapter 40; a wrong chapter next to
   the right one LOC_NEAR, any other chapter 0. Ten passages make 1,000 */
const LOC_N = 10, LOC_MAX = 1000, LOC_NEAR = 20;
function dafPts(dist) { return dist === 0 ? 100 : dist === 1 ? 85 : dist === 2 ? 70 : dist === 3 ? 55 : 40; }
function chapterPts(chosen, right) { return chosen === right ? null : Math.abs(chosen - right) === 1 ? LOC_NEAR : 0; }
/* the pages of chapter k: PEREKS is [name, first amud] per chapter; top holds the chapters that open at the top of an amud
   aleph, so the page before is the last page of the chapter before them; last is the last page of the tractate */
function chapterDafs(PEREKS, k, top, last) {
  const dn = a => Math.floor(a / 2) + 2, d0 = dn(PEREKS[k][1]);
  if (k + 1 >= PEREKS.length) return [d0, last];
  return [d0, dn(PEREKS[k + 1][1]) - (top.has(k + 1) ? 1 : 0)];
}
/* "עד דף X" in "איפה בגמרא?" is offered only once the learner's page range reaches at least the start of chapter 2 */
function locMineDaf(sc, perek1Amud) {
  const minDaf = Math.floor(perek1Amud / 2) + 2;
  return sc && sc.by === 'daf' && Number.isInteger(sc.d1) && sc.d1 >= minDaf ? sc.d1 : null;
}
function locPerekPassages(passages, pereks) {
  const set = new Set(pereks || []);
  return (passages || []).filter(p => set.has(p.pk - 1));
}

/* ---------- the Wordle of the day: score and statistics ---------- */
/* the colours of one guess against the answer, letter by letter: g in place, y elsewhere in the word, x not in it (a letter
   repeated in the guess is gold only as many times as the answer still holds it) */
function wdScore(g, ans) {
  const out = ['x', 'x', 'x', 'x', 'x'], left = {};
  for (let i = 0; i < 5; i++) { if (g[i] === ans[i]) out[i] = 'g'; else left[ans[i]] = (left[ans[i]] || 0) + 1; }
  for (let i = 0; i < 5; i++) if (out[i] !== 'g' && left[g[i]]) { out[i] = 'y'; left[g[i]]--; }
  return out;
}
/* S.settings.wdStats (1.15): { played, won, dist: guesses 1 to 6 of the wins, best: fewest guesses in a win (0 none),
   last: the last day counted }. Daily games only, never the archive, and each day once. A state saved before 1.15 has only
   wdDays (the days won) and wdLast: the statistics start from them, so a veteran sees his wins at once (losses before 1.15
   were never kept). Returns a fresh object and never changes the settings */
const wdStatsZero = () => ({ played: 0, won: 0, dist: [0, 0, 0, 0, 0, 0], best: 0, last: '' });
function wdStatsOf(st) {
  st = isObj(st) ? st : {};
  const w = st.wdStats;
  if (isObj(w)) {
    const o = wdStatsZero(), dist = Array.isArray(w.dist) ? w.dist : [];
    for (let i = 0; i < 6; i++) o.dist[i] = Math.max(0, Math.floor(+dist[i] || 0));
    o.played = Math.max(0, Math.floor(+w.played || 0)); o.won = Math.min(o.played, Math.max(0, Math.floor(+w.won || 0)));
    o.best = w.best >= 1 && w.best <= 6 ? Math.floor(w.best) : 0; o.last = typeof w.last === 'string' ? w.last : '';
    return o;
  }
  const o = wdStatsZero(), days = Array.isArray(st.wdDays) ? st.wdDays.filter(d => typeof d === 'string') : [], L = isObj(st.wdLast) ? st.wdLast : null;
  o.played = o.won = days.length;
  if (days.length) o.last = days.slice().sort().pop();
  if (L && typeof L.day === 'string') {
    if (L.won && L.n >= 1 && L.n <= 6 && days.indexOf(L.day) >= 0) { o.dist[L.n - 1]++; o.best = L.n; }
    if (!L.won && days.indexOf(L.day) < 0) o.played++;
    if (L.day > o.last) o.last = L.day;
  }
  return o;
}
/* one daily game ended on day (YYYY-MM-DD): won, in n guesses. A day already counted (or earlier) changes nothing */
function wdStatsAdd(stats, day, won, n) {
  const o = wdStatsOf({ wdStats: isObj(stats) ? stats : wdStatsZero() });
  if (typeof day !== 'string' || (o.last && day <= o.last)) return o;
  o.played++; o.last = day;
  if (won && n >= 1 && n <= 6) { o.won++; o.dist[n - 1]++; if (!o.best || n < o.best) o.best = n; }
  return o;
}

/* ---------- backups ---------- */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
/* a backup file, as text: the object when it is a backup of the app (any version from 1.0, aramit-shabbat-v1), else null */
function readBackup(text) {
  try {
    const o = JSON.parse(String(text).trim()), d = o && o.data;
    if (!o || o.app !== 'aramit-shabbat' || !isObj(d) || !isObj(d.prog)) return null;
    return o;
  } catch (e) { return null; }
}
/* the parts of a backup the app takes in, cleaned: entries with a stage and a due day, edited glosses that are text, the
   older concept records (cstat, up to 1.0.7) and the study settings over the defaults. Fields of later versions it does not
   know are kept as they are (studyDays, ev), fields an older backup lacks are filled in by the app afterwards (migrate) */
function cleanBackup(d) {
  const obj = x => (isObj(x) ? x : {}), prog = {}, edits = {};
  for (const k in obj(d.prog)) { const p = d.prog[k]; if (p && Number.isFinite(p.b) && Number.isFinite(p.d)) prog[k] = p; }
  for (const k in obj(d.edits)) if (typeof d.edits[k] === 'string') edits[k] = d.edits[k];
  return { prog, edits, best: obj(d.best), fav: obj(d.fav), miss: obj(d.miss), cstat: isObj(d.cstat) ? d.cstat : null,
    settings: Object.assign({ order: 'freq', newPerDay: 10, size: 'm' }, obj(d.settings)), schemaVersion: d.schemaVersion || 1, ev: isObj(d.ev) ? d.ev : {} };
}

/* ---------- the quiz (1.18) ---------- */
/* a content quiz that does not ask again what it just asked: the questions come from those not in the rolling list of the
   last ones asked (oldest first when the fresh ones run out), and the list keeps the newest RECENT_MAX ids.
   ids: the ids in the choice; recent: the saved list (any junk is ignored); n: how many to ask; rnd: Math.random or a seeded one */
const RECENT_MAX = 200;
function pickFresh(ids, recent, n, rnd) {
  rnd = rnd || Math.random;
  const inSel = new Set(ids), rec = (Array.isArray(recent) ? recent : []).filter(i => Number.isInteger(i) && inSel.has(i));
  const seen = new Set(rec), fresh = ids.filter(i => !seen.has(i));
  for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = fresh[i]; fresh[i] = fresh[j]; fresh[j] = t; }
  const take = fresh.slice(0, n);
  for (const i of rec) { if (take.length >= n) break; if (take.indexOf(i) < 0) take.push(i); }
  return take;
}
function pushRecent(recent, ids, max) {
  max = max || RECENT_MAX;
  const put = new Set(ids), out = (Array.isArray(recent) ? recent : []).filter(i => Number.isInteger(i) && !put.has(i)).concat(ids);
  return out.slice(Math.max(0, out.length - max));
}
/* the live count of a round: right answers and the run of right answers in a row, and the longest run */
function quizTally(z, ok) {
  if (ok) { z.right = (z.right || 0) + 1; z.streak = (z.streak || 0) + 1; if (z.streak > (z.maxStreak || 0)) z.maxStreak = z.streak; }
  else z.streak = 0;
  return z;
}

export { INTERVALS, KNOWN_BOX, KNOWN_RUN, LOC_MAX, LOC_N, LOC_NEAR, MAX_IVL, addDay, chapterDafs, chapterPts, cleanBackup, dafPts, dayNum, dayRunsAt, fsrsState, gradeProg, locMineDaf, locPerekPassages, pickFresh, pushRecent, quizTally, readBackup, RECENT_MAX, seedStudyDays, wdScore, wdStatsAdd, wdStatsOf };
