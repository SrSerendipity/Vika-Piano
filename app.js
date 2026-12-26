// App: screens, camera, microphone, falling notes, and the practice loop.
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), css = { R: '#ffd84a', L: '#4fb8ff', bad: '#ff4d5e', ink: '#f4ecdc' };
const clock = () => performance.now() / 1000, col = h => h ? css.R : css.L;
const store = { get(k) { try { return JSON.parse(localStorage.getItem('pt:' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('pt:' + k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem('pt:' + k); } catch {} } };

// ---------- saving: everything stays in this browser ----------
const BUILT = [ELISE, CLAIR], songs = [...BUILT]; for (const id of store.get('ids') || []) { const s = store.get('song:' + id); if (s) songs.push(s); }
const tutors = {}, tutorOf = s => tutors[s.id] ||= new Tutor(s, store.get('prog:' + s.id));
const keep = () => { const s = run.base, v = tutorOf(s).save(); store.set('prog:' + s.id, v); };

// ---------- home ----------
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function moonSvg(f, add) {               // f = share of the song learned: the moon fills up
  if (add) return `<svg viewBox="-105 -105 210 210"><circle r="98" fill="none" stroke="#9c90a0" stroke-width="2" stroke-dasharray="3 10" stroke-linecap="round"/><path d="M-26 0H26M0-26V26" stroke="#f4ecdc" stroke-width="5" stroke-linecap="round"/></svg>`;
  const p = clamp(f, .1, 1), k = Math.cos(Math.PI * p) * 100, lit = `M0-100A100 100 0 0 1 0 100A${Math.abs(k).toFixed(1)} 100 0 0 ${k > 0 ? 0 : 1} 0-100Z`;
  const craters = [[-38, -34, 20], [18, -52, 12], [34, 6, 24], [-22, 30, 15], [6, 62, 11], [-62, 12, 9], [58, -36, 8], [44, 52, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  return `<svg viewBox="-105 -105 210 210"><circle r="190" fill="url(#halo)"/><circle r="100" fill="#5a4866"/><g fill="#4b3b57">${craters}</g><clipPath id="lit${f}"><path d="${lit}"/></clipPath><g clip-path="url(#lit${f})"><circle r="100" fill="url(#mg)"/><g fill="#cbb691" opacity=".5">${craters}</g></g><circle r="34" fill="#120e15" opacity=".82"/><path d="M-10-16L18 0L-10 16Z" fill="#f4ecdc" stroke="#f4ecdc" stroke-width="4" stroke-linejoin="round"/></svg>`;
}
let at = 0;
function home() {
  $('rail').innerHTML = songs.map((s, i) => `<article class="song"><button class="moon" data-i="${i}" aria-label="Practise ${esc(s.title)}">${moonSvg(tutorOf(s).progress)}</button><div><h1>${esc(s.title)}</h1><p>${esc(s.by) || '&nbsp;'}</p></div><canvas class="keys" data-i="${i}" role="img" aria-label="${Math.round(tutorOf(s).progress * 100)}% learned"></canvas>${i >= BUILT.length ? `<button class="bin" data-i="${i}" aria-label="Delete song" style="right:auto;top:auto;transform:translate(min(40vw,300px),8px)"><svg class="i"><use href="#bin"/></svg></button>` : ''}</article>`).join('')
    + `<article class="song"><button class="moon" id="add" aria-label="Add a song">${moonSvg(0, 1)}</button><div><h1 id="addt">Add a song</h1><p>MIDI or MusicXML file</p></div><p style="font-size:13px;margin-top:20px">Piano sound: Alexander Holm, CC BY 3.0. Scores: Mutopia Project.</p></article>`;
  document.querySelectorAll('.keys').forEach(drawKeys);
  $('rail').scrollLeft = at * $('rail').clientWidth; arrows();
}
const arrows = () => { $('hp').style.visibility = at ? '' : 'hidden'; $('hn').style.visibility = at < songs.length ? '' : 'hidden'; };
const slide = d => { $('rail').scrollTo({ left: (at + d) * $('rail').clientWidth, behavior: 'smooth' }); };
function drawKeys(c) {                   // one piano key per bar; it lights up as the bar is learned
  const s = songs[c.dataset.i], T = tutorOf(s), n = s.bars.length, w = c.clientWidth, h = c.clientHeight, r = devicePixelRatio || 1; c.width = w * r; c.height = h * r; const g = c.getContext('2d'); g.scale(r, r);
  const kw = w / n; g.fillStyle = '#2a2131'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const f = T.lv[i] / LEARNED, a = [74, 60, 85], b = [248, 236, 208]; g.fillStyle = `rgb(${a.map((v, k) => v + (b[k] - v) * f | 0)})`; g.fillRect(i * kw + .5, 0, Math.max(1, kw - 1), h); }
  if (kw > 5) { g.fillStyle = '#120e15'; for (let i = 0; i < n - 1; i++) if (![2, 6].includes(i % 7)) g.fillRect((i + 1) * kw - kw * .28, 0, kw * .56, h * .52); }
}
$('rail').addEventListener('scroll', () => { at = Math.round($('rail').scrollLeft / ($('rail').clientWidth || 1)); arrows(); }, { passive: true });
$('hp').onclick = () => slide(-1); $('hn').onclick = () => slide(1);
$('rail').addEventListener('click', e => {
  const m = e.target.closest('.moon'), b = e.target.closest('.bin');
  if (m && m.id === 'add') $('file').click(); else if (m) begin(songs[m.dataset.i]);
  else if (b) { if (!b.classList.contains('sure')) { b.classList.add('sure'); setTimeout(() => b.classList.remove('sure'), 2500); return; } const s = songs.splice(b.dataset.i, 1)[0]; store.del('song:' + s.id); store.del('prog:' + s.id); store.set('gone:' + s.id, 1); store.set('ids', songs.slice(BUILT.length).map(x => x.id)); at = Math.max(0, at - 1); home(); }
});
async function addFile(f) {
  try { const s = await readSong(f); songs.push(s); store.set('song:' + s.id, s); store.set('ids', songs.slice(BUILT.length).map(x => x.id)); at = songs.length - 1; home(); }
  catch { at = songs.length; home(); $('addt').textContent = 'Can’t read that file'; }
}
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) addFile(f); };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !$('home').hidden) addFile(f); });
function say(kind) { const n = $('note'); n.hidden = !kind; if (!kind) return; n.innerHTML = '<span>Allow camera and mic, then tap again</span>'; }

// ---------- camera, microphone, sound ----------
const io = { ctx: null, cam: false, mic: false, an: null, ear: null, buf: null, deaf: 0, q: store.get('rear'), rot: store.get('rearRot') ?? 0, drawn: false, smp: {} };
async function media() {
  if (!io.ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {} io.ctx = new (window.AudioContext || webkitAudioContext)(); loadPiano(); }
  io.ctx.resume();
  const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video = { facingMode: { exact: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, open = c => navigator.mediaDevices ? navigator.mediaDevices.getUserMedia(c) : Promise.reject(Error('none')),
    ask = c => open(c).catch(e => { if (e.name !== 'OverconstrainedError' || !c.video) throw e; return open({ ...c, video: { ...video, facingMode: 'environment' } }); });   // rear camera; a laptop without one uses what it has
  const need = { ...(!io.cam && !io.drawn && { video }), ...(!io.mic && { audio }) }; if (!Object.keys(need).length) return;
  const got = async st => {
    if (st.getVideoTracks().length) { $('vid').srcObject = st; await $('vid').play().catch(() => {}); io.cam = true; st.getVideoTracks()[0].onended = () => io.cam = false; }
    if (st.getAudioTracks().length) { io.an = io.ctx.createAnalyser(); io.an.fftSize = Ear.N; io.src = io.ctx.createMediaStreamSource(new MediaStream(st.getAudioTracks())); io.src.connect(io.an); io.ear = new Ear(io.ctx.sampleRate); io.buf = new Float32Array(Ear.N); io.mic = true; st.getAudioTracks()[0].onended = () => io.mic = false; }
  };
  let no = 0; try { await got(await ask(need)); } catch { for (const k in need) if (Object.keys(need).length > 1) try { await got(await ask({ [k]: need[k] })); } catch { no++; } else no++; }
  io.blocked = no > 0;
}
function hush() { for (const t of [...($('vid').srcObject?.getTracks() || []), ...(io.src?.mediaStream.getTracks() || [])]) t.stop(); $('vid').srcObject = null; io.cam = io.mic = false; io.src?.disconnect(); io.src = null; io.wl?.release?.().catch(() => {}); io.wl = null; }
async function loadPiano() { for (let p = 24; p <= 96; p += 3) fetch('a/' + p + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => io.ctx.decodeAudioData(b)).then(b => io.smp[p] = b).catch(() => {}); }
const voices = new Set();
function tone(p, len, v = .6) {
  const c = io.ctx; if (!c) return; const t = c.currentTime, g = c.createGain(), k = clamp(Math.round(p / 3) * 3, 24, 96); let s;
  if (io.smp[k]) { s = c.createBufferSource(); s.buffer = io.smp[k]; s.playbackRate.value = 2 ** ((p - k) / 12); v *= 2.2; } else { s = c.createOscillator(); s.type = 'triangle'; s.frequency.value = 440 * 2 ** ((p - 69) / 12); v *= .35; }
  g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + len); g.gain.exponentialRampToValueAtTime(.001, t + len + .35); s.connect(g).connect(c.destination); s.start(); s.stop(t + len + .4); voices.add(s); s.onended = () => voices.delete(s); io.deaf = clock() + len + .6;
}
const mute = () => { voices.forEach(s => { try { s.stop(); } catch {} }); voices.clear(); io.deaf = clock() + .3; };

// ---------- practice ----------
const run = { on: false, song: null, ex: null, auto: true, steps: [], k: 0, pos: 0, phase: '', flash: {}, glow: {} };
async function begin(song) {
  run.song = run.base = song; run.fitKey = null; run.fits = {}; if (!song.n[0][4] || song.n.some(n => !n[4])) fingering(song);
  await media(); const none = !io.cam && !io.mic; say(none ? 'blocked' : ''); if (none && !io.told) { io.told = true; return; }   // say why once; a second tap plays with drawn keys
  try { io.wl = await navigator.wakeLock?.request('screen'); } catch {}
  if (io.cam && !io.drawn) { await frame1(); return setup(); }
  practise();
}
const frame1 = async () => { for (let i = 0; i < 60 && !$('vid').videoWidth; i++) await new Promise(r => setTimeout(r, 50)); };
function show(id) { for (const s of ['home', 'play', 'set']) $(s).hidden = s !== id; if (id !== 'play') $('shot').style.visibility = 'hidden'; }
function practise() { show('play'); run.on = true; const T = tutorOf(run.base); run.hint = null; load({ b: T.end, L: T.hands.includes('L'), R: T.hands.includes('R'), tempo: T.tempo }); }

// Practise only with the keys the camera can see: anything outside is moved by whole octaves until it fits.
function seen() {
  if (!live()) return null; const M = homography(FLAT, io.q), ok = p => { const w = isBlack(p) ? .2 : .36; return [-w, w].every(d => [1, 2.6].some(y => { const [u, v] = apply(M, kx(p) + d, y); return u > .004 && u < .996 && v > 0 && v < 1; })); };
  let lo = 60, hi = 60; if (!ok(60)) { lo = hi = [...Array(88).keys()].map(i => i + 21).filter(ok).sort((a, b) => Math.abs(a - 60) - Math.abs(b - 60))[0]; if (!lo) return null; }
  while (lo > 21 && ok(lo - 1)) lo--; while (hi < 108 && ok(hi + 1)) hi++; return hi - lo >= 11 ? [lo, hi] : null;
}
// One hand alone is placed in the middle of the picture, in front of the player. Both together keep their places left and right, so they don't collide.
function adapt(ex) {
  const S = run.base, R = seen(), hands = ex.R && !ex.L ? 1 : ex.L && !ex.R ? 0 : 2, key = R ? R.join() + '/' + hands : ''; if (run.song && run.song.id === S.id && run.fitKey === key) return false; run.fitKey = key;
  if (!R) { run.song = S; return true; } const kept = run.fits ||= {}; if (kept[S.id + key]) { run.song = kept[S.id + key]; return true; }
  const [lo, hi] = R, bar = [], M = homography(FLAT, io.q), across = p => Math.abs(apply(M, kx(p), 2.5)[0] - .5); let b = 0, mid = lo; for (const n of S.n) { while (b + 1 < S.bars.length && S.bars[b + 1] <= n[0]) b++; bar.push(b); }
  for (let p = lo; p <= hi; p++) if (across(p) < across(mid)) mid = p;
  let home = 0; if (hands < 2) { const v = S.n.filter(n => n[3] === hands).map(n => n[2]).sort((a, b) => a - b), c = v[v.length >> 1]; home = Math.round((mid - c) / 12) * 12; }
  const span = {}; S.n.forEach((n, i) => { const k = bar[i] * 2 + n[3], q = span[k] ||= [200, 0]; q[0] = Math.min(q[0], n[2]); q[1] = Math.max(q[1], n[2]); });
  const move = {}; for (const k in span) if (hands < 2 || k % 2) for (const o of [0, 12, -12, 24, -24, 36, -36, 48, -48]) if (span[k][0] + home + o >= lo && span[k][1] + home + o <= hi) { move[k] = o; break; }   // a bar moves in one piece when it can, so the tune and the hand keep their shape
  const m = new Map(); S.n.forEach((n, i) => { let p = n[2] + home + (move[bar[i] * 2 + n[3]] || 0); while (p < lo) p += 12; while (p > hi) p -= 12; const k = n[0] + '/' + p, o = m.get(k); if (o) { o[1] = Math.max(o[1], n[1]); if (hands === 2) o[3] = Math.max(o[3], n[3]); else if (n[3] === hands) o[3] = hands; } else m.set(k, [n[0], n[1], p, n[3]]); });
  run.song = kept[S.id + key] = fingering({ ...S, n: [...m.values()].sort((a, b) => a[0] - b[0] || a[2] - b[2]) }); return true;
}
// If the phone is nudged, find the keys again and carry on from the same phrase.
let looked = 0, off = 0;
function watch(now) {
  if (!live() || now - looked < 1.5 || touch.size || grab !== null) return; looked = now; Finder.grab($('vid')); const s = Finder.score(io.q); if (s > io.good - .12) { off = 0; io.good = Math.max(io.good * .98, s); return; }
  if (++off < 2) return; let f = Finder.refine(io.q, .02); if (f.s < .66) f = Finder.find(); if (!f || f.s < .66) { looked = now + 2; return; }
  off = 0; io.q = f.q; if (f.r !== undefined) io.rot = f.r; io.good = f.s; store.set('rear', io.q); store.set('rearRot', io.rot); if (adapt(run.ex)) change({}); else place();
}
function quit() { run.on = false; run.resume = null; mute(); hush(); show('home'); home(); }

function load(ex, at = -1) {             // always from the first note of the song up to the end of bar ex.b; at = carry on from this moment
  const N = run.base.bars.length; ex = { ...ex, a: 0, b: clamp(ex.b, 1, N) }; let S, t1, m;
  for (;;) {
    adapt(ex); S = run.song; t1 = S.bars[ex.b] ?? Math.max(...S.n.map(n => n[0] + n[1])); m = new Map();
    S.n.forEach((n, i) => { if (n[0] < t1 && (n[3] ? ex.R : ex.L)) (m.get(n[0]) || m.set(n[0], []).get(n[0])).push(i); });
    if (m.size || ex.b >= N) break; ex.b++;                                                        // this hand hasn't come in yet: go on until it does
  }
  Object.assign(run, { ex, t0: 0, t1, flash: {}, glow: {}, times: [], slip: false, phase: 'go' });
  run.steps = [...m].sort((a, b) => a[0] - b[0]).map(([t, ids]) => ({ t, ids, ps: ids.map(i => S.n[i][2]), j: new Judge(), hit: new Set(), st: 0, ok: false }));
  if (!run.steps.length) run.steps = [{ t: 0, ids: [], ps: [], j: new Judge(), hit: new Set(), st: 0 }];
  run.lead = S.q * Math.min(4, S.beats); $('card').hidden = true; range(); if (V.live && view.zoom > 1 && run.steps.some(s => s.ps.some(p => { const c = lane(p); return c[0] < c[1] * .3 || c[0] > W - c[1] * .3; }))) { Object.assign(view, { zoom: 1, x: 0, y: 0 }); place(); }
  const k = run.steps.findIndex(s => s.t >= at); seek(k < 0 ? run.steps.length - 1 : k); if (at < 0 && !ex.tempo && !ex.listen) run.pos = -run.lead * .35; if (ex.listen) mute(); lastT = 0;
}
const flows = () => run.ex.tempo || run.ex.listen, here = () => { if (!flows()) return run.k; const k = run.steps.findIndex(s => s.t >= run.pos - 2); return k < 0 ? run.steps.length - 1 : k; };
function seek(k) {                       // move to one note of the song
  run.k = k; run.steps.forEach((s, i) => { s.st = i < k ? 1 : 0; if (i >= k) { s.ok = false; s.hit = new Set(); s.j = new Judge(); if (run.ex.tempo) s.j.expect(s.ps, Infinity); } });
  run.slip = false; run.stepAt = clock() + .3; if (flows()) run.pos = run.steps[k].t - (k ? run.song.q * .8 : run.lead); else arm(); ui();
}
const arm = () => { const s = run.steps[run.k]; if (s) { s.j.expect(s.ps, clock()); s.j.quietUntil = clock() + .25; const p = run.steps[run.k - 1]; if (p) s.j.until = { ...p.j.until }; } };

function strike(list, now, tapped) {     // what the ear (or a finger on the screen) reports
  if (run.phase !== 'go' || run.ex.listen) return; const S = run.song;
  if (run.ex.tempo) {
    const beat = 60 / S.bpm / S.q / run.ex.tempo;
    for (const s of run.steps) { if (s.st) continue; const d = (run.pos - s.t) * beat - (tapped ? 0 : .08); if (d < -.26) break; if (d > .34) continue; const r = tapped ? s.j.tap(list[0].p) : s.j.hear(list, now); r.hit.forEach(p => { s.hit.add(p); run.glow[p] = now; }); if (r.done) { s.st = 1; s.ok = true; } if (r.hit.length) break; }
    return;
  }
  const s = run.steps[run.k]; if (!s || run.pos < s.t - S.q * .75) return; const r = tapped ? s.j.tap(list[0].p) : s.j.hear(list, now);
  r.hit.forEach(p => { s.hit.add(p); run.glow[p] = now; });
  if (r.wrong != null) { run.flash[r.wrong] = now; run.slip = true; }
  if (r.done) { s.st = 1; s.ok = !run.slip; run.slip = false; run.stepAt = now; run.k++; if (run.k >= run.steps.length) return end(); arm(); ui(); }
}
function end() {                         // the last note: show how it went, then from the start again
  run.phase = 'end'; const { ex } = run, me = run.token = {}, acc = run.steps.filter(s => s.ok).length / run.steps.length;
  setTimeout(() => {
    if (run.token !== me || run.phase !== 'end') return; if (ex.listen) return load({ ...ex, listen: false });
    const T = tutorOf(run.base), other = ex.R && !ex.L && run.base.n.some(n => !n[3] && n[0] < run.t1); run.hint = T.result(ex, acc, other); keep();
    const c = 2 * Math.PI * 80, hue = acc > .87 ? css.ink : acc > .7 ? css.R : css.bad;
    $('card').innerHTML = `<svg class="r" viewBox="-100 -100 200 200" fill="none" stroke-linecap="round" role="img" aria-label="${Math.round(acc * 100)}% right"><circle r="80" stroke="#3a3040" stroke-width="12"/><circle r="80" stroke="${hue}" stroke-width="12" stroke-dasharray="${c * acc} ${c}" transform="rotate(-90)"/><text y="16" text-anchor="middle" fill="${css.ink}" font-size="46" font-weight="700">${Math.round(acc * 100)}%</text></svg>`;
    $('card').hidden = false; run.phase = 'card'; ui(); setTimeout(() => { if (run.token === me && run.phase === 'card') load(ex); }, 2400);
  }, 550);
}
$('card').onclick = () => { if (run.phase === 'card') load(run.ex); };

// ---------- controls ----------
let noteT = 0; function toast(t) { const e = $('toast'); e.innerHTML = '<span></span>'; e.firstChild.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => e.classList.remove('on'), 1100); }
function ui() {
  const e = run.ex, set = (id, on) => $(id).setAttribute('aria-pressed', !!on), paused = run.phase === 'pause', n = run.steps.length; set('mE', e.listen); set('mL', e.L); set('mR', e.R);
  $('pz').innerHTML = `<svg class="i"><use href="#${paused ? 'go' : 'pause'}"/></svg>`; $('pz').setAttribute('aria-label', paused ? 'Play' : 'Pause'); $('pz').classList.toggle('lit', paused);
  $('cnt').textContent = n + ' ♪'; $('cnt').setAttribute('aria-label', n + ' notes'); $('bk').disabled = here() < 1; $('less').disabled = e.b <= 1; $('more').disabled = e.b >= run.base.bars.length;
  $('tp').innerHTML = e.tempo ? Math.round(e.tempo * 100) + '%' : '<svg class="i"><use href="#wait"/></svg>'; $('tp').setAttribute('aria-label', e.tempo ? 'Speed ' + Math.round(e.tempo * 100) + '%' : 'Waits for you'); $('recam').hidden = io.blocked && !io.cam && !io.drawn;
  for (const [id, h] of [['more', 'more'], ['less', 'less'], ['mL', 'hand']]) $(id).classList.toggle('try', run.hint === h);
}
function change(ch, say) {               // a new setting: carry on from the same note
  const paused = run.phase === 'pause', s = run.phase === 'card' || run.phase === 'end' ? null : run.steps[here()], from = s && (here() || ch.b) ? s.t : -1; mute(); run.token = null; run.hint = null;
  load({ ...run.ex, ...ch }, ch.listen ? -1 : from); if (paused) run.phase = 'pause'; const T = tutorOf(run.base); T.end = run.ex.b; T.hands = (run.ex.L ? 'L' : '') + (run.ex.R ? 'R' : ''); T.tempo = run.ex.tempo; keep(); ui(); if (say) toast(say());
}
function amount(d) {                     // more or fewer notes, a bar at a time, always counted from the first note
  const was = run.steps.length; let b = run.ex.b; const N = run.base.bars.length, count = b => { const e = run.base.bars[b] ?? 1e9; return new Set(run.base.n.filter(n => n[0] < e && (n[3] ? run.ex.R : run.ex.L)).map(n => n[0])).size; }, c0 = count(b);
  do b += d; while (b > 1 && b < N && count(b) === c0); if (b < 1 || b > N) return; change({ b, listen: false }, () => (run.steps.length >= was ? '+' : '−') + Math.abs(run.steps.length - was) + ' ♪');
}
$('more').onclick = () => amount(1); $('less').onclick = () => amount(-1);
function hop(d) {                        // one note forward or back: you hear it, see it, and the dots move
  if (run.phase === 'card' || run.phase === 'end') { run.token = null; const p = d > 0 ? 0 : run.steps.length - 1; load(run.ex); seek(p); } else { let k = here() + d; if (k >= run.steps.length) k = 0; if (k < 0) return; const paused = run.phase === 'pause'; mute(); seek(k); if (paused) run.phase = 'pause'; }
  const s = run.steps[run.k]; if (!flows() || run.phase === 'pause') run.pos = flows() ? s.t : run.pos; s.ps.forEach(p => tone(p, .3, .5)); io.deaf = clock() + .5; ui(); toast(run.k + 1 + ' / ' + run.steps.length);
}
const press = (id, d) => { let t = 0; const stop = () => { clearTimeout(t); t = 0; }, again = () => { hop(d); t = setTimeout(again, 260); }; $(id).addEventListener('pointerdown', () => { stop(); t = setTimeout(again, 550); }); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) $(id).addEventListener(e, stop); $(id).onclick = () => hop(d); };
press('fw', 1); press('bk', -1);
$('first').onclick = () => { mute(); run.token = null; const paused = run.phase === 'pause'; load(run.ex); if (paused) run.phase = 'pause'; ui(); toast('1 / ' + run.steps.length); };
function pause(on = run.phase !== 'pause') {
  if (on) { if (run.phase === 'card' || run.phase === 'end') { run.token = null; load(run.ex); } mute(); run.phase = 'pause'; } else if (run.phase === 'pause') { run.phase = 'go'; run.stepAt = clock(); lastT = 0; if (!flows()) arm(); } ui();
}
$('pz').onclick = () => pause();
$('mE').onclick = () => change({ listen: !run.ex.listen }); const hand = h => { const e = { L: run.ex.L, R: run.ex.R }; e[h] = !e[h]; if (!e.L && !e.R) e[h === 'L' ? 'R' : 'L'] = true; change({ ...e, listen: false }); }; $('mL').onclick = () => hand('L'); $('mR').onclick = () => hand('R');
$('tp').onclick = () => { const l = [0, .5, .75, 1]; change({ tempo: l[(l.indexOf(run.ex.tempo) + 1) % 4], listen: false }); };
$('quit').onclick = quit;
$('recam').onclick = async () => { mute(); run.phase = 'off'; io.drawn = false; if (!io.cam) await media(); if (io.cam) { await frame1(); setup(true); } else load(run.ex); };
addEventListener('keydown', e => { if ($('play').hidden) return; if (e.key === 'Escape') quit(); if (e.target.tagName === 'BUTTON') return; if (e.key === ' ') pause(); if (e.key === 'ArrowRight') hop(1); if (e.key === 'ArrowLeft') hop(-1); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (run.on) pause(true); mute(); } else if (run.on) { io.ctx?.resume(); $('vid').play().catch(() => {}); lastT = 0; } });

// ---------- drawing ----------
const cv = $('cv'), g = cv.getContext('2d'); let W = 0, H = 0, V = null, lastT = 0, bgKey = '';
const live = () => io.cam && io.q && !io.drawn;
const view = { split: store.get('split') ?? .52, zoom: store.get('zoom') || 1, x: 0, y: 0, ...(store.get('pan') || {}) };   // where the divider is, and how the camera picture is zoomed and moved
function size() { const r = Math.min(3, devicePixelRatio || 1); W = innerWidth; H = innerHeight; for (const c of [cv, $('bg')]) { c.width = W * r; c.height = H * r; } g.setTransform(r, 0, 0, r, 0, 0); bgKey = ''; if (run.on) range(); }
function range() {                       // drawn keys: fit what this exercise needs, at least two octaves
  const S = run.song, ps = S.n.filter(n => n[0] >= run.t0 && n[0] < run.t1 && (n[3] ? run.ex.R : run.ex.L)).map(n => n[2]); let a = Math.floor(kx(Math.min(...ps, 200) - 1)) - .5, b = Math.ceil(kx(Math.max(...ps, 0) + 1)) + .5; if (!ps.length) { a = REF; b = REF + 14; }
  a = Math.max(12, Math.floor(a)); b = Math.min(64, Math.ceil(b)); while (b - a < 14) { a--; b++; }
  const kw = W / (b - a), h = H * (1 - view.split), kh = Math.min(h, kw * KD * 1.15); V = { a, b, kw, y: H - kh, h: kh, s: kh / KD }; bgKey = ''; place();
}
// The camera picture is only ever scaled evenly, turned and moved, so nothing in it is bent or stretched.
function place() {
  const on = live() && !$('play').hidden; $('shot').style.visibility = on ? 'visible' : 'hidden'; $('bg').style.visibility = on ? 'hidden' : 'visible'; if (!V) return; V.live = on;
  if (on) {
    const v = $('vid'), vw = v.videoWidth || 16, vh = v.videoHeight || 9; V.y = Math.round(H * view.split); V.h = H - V.y;
    const k = W / vw * view.zoom, w = vw * k, h = vh * k; if (h < V.h) { V.y = Math.round(H - h); V.h = H - V.y; } V.H = homography(FLAT, io.q);
    const back = [0, 7, 14].map(x => flip(apply(V.H, REF + x, 0))[1] * h), top = Math.min(...back);                       // rest position: the keys start right under the divider
    const lim = (p, lo) => clamp(p, Math.min(lo, 0), 0), x = lim((W - w) / 2 + view.x * W, W - w), y = lim(8 - top + view.y * H, V.h - h);
    view.x = (x - (W - w) / 2) / W; view.y = clamp(view.y, (Math.min(V.h - h, 0) - 8 + top) / H, (top - 8) / H); V.cam = [x, y + V.y, w, h]; V.top = top;
    const c = $('shot').style; c.top = V.y + 'px'; v.style.width = w + 'px'; v.style.height = h + 'px'; v.style.transform = io.rot ? `translate(${x + w}px,${y + h}px) rotate(180deg)` : `translate(${x}px,${y}px)`;
    V.kw = Math.abs(at2(kx(65) + .5, 1)[0] - at2(kx(60) - .5, 1)[0]) / 4;
  }
  $('pull').style.top = V.y - 22 + 'px';
}
const at2 = (x, y) => { if (!V.live) return [X(x), Y(y)]; const p = flip(apply(V.H, x, y)), c = V.cam; return [c[0] + p[0] * c[2], c[1] + p[1] * c[3]]; };   // a point on the keyboard -> the screen
const X = x => (x - V.a) * V.kw, Y = y => V.y + y * V.s;
const lane = p => { if (!V.live) return [X(kx(p)), V.kw]; const a = at2(kx(p) - .5, .6)[0], b = at2(kx(p) + .5, .6)[0]; return [(a + b) / 2, Math.abs(b - a)]; };   // where a key's notes fall
function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function shape(c, p) {                   // outline of a key as you see it, black keys cut out of white ones
  const [x, , w] = keyRect(p), r = x + w, pts = [], add = (a, b) => pts.push([a, b]);
  if (isBlack(p)) { add(x, 0); add(r, 0); add(r, KB); add(x, KB); }
  else { const l = isBlack(p - 1) ? kx(p - 1) + BW / 2 : x, e = isBlack(p + 1) ? kx(p + 1) - BW / 2 : r; add(l, 0); add(e, 0); add(e, KB); add(r, KB); add(r, KD); add(x, KD); add(x, KB); add(l, KB); }
  c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...(V.live ? at2(...q) : [X(q[0]), Y(q[1])]))); c.closePath();
}
function spot(p, r) {                    // where the finger number goes: near the front of the key, but always on the screen
  for (const y of isBlack(p) ? [2.9, 2, 1.2, .6] : [5.2, 4.7, 4.2, 2.6, 1.4, .7]) { const q = at2(kx(p), y); if (q[1] < H - r - 4 && q[1] > V.y + r) return q; } return at2(kx(p), .7);
}
const each = f => { for (let p = 12; p < 128; p++) { if (V.live) { const c = lane(p); if (c[0] > -c[1] && c[0] < W + c[1]) f(p); } else { const x = kx(p); if (x > V.a - .5 && x < V.b + .5) f(p); } } };
function drawBg() {
  const key = [W, H, V.a, V.b].join(); if (key === bgKey) return; bgKey = key; const c = $('bg').getContext('2d'), r = $('bg').width / W; c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = '#120e15'; c.fillRect(0, 0, W, H);
  each(p => { if (isBlack(p)) { c.fillStyle = '#ffffff07'; c.fillRect(X(kx(p) - BW / 2), 0, BW * V.kw, V.y); } else if (p % 12 === 0) { c.fillStyle = '#ffffff14'; c.fillRect(X(kx(p) - .5), 0, 1, V.y); } });
  each(p => { if (!isBlack(p)) { shape(c, p); c.fillStyle = '#e9e1d3'; c.fill(); c.strokeStyle = '#8b8290'; c.lineWidth = 1; c.stroke(); } }); each(p => { if (isBlack(p)) { shape(c, p); c.fillStyle = '#221b27'; c.fill(); } });
}
function paint(now) {
  const S = run.song; if (V.live !== !!live()) place(); if (!V.live) drawBg();
  g.clearRect(0, 0, W, H); if (V.live) { g.fillStyle = '#120e15'; g.fillRect(0, 0, W, V.y); each(p => { if (isBlack(p)) { const c = lane(p); g.fillStyle = '#ffffff07'; g.fillRect(c[0] - c[1] * BW / 2, 0, c[1] * BW, V.y); } }); } const top = $('bar').offsetHeight + 22, px = Math.max((V.y - top * .5) / (run.ex.tempo ? 4.5 : 3.6), 54) / S.q, yOf = t => V.y - (t - run.pos) * px;
  g.save(); g.beginPath(); g.rect(0, 0, W, V.y); g.clip(); g.fillStyle = '#ffffff1c'; for (let b = run.ex.a; b <= run.ex.b; b++) { const t = b < run.ex.b ? S.bars[b] : run.t1, y = yOf(t); if (y > 0 && y < V.y) g.fillRect(0, y, W, 1); }
  const hot = new Map(), soon = new Map(), hold = new Map();
  S.n.forEach((n, i) => {
    const past = n[0] >= run.t1; if (n[0] > run.t1 + S.q * 6) return; const mine = n[3] ? run.ex.R : run.ex.L, y1 = yOf(n[0]), y0 = yOf(n[0] + (past ? n[1] : Math.min(n[1], run.t1 - n[0]))); if (y0 > V.y || y1 < 0 || !mine) return;
    const blk = isBlack(n[2]), ln = lane(n[2]), w = (blk ? BW : .8) * ln[1], x = ln[0] - w / 2, h = Math.max(6, y1 - y0 - 3);
    rr(g, x, y1 - h - 1, w, h, Math.min(7, w / 3)); if (past) { g.fillStyle = '#4a4050'; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; return; } g.fillStyle = col(n[3]); g.globalAlpha = blk ? .82 : 1; g.fill(); g.globalAlpha = 1; if (n[4] && w > 13 && h > 17) { g.fillStyle = '#120e15'; g.font = '700 14px Figtree,sans-serif'; g.textAlign = 'center'; g.fillText(n[4], x + w / 2, y1 - 7); }
  });
  g.restore(); g.fillStyle = '#120e15'; g.fillRect(0, 0, W, $('bar').offsetHeight + 25); g.fillStyle = '#f4ecdc55'; g.fillRect(0, V.y - 1, W, 2);
  const key = (p, h, fill, f, line) => { const c = col(h); shape(g, p); if (fill) { g.globalAlpha = fill; g.fillStyle = c; g.fill(); g.globalAlpha = 1; } g.lineWidth = line; g.strokeStyle = c; g.stroke(); if (f && V.kw > 15) { const r = clamp(V.kw * .3, 9, 20), [x, y] = spot(p, r); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill ? '#120e15' : '#120e15aa'; g.fill(); g.fillStyle = c; g.font = `700 ${r * 1.35}px Figtree,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f, x, y + 1); g.textBaseline = 'alphabetic'; } };
  const go = run.phase === 'go' || run.phase === 'pause';
  if (go && (run.ex.listen || run.ex.tempo)) {
    for (const s of run.steps) for (const i of s.ids) { const n = S.n[i], d = run.pos - n[0]; if (d >= 0 && d < Math.min(n[1], S.q * 2)) { if (run.ex.listen || !s.hit.has(n[2])) hot.set(n[2], n); } else if (d < 0 && d > -S.q * .7 && !soon.has(n[2])) soon.set(n[2], n); }
  } else if (go) {
    const s = run.steps[run.k], nx = run.steps[run.k + 1]; if (s) for (const i of s.ids) if (!s.hit.has(S.n[i][2])) hot.set(S.n[i][2], S.n[i]);
    for (const q of run.steps.slice(Math.max(0, run.k - 16), run.k)) for (const i of q.ids) { const n = S.n[i]; if (s && n[1] > S.q && n[0] + n[1] > s.t && !hot.has(n[2]) && s.ids.every(j => S.n[j][3] !== n[3] || Math.abs(S.n[j][2] - n[2]) <= 14)) hold.set(n[2], n); }   // keep these down
    if (nx) for (const i of nx.ids) if (!hot.has(S.n[i][2])) soon.set(S.n[i][2], S.n[i]);
  }
  g.save(); if (V.live) { g.beginPath(); g.rect(0, V.y, W, V.h); g.clip(); }
  const pulse = .62 + .16 * Math.sin(now * 5);
  for (const layer of [0, 1]) { hold.forEach((n, p) => { if (isBlack(p) == layer) key(p, n[3], .3, 0, 1); }); soon.forEach((n, p) => { if (isBlack(p) == layer) key(p, n[3], 0, V.kw > 24 ? n[4] : 0, 2); }); hot.forEach((n, p) => { if (isBlack(p) == layer) key(p, n[3], run.ex.listen ? .7 : pulse, n[4], 3); }); }
  for (const p in run.glow) { const a = 1 - (now - run.glow[p]) / .45; if (a > 0) { shape(g, +p); g.globalAlpha = a * .85; g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1; } }
  for (const p in run.flash) { const a = 1 - (now - run.flash[p]) / .8; if (a > 0) { const r = Math.min(12, V.kw * .28), [x, y] = spot(+p, r); shape(g, +p); g.globalAlpha = a; g.fillStyle = css.bad; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); g.globalAlpha = 1; } }
  g.restore();
  if (go && run.pos < run.t0 && (run.ex.tempo || run.ex.listen)) { const left = Math.ceil((run.t0 - run.pos) / S.q), f = 1 - ((run.t0 - run.pos) / S.q % 1); for (let i = 0; i < Math.round(run.lead / S.q); i++) { g.beginPath(); g.arc(W / 2 + (i - (run.lead / S.q - 1) / 2) * 34, V.y * .5, i === run.lead / S.q - left ? 13 - f * 5 : 7, 0, 7); g.fillStyle = i <= run.lead / S.q - left ? css.ink : '#6f647488'; g.fill(); } }
  const N = run.steps.length, at = here(), gap = Math.min(18, (W - 48) / N), dy = $('bar').offsetHeight + 14, x0 = W / 2 - gap * (N - 1) / 2;   // one dot per note: played, now, still to come
  run.steps.forEach((s, i) => { const now = i === at && run.phase !== 'card', big = now ? Math.max(5.5, Math.min(7, gap * .6)) : Math.min(4, gap * .36); g.beginPath(); g.arc(x0 + i * gap, dy, Math.max(1, big), 0, 7); g.fillStyle = now ? css.R : i < at || run.phase === 'card' ? (s.ok ? css.ink : '#a08f7a') : '#5a4f61'; g.fill(); });
  if (run.phase === 'pause') { const x = W / 2, y = (V.y + dy) / 2 + 6, r = Math.min(38, (V.y - dy) / 2 - 6); if (r > 10) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = css.ink; g.fill(); g.beginPath(); g.moveTo(x - r * .3, y - r * .45); g.lineTo(x + r * .5, y); g.lineTo(x - r * .3, y + r * .45); g.closePath(); g.fillStyle = '#120e15'; g.fill(); } }
  if (io.mic && go && !run.ex.listen) { const v = clamp(io.vu || 0, 0, 1); g.beginPath(); g.arc(W - 14, V.y - 14, 3 + v * 7, 0, 7); g.fillStyle = '#f4ecdc88'; g.fill(); }   // it hears you
}
function tick() {
  requestAnimationFrame(tick); if (!run.on || $('play').hidden || !V) return; const now = clock(), dt = Math.min(.1, now - (lastT || now)); lastT = now; const S = run.song, ex = run.ex;
  if (run.phase === 'go') {
    if (io.mic && !ex.listen && now > io.deaf && now - (io.t || 0) > .022) { io.t = now; io.an.getFloatTimeDomainData(io.buf); let m = 0; for (let i = io.buf.length - 1024; i < io.buf.length; i++) m = Math.max(m, Math.abs(io.buf[i])); io.vu = Math.max((io.vu || 0) * .9, m * 4); strike(io.ear.process(io.buf, now), now); }
    if (ex.tempo || ex.listen) {
      const rate = S.bpm / 60 * S.q * (ex.listen ? .85 : ex.tempo), was = run.pos; run.pos += dt * rate;
      if (ex.listen) for (const s of run.steps) if (s.t > was - .001 && s.t <= run.pos && !s.st) { s.st = 1; for (const i of s.ids) { const n = S.n[i], tn = S.n.some(m => m[0] === n[0] && m[2] > n[2] && m[3]); tone(n[2], Math.min(3, Math.max(n[1], S.q) / rate), n[3] ? (tn ? .4 : .55) : .45); } }
      if (ex.tempo) for (const s of run.steps) if (!s.st && (run.pos - s.t) / rate > .36) s.st = 2;
      const k = here(); if (k !== run.k) { run.k = k; ui(); }
      if (run.pos > run.t1 + (ex.listen ? 0 : rate * .4)) end();
    } else {
      const s = run.steps[run.k]; if (s) { const d = s.t - run.pos; run.pos = Math.abs(d) < .01 ? s.t : run.pos + d * (1 - Math.exp(-dt * 11)); }
    }
  }
  if (V && run.on) { if (run.phase === 'go') watch(now); paint(now); }
}
const saveView = () => { store.set('split', +view.split.toFixed(3)); store.set('zoom', +view.zoom.toFixed(3)); store.set('pan', { x: view.x, y: view.y }); };
let grab = null; $('pull').addEventListener('pointerdown', e => { grab = e.clientY - H * view.split; try { $('pull').setPointerCapture(e.pointerId); } catch {} });
$('pull').addEventListener('pointermove', e => { if (grab === null) return; view.split = clamp((e.clientY - grab) / H, 0, .8); if (view.split < .06) view.split = 0; range(); });
for (const t of ['pointerup', 'pointercancel']) $('pull').addEventListener(t, () => { grab = null; saveView(); });
$('pull').addEventListener('keydown', e => { const d = { ArrowUp: -.05, ArrowDown: .05 }[e.key]; if (d) { view.split = clamp(view.split + d, 0, .8); range(); saveView(); e.preventDefault(); } });
const touch = new Map(); let moved = 0, lastTap = 0;
function zoomAt(f, px, py) {            // the spot between the fingers stays put
  const c = V.cam, z = clamp(view.zoom * f, 1, 5), k = z / view.zoom; view.zoom = z;
  view.x = (px - (px - c[0]) * k - (W - c[2] * k) / 2) / W; view.y = (py - (py - c[1]) * k - V.y - 8 + V.top * k) / H; place();
}
cv.addEventListener('pointerdown', e => { if (!V) return; if (e.clientY < V.y) { if (run.phase === 'pause') pause(false); return; } touch.set(e.pointerId, [e.clientX, e.clientY]); if (touch.size === 1) moved = 0; try { cv.setPointerCapture(e.pointerId); } catch {} });
cv.addEventListener('pointermove', e => {
  const o = touch.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY], q = [...touch].find(([id]) => id !== e.pointerId); moved += Math.hypot(n[0] - o[0], n[1] - o[1]); touch.set(e.pointerId, n); if (!V.live || moved < 8) return;
  if (q) { const b = q[1], d0 = Math.hypot(o[0] - b[0], o[1] - b[1]), d1 = Math.hypot(n[0] - b[0], n[1] - b[1]); if (d0 > 10) zoomAt(d1 / d0, (n[0] + b[0]) / 2, (n[1] + b[1]) / 2); view.x += (n[0] - o[0]) / 2 / W; view.y += (n[1] - o[1]) / 2 / H; }
  else { view.x += (n[0] - o[0]) / W; view.y += (n[1] - o[1]) / H; } place();
});
cv.addEventListener('wheel', e => { if (V?.live && e.clientY > V.y) { zoomAt(Math.exp(-e.deltaY * .002), e.clientX, e.clientY); saveView(); } }, { passive: true });
cv.addEventListener('pointercancel', e => touch.delete(e.pointerId));
cv.addEventListener('pointerup', e => {
  if (!touch.delete(e.pointerId)) return; if (moved > 8) return saveView();
  if (V.live) { if (clock() - lastTap < .35) { Object.assign(view, { zoom: 1, x: 0, y: 0 }); place(); saveView(); } lastTap = clock(); }   // double tap: back to the whole picture
  let hit = null; each(p => { shape(g, p); const k = cv.width / W; if (g.isPointInPath(e.clientX * k, e.clientY * k)) hit = p; }); if (hit === null) return; if (!io.mic) tone(hit, .5, .5); strike([{ p: hit, s: 1 }], clock(), true);
});

// ---------- matching the camera to the keyboard ----------
const sc = $('sc'), z = sc.getContext('2d'); let drag = null, seeking = 0;
const flip = p => io.rot ? [1 - p[0], 1 - p[1]] : p;
function setup(byHand) { mute(); run.on = false; io.hand = !!byHand; io.sure = false; io.go = 0; seeking = 0; io.from = clock(); show('set'); for (const k of ['done', 'rot', 'off', 'hint']) $(k).hidden = !byHand; $('say').textContent = byHand ? 'on middle C' : 'Show me the keys'; $('dot').hidden = !byHand; if (!io.q) io.q = [[.2, .35], [.8, .35], [.8, .75], [.2, .75]]; requestAnimationFrame(setTick); }
function auto() {                        // look for the keys; a good match is used straight away
  Finder.grab($('vid')); let f = null; if (store.get('rear') && Finder.score(io.q) > .6) { f = Finder.refine(io.q, .01); f.r = io.rot; } if (!f || f.s < .67) f = Finder.find();
  if (f && f.s >= .67) { io.q = f.q; io.rot = f.r; io.sure = true; io.good = f.s; if (!io.hand) io.go = clock() + .7; }
}
function start() { Object.assign(view, { zoom: 1, x: 0, y: 0 }); store.set('rear', io.q); store.set('rearRot', io.rot); io.touched = false; looked = clock() + 2; back(); }
function fit() { const v = $('vid'), a = v.videoWidth / v.videoHeight || 16 / 9, w = Math.min(innerWidth, innerHeight * a), h = w / a; return [(innerWidth - w) / 2, (innerHeight - h) / 2, w, h]; }
function setTick(ts) {
  if ($('set').hidden) return; requestAnimationFrame(setTick); const r = Math.min(2, devicePixelRatio || 1); if (sc.width !== Math.round(innerWidth * r) || sc.height !== Math.round(innerHeight * r)) { sc.width = Math.round(innerWidth * r); sc.height = Math.round(innerHeight * r); }
  if (!io.sure && !drag && !io.touched && ts - seeking > 900) { seeking = ts + 1; setTimeout(auto, 30); }      // keep looking while the phone is being placed
  if (io.go && clock() > io.go) { io.go = 0; return start(); } if (!io.hand && !io.sure && clock() - io.from > 5) $('hint').hidden = $('off').hidden = false;
  const [x, y, w, h] = fit(); z.setTransform(r, 0, 0, r, 0, 0); z.fillStyle = '#000'; z.fillRect(0, 0, innerWidth, innerHeight); z.save(); if (io.rot) { z.translate(innerWidth, innerHeight); z.rotate(Math.PI); } z.drawImage($('vid'), x, y, w, h); z.restore();
  if (!io.sure && !io.hand) { const t = ts / 1400 % 1, X0 = x + w * t; const G = z.createLinearGradient(X0 - w * .18, 0, X0, 0); G.addColorStop(0, '#ffd84a00'); G.addColorStop(1, '#ffd84a66'); z.fillStyle = G; z.fillRect(X0 - w * .18, y, w * .18, h); return; }
  const M = homography(FLAT, io.q), P = (a, b) => { const p = flip(apply(M, a, b)); return [x + p[0] * w, y + p[1] * h]; }, poly = a => { z.beginPath(); a.forEach((p, i) => z[i ? 'lineTo' : 'moveTo'](...P(...p))); z.closePath(); };
  z.lineWidth = 1.5; for (let p = 48; p < 72; p++) { const [a, b, c, d] = keyRect(p); poly([[a, b], [a + c, b], [a + c, b + d], [a, b + d]]); if (isBlack(p)) { z.fillStyle = '#4fb8ff55'; z.fill(); } z.strokeStyle = io.sure ? '#ffd84a' : '#f4ecdc'; z.stroke(); }
  if (!io.hand) return;
  const c = P(kx(60), 5.2); z.beginPath(); z.arc(...c, Math.max(7, w * .013), 0, 7); z.fillStyle = css.R; z.fill(); z.lineWidth = 2; z.strokeStyle = '#120e15'; z.stroke();
  io.q.forEach(q => { const p = flip(q); z.beginPath(); z.arc(x + p[0] * w, y + p[1] * h, 13, 0, 7); z.fillStyle = '#120e1599'; z.fill(); z.strokeStyle = css.ink; z.lineWidth = 3; z.stroke(); });
}
sc.addEventListener('pointerdown', e => { if (!io.hand) return; const [x, y, w, h] = fit(), m = [e.clientX, e.clientY]; let k = -1, best = 44; io.q.forEach((q, i) => { const p = flip(q), d = Math.hypot(x + p[0] * w - m[0], y + p[1] * h - m[1]); if (d < best) { best = d; k = i; } }); drag = { k, m, q: io.q.map(p => [...p]) }; io.touched = true; try { sc.setPointerCapture(e.pointerId); } catch {} });
sc.addEventListener('pointermove', e => { if (!drag) return; const [, , w, h] = fit(), s = io.rot ? -1 : 1, dx = (e.clientX - drag.m[0]) / w * s, dy = (e.clientY - drag.m[1]) / h * s; io.q = drag.q.map((p, i) => drag.k < 0 || drag.k === i ? [p[0] + dx, p[1] + dy] : p); });
const drop = () => { if (!drag) return; drag = null; Finder.grab($('vid')); const f = Finder.refine(io.q, .015); if (f.s > .66) { io.q = f.q; io.sure = true; } };   // snaps on when close enough
sc.addEventListener('pointerup', drop); sc.addEventListener('pointercancel', drop);
$('rot').onclick = () => { io.rot ^= 1; io.q = io.q.map(p => [1 - p[0], 1 - p[1]]); io.touched = true; };
$('done').onclick = () => { Finder.grab($('vid')); io.good = Finder.score(io.q); start(); };
$('off').onclick = () => { io.drawn = true; io.touched = false; $('vid').srcObject?.getVideoTracks().forEach(t => t.stop()); io.cam = false; back(); };
function back() { if (run.ex && run.resume === run.base) { show('play'); run.on = true; load(run.ex); } else practise(); run.resume = run.base; }

addEventListener('resize', () => { size(); if (!$('home').hidden) home(); }); size(); home(); requestAnimationFrame(tick);
