/* ---------------------------------------------------------------------------
   scenes.js : ready-made rigs. "now" is rebuilt from the setup photo.
   x runs left to right, z runs back (-) to front (+), in centimetres.
--------------------------------------------------------------------------- */
(function (g) {
  const R = (g.RIG = g.RIG || {});
  const blank = () => ({ v: 1, nodes: [], conns: [], custom: [], owned: {} });
  R.blank = blank;

  function base() {
    const s = blank();
    const n = (id, type, x, z, extra) => s.nodes.push(Object.assign({ id, type, x, z, rot: 0, set: {} }, extra || {}));
    n("mk", "microkorg", 14, 0, { bat: null });
    n("mc", "microcosm", -26, -2);
    n("rc", "rc1", -18, -28);
    n("dr", "dr40", -40, -30, { bat: "eneloop" });
    n("ph", "iphone", -26, 14);
    n("mic", "sm58", 28, -28);
    const l = (a, ap, b, bp, prefer, ad) => {
      const c = R.link(s, { n: a, p: ap }, { n: b, p: bp }, prefer);
      if (c && ad) c.adB = ad;
      return c;
    };
    l("mic", "xlr", "mk", "in1", "xlrts");
    l("ph", "usbc", "mk", "in2", "usbcaux", ["mini_trs"]);
    l("mk", "phones", "mc", "in", "trs");
    l("mc", "outL", "rc", "inA", "tspatch");
    l("mc", "outR", "rc", "inB", "tspatch");
    l("rc", "outA", "dr", "inL", "tspatch");
    l("rc", "outB", "dr", "inR", "tspatch");
    l("mc", "midiout", "mk", "midiin", "midi");
    return { s, n, l };
  }
  function wall(o, withKorg) {
    o.n("wall", "wall9", -8, -46); o.n("daisy", "daisy", 8, -38);
    o.l("wall", "out", "daisy", "in");
    o.l("daisy", "o1", "mc", "dc"); o.l("daisy", "o2", "rc", "dc");
    if (withKorg) o.l("daisy", "o5", "mk", "dc");
  }

  R.SCENES = [
    { id: "now", t: "My rig today", d: "Rebuilt from your photo: wall adapter, daisy chain to all three.", make() { const o = base(); wall(o, true); return o.s; } },
    { id: "korgaa", t: "microKORG on eneloops", d: "Pedals stay on the wall adapter, the synth runs on six AAs.", make() { const o = base(); wall(o, false); o.s.nodes.find(n => n.id === "mk").bat = "eneloop"; return o.s; } },
    { id: "battery", t: "Everything on battery", d: "10,000 mAh bank with two USB cables for the pedals, eneloops in the rest.", make() { const o = base(); wall(o, true); return R.plan(o.s, "one", { microcosm: true, rc1: true, microkorg: true, dr40: true, mkFrom: "cells", hours: 4, cell: "eneloop" }).st; } },
    { id: "sync", t: "All on one tempo", d: "GarageBand leads over Bluetooth MIDI. An RC-5 replaces the RC-1 so the loops lock too.", make() {
      const o = base(), s = o.s;
      s.conns = s.conns.filter(c => !(c.a.n === "mc" && c.a.p === "midiout"));
      s.nodes.find(n => n.id === "rc").type = "rc5";
      s.nodes.find(n => n.id === "ph").set = { sendClock: "on", monoAudio: "on" };
      s.nodes.find(n => n.id === "mc").set = { inputMode: "stereo", sendClock: "off" };
      o.n("widi", "widi", 6, -24);
      o.l("ph", "bt", "widi", "bt"); o.l("widi", "out", "mk", "midiin"); o.l("mk", "midiout", "widi", "in");
      o.l("mk", "midithru", "mc", "midiin", "midi"); o.l("mc", "midiout", "rc", "midiin", "midi35");
      wall(o, true); return s;
    } },
    { id: "blank", t: "Empty table", d: "Start from nothing.", make: blank }
  ];
})(typeof window !== "undefined" ? window : globalThis);

/* ---------- table layout helpers (no graphics) ---------- */
(function (g) {
  const R = g.RIG;
  R.TABLE = { x0: -90, x1: 90, z0: -68, z1: 38 };
  R.GRID = 2;
  R.foot = (d, rot) => (rot % 2 ? [d.size[2] / 2, d.size[0] / 2] : [d.size[0] / 2, d.size[2] / 2]);
  R.overlaps = (st, id, d, x, z, rot, gap) => st.nodes.some(m => {
    if (m.id === id) return false;
    const [a, b] = R.foot(d, rot), [c, e] = R.foot(R.def(m.type, st), m.rot || 0);
    return Math.abs(m.x - x) < a + c + gap && Math.abs(m.z - z) < b + e + gap;
  });
  R.inTable = (d, x, z, rot) => { const [a, b] = R.foot(d, rot), t = R.TABLE; return x - a >= t.x0 && x + a <= t.x1 && z - b >= t.z0 && z + b <= t.z1; };
  R.freeSpot = (st, d) => {
    const back = d.cat === "power" || d.cat === "util", ox = back ? 0 : 0, oz = back ? -46 : -14; let best = null, bd = 1e9;
    for (const gap of [5, 2, 0.5]) {
      for (let x = -86; x <= 86; x += 2) for (let z = -64; z <= 34; z += 2) {
        const s = Math.hypot(x - ox, (z - oz) * 1.6); if (s >= bd || !R.inTable(d, x, z, 0) || R.overlaps(st, null, d, x, z, 0, gap)) continue;
        bd = s; best = [x, z];
      }
      if (best) return best;
    }
    return [0, -40];
  };
})(typeof window !== "undefined" ? window : globalThis);
