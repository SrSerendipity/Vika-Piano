// Progress: how well each bar of the song is known. No DOM, no sound.
// Per bar: 0 new, 2 right hand, 3 left hand, 4 both hands, 5 in time but slower, 6 at full speed.
const LEARNED = 6;
class Tutor {
  constructor(song, saved) {
    const n = song.bars.length, s = saved && saved.lv && saved.lv.length === n ? saved : {};
    this.lv = s.lv ? [...s.lv] : Array(n).fill(0); this.t = s.t || 0;
    this.end = Math.min(n, s.end || 2); this.hands = s.hands || 'R'; this.tempo = s.tempo || 0;   // where the player left the controls: right hand only to begin with
  }
  save() { return { lv: this.lv, end: this.end, hands: this.hands, tempo: this.tempo, t: this.t = Date.now() }; }
  get progress() { return this.lv.reduce((a, b) => a + b, 0) / (LEARNED * this.lv.length); }
  // after playing bars 0..ex.b: remember it, and say what would be a good next step
  result(ex, acc, other) {
    if (acc >= .8) { const v = ex.tempo ? (ex.tempo >= 1 ? 6 : 5) : ex.L && ex.R ? 4 : ex.R ? 2 : 3; for (let i = 0; i < ex.b; i++) this.lv[i] = Math.max(this.lv[i], ex.L && ex.R ? v : Math.min(v, 3)); }
    return acc >= .9 ? (other ? 'hand' : 'more') : acc < .6 && ex.b > 1 ? 'less' : null;
  }
}
if (typeof module !== 'undefined') module.exports = { Tutor };
