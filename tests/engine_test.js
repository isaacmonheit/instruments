// Run from the instruments folder:  deno test --allow-read tests/
import "../js/catalog.js";
import "../js/engine.js";
import "../js/scenes.js";
const R = globalThis.RIG;
const eq = (a, b, m) => { if (a !== b) throw new Error((m || "") + " expected " + JSON.stringify(b) + ", got " + JSON.stringify(a)); };
const near = (a, b, tol, m) => { if (Math.abs(a - b) > tol) throw new Error((m || "") + " expected about " + b + ", got " + a); };
const ok = (v, m) => { if (!v) throw new Error(m || "expected truthy"); };
const scene = id => R.SCENES.find(s => s.id === id).make();
const has = (res, re, sev) => res.issues.some(i => re.test(i.t) && (!sev || i.sev === sev));
const node = (s, t) => s.nodes.find(n => n.type === t);
const mk = (...types) => { const s = R.blank(); types.forEach((t, i) => s.nodes.push({ id: t, type: t, x: i * 30, z: 0, rot: 0, set: {} })); return s; };

Deno.test("catalog is internally consistent", () => {
  for (const [id, d] of Object.entries(R.GEAR)) {
    const ids = d.ports.map(p => p.id);
    eq(new Set(ids).size, ids.length, id + " duplicate port ids");
    d.ports.forEach(p => ok(p.lead ? R.PLUGS[p.lead] : R.JACKS[p.jack], id + "." + p.id + " connector"));
    (d.routes || []).forEach(r => r.from.concat(r.to).forEach(x => ok(ids.includes(x), id + " route " + x)));
    if (d.load) ok(ids.includes(d.load.port), id + " load port");
    if (d.supply) Object.keys(d.supply.outs).forEach(x => ok(ids.includes(x), id + " outlet " + x));
    (d.specs || []).forEach(r => { ok(R.CONF[r[2]], id + " conf " + r); ok(!r[3] || R.SOURCES[r[3]], id + " src " + r[3]); });
    (d.sources || []).forEach(k => ok(R.SOURCES[k], id + " source " + k));
  }
});
Deno.test("every starter scene has all its cables and no failures", () => {
  const want = { now: 12, korgaa: 11, battery: 10, sync: 16, blank: 0 };
  for (const s of R.SCENES) {
    const st = s.make(), r = R.evaluate(st);
    eq(st.conns.length, want[s.id], s.id + " cable count");
    eq(r.count.fail, 0, s.id + " " + JSON.stringify(r.issues.filter(i => i.sev === "fail")));
  }
});
Deno.test("today's rig: load on the wall adapter", () => {
  const s = scene("now"), r = R.evaluate(s), o = r.supplies.wall.outs[0];
  eq(Math.round(o.mA), 450 + 95 + 600); eq(o.cap, 1700);
  eq(r.shared.length, 1); eq(r.shared[0].names.length, 3);
  node(s, "wall9").set.mA = 500;
  ok(has(R.evaluate(s), /Overloaded/, "fail"), "500 mA adapter must fail");
});
Deno.test("headphone cable needs the Microcosm in Stereo mode", () => {
  const s = scene("now"); ok(has(R.evaluate(s), /still set to Mono Input/, "warn"));
  node(s, "microcosm").set.inputMode = "stereo";
  const r = R.evaluate(s); ok(!has(r, /still set to Mono Input/)); ok(has(r, /True stereo/, "ok"));
});
Deno.test("phone into a mono jack: left only until Mono Audio is on", () => {
  const s = scene("now"); ok(has(R.evaluate(s), /Only the left channel/, "warn"));
  node(s, "iphone").set.monoAudio = "on"; ok(!has(R.evaluate(s), /Only the left channel/));
});
Deno.test("tempo: Microcosm leads microKORG, but not the other way round", () => {
  const s = scene("now"); eq(R.evaluate(s).midi.follows.mk, "mc");
  s.conns = s.conns.filter(c => R.evalConn(s, c).dom !== "midi");
  R.link(s, { n: "mk", p: "midiout" }, { n: "mc", p: "midiin" });
  const r = R.evaluate(s); eq(r.midi.follows.mc, undefined); ok(has(r, /may not lock/, "warn"));
});
Deno.test("sync scene: phone drives synth, Microcosm and RC-5", () => {
  const r = R.evaluate(scene("sync")); eq(r.midi.follows.mk, "ph"); eq(r.midi.follows.mc, "ph"); eq(r.midi.follows.rc, "ph");
});
Deno.test("runtimes match published figures", () => {
  const s = scene("korgaa"), hrs = id => R.evaluate(s).nodes[id].power;
  eq(hrs("dr").hours, 8.5); node(s, "dr40").set.mode = "2ch44"; eq(hrs("dr").hours, 17);
  node(s, "microkorg").bat = "alkaline"; eq(hrs("mk").hours, 4);
  node(s, "microkorg").bat = "eneloop"; near(hrs("mk").hours, 4.65, 0.05); near(hrs("mk").worst, 3.17, 0.05);
});
Deno.test("10,000 mAh bank runs both pedals for about six hours", () => {
  const s = scene("battery"), r = R.evaluate(s), b = Object.values(r.supplies)[0];
  // by hand: 10 Ah x 3.7 V x 0.85 = 31.45 Wh; 3.6 W/0.87 + 0.855 W/0.80 = 5.21 W
  near(b.hours, 31.45 / (3.6 / 0.87 + 0.855 / 0.8), 0.01); near(b.hours, 6.04, 0.05);
  eq(r.shared.length, 0, "isolated converter should separate the grounds");
  eq(r.session.limiter, "mk");
});
Deno.test("two plain step-up cables on one bank share a ground", () => {
  const s = mk("microcosm", "rc1", "bank10");
  R.link(s, { n: "bank10", p: "a1" }, { n: "microcosm", p: "dc" }, "ripcord"); R.link(s, { n: "bank10", p: "a2" }, { n: "rc1", p: "dc" }, "ripcord");
  eq(R.evaluate(s).shared.length, 1);
});
Deno.test("polarity traps are caught", () => {
  const s = mk("volca", "wall9"); R.link(s, { n: "wall9", p: "out" }, { n: "volca", p: "dc" });
  ok(has(R.evaluate(s), /WRONG POLARITY/, "fail"), "volca on a pedal adapter");
  s.conns[0].adB = ["dcflip"]; ok(!has(R.evaluate(s), /WRONG POLARITY/), "reverser fixes it");
  const t = mk("microcosm", "bankpd"); R.link(t, { n: "bankpd", p: "c1" }, { n: "microcosm", p: "dc" }, "pd9pos");
  ok(has(R.evaluate(t), /WRONG POLARITY/, "fail"), "Adafruit cable on a pedal");
});
Deno.test("the automatic pick is never a wrong-polarity cable", () => {
  const t = mk("microcosm", "bankpd"); const c = R.link(t, { n: "bankpd", p: "c1" }, { n: "microcosm", p: "dc" });
  t.conns = [c]; ok(!has(R.evaluate(t), /WRONG POLARITY/), "picked " + c.cable);
});
Deno.test("400 mA converter on the Microcosm is a warning, not a pass", () => {
  const s = mk("microcosm", "bank10"); R.link(s, { n: "bank10", p: "a1" }, { n: "microcosm", p: "dc" }, "joyo");
  ok(has(R.evaluate(s), /bare minimum/, "warn"));
});
Deno.test("things that cannot connect say why", () => {
  const s = mk("microkorg", "microcosm", "sm58", "rc1");
  const o = R.options(s, { n: "microkorg", p: "midiout" }, { n: "microcosm", p: "in" }); eq(o.list.length, 0); ok(/not sound/.test(o.why));
  const p = R.options(s, { n: "sm58", p: "xlr" }, { n: "microkorg", p: "in1" }); eq(p.list[0].c.cable, "xlrts"); eq(p.list[0].c.adA.length + p.list[0].c.adB.length, 0);
  const q = R.options(s, { n: "microkorg", p: "midiout" }, { n: "microcosm", p: "midiout" }); eq(q.list[0].ev.status, "fail");
});
Deno.test("no power, and RC-1 without OUTPUT A", () => {
  const r = R.evaluate(mk("microcosm", "rc1")); ok(has(r, /No power/, "fail")); ok(has(r, /will not switch on/, "fail"));
});
Deno.test("headphones never pass on the RC-1", () => {
  const s = mk("rc1", "headphones"); R.link(s, { n: "rc1", p: "outA" }, { n: "headphones", p: "plug" });
  ok(has(R.evaluate(s), /Headphones on a line output/, "fail"));
});
Deno.test("planner: every plan powers the pedals and meets the target", () => {
  for (const P of R.PLANS) for (const hours of [2, 4, 8, 12]) {
    const p = R.plan(scene("now"), P.id, { microcosm: true, rc1: true, microkorg: true, dr40: true, mkFrom: "cells", hours, cell: "eneloop" });
    eq(p.res.count.fail, 0, P.id + " " + JSON.stringify(p.res.issues.filter(i => i.sev === "fail")));
    if (P.id !== "iso") p.banks.forEach(b => ok(b.s.hours >= hours - 0.01, P.id + " bank lasts " + b.s.hours));
    ok(!p.st.nodes.some(n => n.type === "wall9"), "old adapter removed");
  }
});
Deno.test("planner: microKORG from the pack", () => {
  const p = R.plan(scene("now"), "iso", { microcosm: true, rc1: true, microkorg: true, mkFrom: "pack", hours: 3 });
  eq(p.res.count.fail, 0); eq(p.res.nodes.mk.power.kind, "ext");
});
Deno.test("shopping list", () => {
  const now = R.parts(scene("now")).rows.filter(r => r.buy); eq(now.length, 0, JSON.stringify(now));
  const b = R.parts(scene("battery")).rows.filter(r => r.buy).map(r => r.id).sort().join(); eq(b, "bank10,joyo,ripcord");
});
Deno.test("phone into the microKORG prefers the TRS adapter you own", () => {
  const own = R.options(mk("iphone", "microkorg"), { n: "iphone", p: "usbc" }, { n: "microkorg", p: "in2" }, 30).list.find(x => x.own);
  eq(own.c.adB.join(), "mini_trs");
});
Deno.test("a phone that sets the tempo is shown as the leader", () => {
  const r = R.evaluate(scene("sync")).midi.rows; eq(r.find(x => /iPhone/.test(x.name)).state, "master");
});
