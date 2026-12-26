// Ear: hears which piano keys were just struck. Pure DSP, no DOM, so it can be tested offline.
// process(samples, now) takes the latest N samples and returns [{p, s}] note strikes (p = MIDI pitch, s = strength 0..1).
(function (root) {
  const LO = 28, HI = 96, PER = 3, HARM = 10, BINS = (HI + 24 - 40) * PER; // log bins start at MIDI 40
  class Ear {
    constructor(sr, N = 8192) {
      this.sr = sr; this.N = N;
      this.re = new Float32Array(N); this.im = new Float32Array(N);
      this.win = new Float32Array(N);                       // leans on the newest sound, so it reacts fast
      const peak = Math.round(N * .74);
      for (let i = 0; i < N; i++) this.win[i] = i < peak ? .5 - .5 * Math.cos(Math.PI * i / peak) : .5 + .5 * Math.cos(Math.PI * (i - peak) / (N - peak));
      this.cos = new Float32Array(N / 2); this.sin = new Float32Array(N / 2);
      for (let i = 0; i < N / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / N); this.sin[i] = Math.sin(2 * Math.PI * i / N); }
      this.edges = [];
      for (let b = 0; b <= BINS; b++) this.edges.push(440 * 2 ** ((40 + (b - .5) / PER - 69 - .33) / 12) * N / sr);
      this.T = [];                                          // one harmonic template per key
      for (let p = LO; p <= HI; p++) {
        const t = new Float32Array(BINS), B = 3e-4 * 2 ** (Math.abs(p - 45) / 14), f0 = 440 * 2 ** ((p - 69) / 12);
        for (let h = 1; h <= HARM; h++) {
          const f = f0 * h * Math.sqrt(1 + B * h * h) / Math.sqrt(1 + B), m = 69 + 12 * Math.log2(f / 440);
          const x = (m - 40) * PER + 1; let a = Math.sqrt(h ** -1.1) * Math.min(1, (f / 170) ** 1.2);
          if (f > sr * .45) break;
          for (let b = Math.floor(x) - 2; b <= x + 3; b++) if (b >= 0 && b < BINS) t[b] = Math.max(t[b], a * Math.max(0, 1 - Math.abs(b - x) / (1.2 + 60 / f * 1.5)));
        }
        let e = 0; for (const v of t) e += v * v; e = Math.sqrt(e) || 1;
        for (let b = 0; b < BINS; b++) t[b] /= e;
        this.T.push(t);
      }
      const K = this.T.length; this.G = this.T.map(a => Float32Array.from(this.T, b => { let s = 0; for (let i = 0; i < BINS; i++) s += a[i] * b[i]; return s; }));
      this.K = K; this.act = new Float32Array(K); this.hist = []; this.level = 0; this.last = new Float64Array(K).fill(-9); this.floor = 0;
    }
    spectrum(x) {
      const { N, re, im, win, cos, sin } = this;
      for (let i = 0, j = 0; i < N; i++) { re[j] = x[i] * win[i]; im[j] = 0; let b = N >> 1; while (j & b) { j ^= b; b >>= 1; } j |= b; }
      for (let L = 2; L <= N; L <<= 1) for (let h = L >> 1, st = N / L, i = 0; i < N; i += L) for (let k = 0, w = 0; k < h; k++, w += st) {
        const a = i + k, b = a + h, c = cos[w], s = sin[w], r = re[b] * c + im[b] * s, q = im[b] * c - re[b] * s;
        re[b] = re[a] - r; im[b] = im[a] - q; re[a] += r; im[a] += q;
      }
      const V = new Float32Array(BINS);
      for (let b = 0; b < BINS; b++) {
        const a = Math.max(1, Math.round(this.edges[b])), z = Math.max(a + 1, Math.round(this.edges[b + 1])); let m = 0;
        for (let i = a; i < z; i++) { const v = re[i] * re[i] + im[i] * im[i]; if (v > m) m = v; }
        V[b] = Math.sqrt(Math.sqrt(m) / N * 4);             // square-root loudness
      }
      return V;
    }
    process(x, now) {
      const V = this.spectrum(x), H = this.hist, K = this.K;
      H.push({ t: now, V }); while (H.length && now - H[0].t > .16) H.shift();
      const old = H.filter(h => now - h.t >= .07); if (!old.length) return [];
      const D = new Float32Array(BINS); let e = 0;
      for (let b = 0; b < BINS; b++) { let m = 1e9; for (const h of old) if (h.V[b] < m) m = h.V[b]; const d = V[b] - m * 1.03; D[b] = d > 0 ? d : 0; e += D[b] * D[b]; }
      e = Math.sqrt(e);
      this.floor = this.floor ? Math.min(this.floor * 1.004, Math.max(e, .02)) : Math.max(e, .02);
      this.level = Math.max(this.level * .9985, e);
      const quiet = e < Math.max(this.floor * 2.2, this.level * .13);
      // non-negative fit of "what just got louder" to the key templates
      const c = new Float32Array(K), a = this.act; for (let k = 0; k < K; k++) { let s = 0; const t = this.T[k]; for (let b = 0; b < BINS; b++) s += t[b] * D[b]; c[k] = s; a[k] = 0; }
      if (quiet) return [];
      for (let it = 0; it < 14; it++) for (let k = 0; k < K; k++) { let s = c[k] - .04 * e; const g = this.G[k]; for (let j = 0; j < K; j++) if (a[j] && j !== k) s -= g[j] * a[j]; a[k] = s > 0 ? s : 0; }
      const out = []; for (let k = 0; k < K; k++) if (a[k] > .1 * e) out.push({ p: k + LO, s: a[k] / e });
      return out;
    }
  }
  // Judge: turns raw strikes into "that was the right key" / "that was a wrong key" for the keys being waited on.
  class Judge {
    constructor() { this.want = []; this.got = new Set(); this.until = {}; this.bad = {}; this.quietUntil = 0; }
    expect(ps, now) { this.want = ps; this.got = new Set(); this.bad = {}; this.since = now; }
    get done() {
      const pc = new Set(this.want.map(p => p % 12)), have = new Set([...this.got].map(p => p % 12));
      return pc.size > 0 && [...pc].filter(c => have.has(c)).length >= Math.max(1, Math.ceil(pc.size * .6));
    }
    tap(p) { const ok = this.want.includes(p); if (ok) this.got.add(p); return { hit: ok ? [p] : [], wrong: ok ? null : p, done: this.want.every(q => this.got.has(q)) }; }
    // returns {hit:[pitches], wrong:pitch|null, done:boolean}
    hear(strikes, now) {
      const S = {}; let max = 0; for (const x of strikes) { S[x.p] = x.s; if (x.s > max) max = x.s; }
      const hit = [], w = this.want, need = Ear.HIT / Math.sqrt(new Set(w.map(p => p % 12)).size) * (now - this.since > 2.5 ? .75 : 1);  // a chord shares its loudness; repeated tries get the benefit of the doubt
      for (const p of w) {
        if (this.got.has(p) || now < (this.until[p] || 0)) continue;
        const s = Math.hypot(S[p] || 0, .8 * (S[p + 12] || 0), .8 * (S[p - 12] || 0));   // octave slips are forgiven
        if (s > need && s > max * .42) { hit.push(p); }
      }
      for (const p of hit) { this.got.add(p); this.until[p] = now + .2; }
      let wrong = null;
      if (!hit.length && now >= this.quietUntil) for (const x of strikes) {
        const ok = w.some(p => [0, 12, 19, 24, 28, 7].includes(Math.abs(p - x.p))) || now < (this.until[x.p] || 0);
        if (!ok && x.s > .36 && x.s >= max * .9) { this.bad[x.p] = (this.bad[x.p] || 0) + 1; if (this.bad[x.p] === 3) wrong = x.p; }
      }
      const done = this.done;
      if (done) { for (const p of w) this.until[p] = Math.max(this.until[p] || 0, now + .2); this.quietUntil = now + .25; }
      return { hit, wrong, done };
    }
  }
  Ear.HIT = .28; Ear.N = 8192; root.Ear = Ear; root.Judge = Judge;
})(typeof window === 'undefined' ? module.exports : window);
