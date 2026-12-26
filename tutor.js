// Tutor: decides what to practise next from how the last exercise went. No DOM, no sound.
// Per bar: lv 0 new, 1 heard, 2 right hand, 3 left hand, 4 both, 5 in tempo, 6 learned. due = when to bring it back.
const DAY = 864e5, LEARNED = 6;
class Tutor {
  constructor(song, saved) {
    this.song = song; const n = song.bars.length;
    const s = saved && saved.lv && saved.lv.length === n ? saved : {};
    this.lv = s.lv ? [...s.lv] : Array(n).fill(0); this.due = s.due ? [...s.due] : Array(n).fill(0); this.gap = s.gap ? [...s.gap] : Array(n).fill(0);
    this.skill = s.skill ?? .4; this.len = s.len || 2; this.spd = s.spd || .55; this.t = s.t || 0;
    this.queue = []; this.intro = -1; this.fails = 0; this.reviews = 0; this.start = null; this.last = null;
  }
  save() { return { lv: this.lv, due: this.due, gap: this.gap, skill: +this.skill.toFixed(3), len: this.len, spd: +this.spd.toFixed(2), t: this.t = Date.now() }; }
  get progress() { return this.lv.reduce((a, b) => a + b, 0) / (LEARNED * this.lv.length); }
  has(a, b, h) { const S = this.song, t0 = S.bars[a], t1 = S.bars[b] ?? Infinity; const T = new Set(); for (const n of S.n) if (n[3] === h && n[0] >= t0 && n[0] < t1) T.add(n[0]); return T.size; }
  phrase(i) {                            // unlearned bars from i that are at the same level
    let b = i + 1; while (b < this.lv.length && b - i < this.len && this.lv[b] < LEARNED && this.lv[b] === this.lv[i]) b++; return b;
  }
  next(now = Date.now()) {
    if (this.queue.length) return this.last = this.queue.shift();
    const N = this.lv.length;
    if (this.reviews < 2 && this.start === null) {        // before new work, up to two phrases that are about to fade
      const i = this.lv.findIndex((l, k) => l === LEARNED && this.due[k] && this.due[k] < now);
      if (i >= 0) { let b = i + 1; while (b < N && b - i < 4 && this.lv[b] === LEARNED && this.due[b] < now) b++; this.reviews++; return this.last = { a: i, b, L: true, R: true, tempo: .85, kind: 'review' }; }
    }
    let i = this.start !== null ? this.start : -1;
    if (i < 0 || this.lv[i] >= LEARNED) { const k = this.lv.findIndex((l, j) => l < LEARNED && j >= Math.max(0, i)); i = k >= 0 ? k : this.lv.findIndex(l => l < LEARNED); }
    if (i < 0) return this.last = { a: 0, b: N, L: true, R: true, tempo: 1, kind: 'whole' };
    const b = this.phrase(i), lv = this.lv[i], r = this.has(i, b, 1), l = this.has(i, b, 0), solo = !r || !l, ex = { a: i, b, L: l > 0, R: r > 0, tempo: 0, kind: 'learn', ...(solo && { solo }) };
    if (lv === 0) { ex.listen = true; if (r && l) ex.L = false; }                       // right hand first, always
    else if (lv === 2 && r && l && this.intro !== i) { ex.listen = true; ex.R = false; }   // then the left hand is introduced
    else if (lv === 1 && r && l) ex.L = false;
    else if (lv === 2 && r && l) ex.R = false;
    else if (lv >= 4) ex.tempo = this.spd;
    return this.last = ex;
  }
  // r = {acc: 0..1 clean steps, flow: 0..1 without hesitation, bars: {bar: mistakes}}
  result(ex, r, now = Date.now()) {
    if (ex.listen) { if (ex.R || ex.solo) this.raise(ex, 1); else this.intro = ex.a; return; }
    const sc = r.acc * .75 + r.flow * .25; this.skill += (sc - this.skill) * .22;
    this.tries = this.last && ex.a === this.was ? (this.tries || 0) + 1 : 0; this.was = ex.a;
    const good = r.acc >= Math.max(.74, .88 - this.tries * .015), great = r.acc >= .96 && r.flow > .8;
    const worst = Object.entries(r.bars).sort((x, y) => y[1] - x[1])[0], total = Object.values(r.bars).reduce((a, b) => a + b, 0);
    if (ex.kind === 'drill' || ex.kind === 'join' || ex.kind === 'whole') { if (!good && ex.kind !== 'drill' && worst) this.drill(ex, +worst[0]); return; }
    if (ex.kind === 'review') { for (let i = ex.a; i < ex.b; i++) { if (good) { this.gap[i] = Math.min(60, (this.gap[i] || 1) * 2.4); this.due[i] = now + this.gap[i] * DAY; } else { this.lv[i] = 4; this.gap[i] = 0; this.due[i] = 0; } } return; }
    if (good) {
      this.fails = 0;
      if (ex.tempo) {
        if (ex.tempo >= (this.skill > .72 ? .9 : .7)) this.learned(ex, now); else { this.raise(ex, 5); this.spd = Math.min(1, ex.tempo + (great ? .25 : .15)); if (this.spd > .9) this.spd = 1; }
      } else {
        const to = ex.solo || ex.R && ex.L ? 4 : ex.R ? 2 : 3; this.raise(ex, to);
      }
    } else {
      this.fails++;
      if (ex.tempo) this.spd = Math.max(.3, ex.tempo - (r.acc < .7 ? .15 : .08));
      if (worst && total > 1 && ex.b - ex.a > 1 && worst[1] >= total * .4) this.drill(ex, +worst[0]);
      if (this.fails >= 2) { this.fails = 0; if (this.len > 1) this.len--; else if (r.acc < .55) for (let i = ex.a; i < ex.b; i++) this.lv[i] = Math.max(1, this.lv[i] - 1); }
    }
  }
  drill(ex, bar) { const d = { ...ex, a: bar, b: bar + 1, kind: 'drill', tempo: ex.tempo ? Math.max(.3, ex.tempo - .15) : 0 }; this.queue.push(d); if (ex.tempo) this.queue.push({ ...d, tempo: ex.tempo }); }
  raise(ex, v) { for (let i = ex.a; i < ex.b; i++) this.lv[i] = Math.max(this.lv[i], v); }
  learned(ex, now) {
    for (let i = ex.a; i < ex.b; i++) { this.lv[i] = LEARNED; this.gap[i] = 1; this.due[i] = now + DAY; }
    this.spd = Math.max(.45, Math.min(.85, this.skill)); this.len = this.skill > .85 ? 4 : this.skill > .6 ? Math.max(2, this.len) : this.len;
    if (this.start !== null) this.start = ex.b < this.lv.length ? ex.b : null;
    let a = ex.a; while (a > 0 && ex.b - a < 8 && this.lv[a - 1] === LEARNED) a--;
    if (a < ex.a) this.queue.push({ a, b: ex.b, L: true, R: true, tempo: .85, kind: 'join' });       // glue it to what came before
  }
}
if (typeof module !== 'undefined') module.exports = { Tutor };
