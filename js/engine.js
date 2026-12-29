/* ---------------------------------------------------------------------------
   engine.js : works out whether a rig will work. No graphics in here.

   State shape
     { nodes:[{id,type,x,z,rot,set:{},bat}], conns:[{id,a:{n,p},b:{n,p},cable,flip,adA,adB}],
       custom:[gear definitions], owned:{} }
   A connection always runs a (source) -> b (destination).
--------------------------------------------------------------------------- */
(function (g) {
  const R = (g.RIG = g.RIG || {});
  const SEV = { ok: 0, tip: 1, warn: 2, fail: 3 };
  R.SEV = SEV;
  const worst = msgs => msgs.reduce((s, m) => (SEV[m.sev] > SEV[s] ? m.sev : s), "ok");
  const M = (sev, t, d, fix) => ({ sev, t, d: d || "", fix: fix || "" });

  /* ---------- lookups ---------- */
  R.def = (type, st) => R.GEAR[type] || ((st && st.custom) || []).find(c => c.id === type) || null;
  R.node = (st, id) => st.nodes.find(n => n.id === id);
  R.port = (st, ref) => {
    const n = R.node(st, ref.n), d = n && R.def(n.type, st);
    return d ? d.ports.find(p => p.id === ref.p) : null;
  };
  R.nodeName = (st, id) => {
    const n = R.node(st, id);
    if (!n) return "?";
    const d = R.def(n.type, st), same = st.nodes.filter(m => m.type === n.type);
    return d.name + (same.length > 1 ? " #" + (same.indexOf(n) + 1) : "");
  };
  R.setting = (st, node, id) => {
    if (node.set && node.set[id] !== undefined) return node.set[id];
    const s = (R.def(node.type, st).settings || []).find(x => x.id === id);
    return s ? s.def : undefined;
  };
  R.connAt = (st, n, p) => st.conns.find(c => (c.a.n === n && c.a.p === p) || (c.b.n === n && c.b.p === p));
  R.h = h => h == null ? "" : h === Infinity ? "unlimited" : h >= 10 ? Math.round(h) + " h" : h >= 1 ? h.toFixed(1).replace(/\.0$/, "") + " h" : Math.max(1, Math.round(h * 60)) + " min";

  /* ---------- does it physically plug in? ---------- */
  R.domainOf = (pa, pb) => {
    const k = [pa.kind, pb.kind];
    const has = x => k.includes(x);
    if (k[0] === k[1]) return k[0] === "multi" ? null : k[0];
    if (has("multi")) {
      if (has("audio")) return "audio";
      if (has("power")) return "power";
      if (has("usb")) return "usb";
    }
    return null;
  };
  const adTakes = (ad, plug) => ad.takes === plug || (ad.also || []).includes(plug);
  const endPlug = (plug, ads) => {
    for (const id of ads || []) { const ad = R.ADAPTERS[id]; if (!ad || !adTakes(ad, plug)) return null; plug = ad.gives; }
    return plug;
  };
  const fits = (plug, port) => !port.lead && R.JACKS[port.jack] && R.JACKS[port.jack].accepts.includes(plug);
  /* every shortest adapter chain (0 to 2 long) that takes this plug into this jack */
  function chains(plug, port, dom) {
    let frontier = [[plug, []]];
    for (let depth = 0; depth <= 2; depth++) {
      const hit = frontier.filter(([p]) => fits(p, port)).map(([, c]) => c);
      if (hit.length) return hit;
      const next = [];
      for (const [p, c] of frontier) for (const id in R.ADAPTERS) {
        const ad = R.ADAPTERS[id];
        if (ad.flip || !ad.dom.includes(dom) || c.includes(id) || !adTakes(ad, p)) continue;
        next.push([ad.gives, c.concat(id)]);
      }
      frontier = next;
    }
    return [];
  }
  const ends = c => { const d = R.CABLES[c.cable]; return c.flip ? [d.ends[1], d.ends[0]] : d.ends; };
  function physical(pa, pb, c) {
    if (c.cable === "lead") {
      const cap = pa.lead ? pa : pb, jack = pa.lead ? pb : pa, ads = pa.lead ? c.adB : c.adA;
      if (jack.lead) return false;
      const p = endPlug(cap.lead, ads);
      return !!p && fits(p, jack);
    }
    if (pa.lead || pb.lead) return false;
    const [ea, eb] = ends(c), qa = endPlug(ea, c.adA), qb = endPlug(eb, c.adB);
    return !!qa && !!qb && fits(qa, pa) && fits(qb, pb);
  }
  R.orient = (st, r1, r2) => {
    const p1 = R.port(st, r1), p2 = R.port(st, r2), dom = R.domainOf(p1, p2);
    if (dom === "power" && p1.kind === "multi") return [r2, r1];
    if (dom === "power" && p2.kind === "multi") return [r1, r2];
    if (dom === "audio" && p1.kind === "multi") return [r1, r2];
    if (dom === "audio" && p2.kind === "multi") return [r2, r1];
    if (p1.dir === "in" && p2.dir !== "in") return [r2, r1];
    if (p1.kind === "usb" && p2.kind === "multi") return [r2, r1];
    return [r1, r2];
  };

  /* Every cable + adapter combination that joins two jacks, best first. */
  R.options = (st, r1, r2, dist) => {
    const [a, b] = R.orient(st, r1, r2), pa = R.port(st, a), pb = R.port(st, b);
    if (!pa || !pb || a.n === b.n) return { a, b, dom: null, list: [], why: "Those two jacks are on the same item." };
    const dom = R.domainOf(pa, pb);
    if (!dom || dom === "ctrl") return { a, b, dom, list: [], why: kindClash(pa, pb) };
    const out = [];
    const add = (cable, flip, adA, adB) => {
      const c = { id: "?", a, b, cable, flip, adA, adB };
      if (!physical(pa, pb, c)) return;
      const ev = R.evalConn(st, c);
      const cd = R.CABLES[cable], own = R.own(st, "cable", cable) > 0, ads = adA.concat(adB);
      let score = SEV[ev.status] * 100 + ads.length * 12 + (own ? 0 : 6) + ads.filter(x => !R.own(st, "adapter", x)).length * 5;
      if (cd.short_len) score += dist != null && dist > 45 ? 8 : -2;
      if (cd.sum) score += 3;
      if (ads.includes("mini_ts")) score += 1; /* on a tie, a TRS adapter is kinder to a stereo output */
      if (cd.conv && cd.conv.iso) score -= 1;
      out.push({ c, ev, score, own });
    };
    if (pa.lead && pb.lead) return { a, b, dom, list: [], why: "Both of these are plugs, so there is no jack to plug into. Use a coupler or a cable between them." };
    if (pa.lead) chains(pa.lead, pb, dom).forEach(ch => add("lead", false, [], ch));
    else if (pb.lead) chains(pb.lead, pa, dom).forEach(ch => add("lead", false, ch, []));
    else for (const id in R.CABLES) {
      const cd = R.CABLES[id];
      if (!cd.dom.includes(dom) || id === "lead") continue;
      const same = cd.ends[0] === cd.ends[1];
      for (const flip of cd.conv || same ? [false] : [false, true]) {
        const [ea, eb] = flip ? [cd.ends[1], cd.ends[0]] : cd.ends;
        for (const ca of chains(ea, pa, dom)) for (const cb of chains(eb, pb, dom)) if (ca.length + cb.length <= 2) add(id, flip, ca, cb);
      }
    }
    out.sort((x, y) => x.score - y.score);
    return { a, b, dom, list: out.slice(0, 14), why: out.length ? "" : "No cable or adapter in the library joins a " + jackName(pa) + " to a " + jackName(pb) + "." };
  };
  const jackName = p => p.lead ? R.PLUGS[p.lead] : R.JACKS[p.jack].name;
  R.jackName = jackName;
  function kindClash(pa, pb) {
    const n = { audio: "audio", midi: "MIDI", power: "power", usb: "USB data", ctrl: "a control pedal input", multi: "USB-C", bt: "Bluetooth" };
    if (pa.kind === "ctrl" || pb.kind === "ctrl") return "One of these is a footswitch or expression jack. It does not carry sound, MIDI or power.";
    const s = [pa.kind, pb.kind];
    if (s.includes("audio") && s.includes("midi")) return "MIDI carries note and tempo data, not sound, so it cannot join an audio jack.";
    if (s.includes("bt")) return "Bluetooth MIDI only links to another Bluetooth MIDI device.";
    return "One side is " + n[pa.kind] + " and the other is " + n[pb.kind] + ". They do not mix.";
  }
  R.own = (st, kind, id) => {
    const k = kind + ":" + id;
    if (st.owned && st.owned[k] !== undefined) return st.owned[k];
    const t = kind === "cable" ? R.CABLES[id] : kind === "adapter" ? R.ADAPTERS[id] : R.def(id, st);
    return (t && t.own) || 0;
  };

  /* ---------- audio: what does this jack do with the current switches? ---------- */
  function portAudio(st, ref) {
    const n = R.node(st, ref.n), p = R.port(st, ref), a = Object.assign({}, p.audio);
    if (n.type === "microkorg" && p.id === "in1") a.level = R.setting(st, n, "in1");
    if (n.type === "microcosm" && p.id === "in") { a.ch = R.setting(st, n, "inputMode"); a.trs = true; a.inst = R.setting(st, n, "inputLevel") === "inst"; }
    if (n.type === "dr40" && p.dir === "in") { const s = R.setting(st, n, "extin"); a.level = s === "line" ? "line" : "mic"; a.phantom = s === "phantom"; }
    return a;
  }
  function evalAudio(st, c, pa, pb) {
    const m = [], A = portAudio(st, c.a), B = portAudio(st, c.b), cd = R.CABLES[c.cable];
    const na = R.node(st, c.a.n), nb = R.node(st, c.b.n), aName = R.nodeName(st, c.a.n), bName = R.nodeName(st, c.b.n);
    if (pa.dir === "out" && pb.dir === "out") return { msgs: [M("fail", "Two outputs joined together", "Both " + pa.label + " and " + pb.label + " send sound out. Nothing will be heard, and the two outputs push against each other.", "Run an output to an input.")], ch: "none" };
    if (pa.dir === "in" && pb.dir === "in") return { msgs: [M("fail", "Two inputs joined together", "Neither end sends any sound.", "Run an output to an input.")], ch: "none" };
    const leadPlug = pa.lead || pb.lead;
    let cond = c.cable === "lead" ? (leadPlug === "ts" ? 1 : 2) : cd.cond;
    const ads = (c.adA || []).concat(c.adB || []);
    ads.forEach(id => { cond = Math.min(cond, R.ADAPTERS[id].cond || 2); });
    const tsAdapter = ads.some(id => R.ADAPTERS[id].cond === 1);
    let ch = "mono";

    /* channels */
    if (A.ch === "stereo") {
      const phoneMono = na.type === "iphone" && R.setting(st, na, "monoAudio") === "on";
      if (cd.sum) { ch = "mono"; m.push(M("ok", "Left and right are mixed to mono", "Nothing is lost.")); }
      else if (B.ch === "stereo" && cond === 2) { ch = "stereo"; m.push(M("ok", "True stereo on one cable", "Tip carries left, ring carries right.")); }
      else if (B.trs && cond === 2) {
        ch = "left";
        m.push(M("warn", bName + " is still set to Mono Input", "The cable is carrying left and right, but the pedal only listens to the left until you switch it. It ships in Mono.", "On the Microcosm: hold Shift + Phrase Looper for 2 s, nudge Activity, choose Stereo. Then set Input Mode to Stereo here."));
      }
      else if (B.ch === "stereo" || B.trs) { ch = "left"; m.push(M("warn", "This cable drops the right channel", "A TS plug in a stereo jack shorts the right side to ground, so you only get the left.", "Use a TRS cable.")); }
      else if (B.ch === "bal") {
        ch = cond === 2 ? "diff" : "left";
        if (cond === 2) m.push(M("warn", "Stereo into a balanced mono input", "The input subtracts right from left. Anything in the middle of the mix (kick, bass, voice) nearly disappears.", 'Use a 3.5 mm to 2 x 1/4" TS Y-cable into two inputs, or a mono summing cable into one.'));
        else m.push(M("warn", "Only the left channel gets through", "The right channel is shorted at the mono plug.", "Use a Y-cable into two inputs."));
      }
      else {
        ch = "left";
        if (phoneMono) { ch = "mono"; m.push(M("ok", "iOS Mono Audio is on", "Left already contains the whole mix, so nothing is lost in this mono jack.")); }
        else m.push(M("warn", "Only the left channel is heard", pb.label + " is a mono jack. " + (tsAdapter || cond === 1 ? "The TS plug also shorts the phone's right channel to ground. Most devices tolerate it, but a TRS adapter is kinder: the right side is just left unconnected." : "With a TRS plug the right channel is simply left unconnected, which is safe."), na.type === "iphone" ? "Free fix: turn on iOS Mono Audio (Settings > Accessibility > Audio), then set it here." : "Use a mono summing cable, or a Y-cable into two inputs."));
      }
    } else if (A.ch === "bal") {
      if (B.ch === "stereo") { m.push(M("warn", "Balanced mic into a stereo jack", "The two sides arrive out of phase.", "Use an XLR to TS cable.")); }
      else if (B.ch === "bal" && cond === 2) m.push(M("ok", "Balanced connection", "Best noise rejection."));
      else m.push(M("ok", "Unbalanced mono", "Fine for short runs. Keep it under about 5 m to avoid hum."));
    } else {
      if (B.trs && B.ch === "stereo") { ch = "left"; m.push(M("warn", "Mono cable into a stereo input", bName + " is set to Stereo, but this only feeds the left side.", 'Set Input Mode back to Mono, or bring in L and R with a 2 x TS to TRS Y-cable.')); }
      else if (B.ch === "stereo" && B.phonesLoad) { ch = "left"; m.push(M("warn", "Mono jack into stereo headphones", "You will hear one ear only.")); }
      else m.push(M("ok", "Mono, unbalanced", cond === 2 && pa.jack === "jts" ? "A TRS cable works here but adds nothing over TS." : ""));
    }

    /* levels */
    if (B.phonesLoad && A.level !== "phones") m.push(M("fail", "Headphones on a line output", na.type === "rc1" ? "BOSS warns that headphones on the RC-1 outputs can be damaged." : "This output is not built to drive headphones.", "Use a jack marked PHONES or HEADPHONES."));
    if (A.level === "mic" && B.level !== "mic") {
      m.push(nb.type === "microkorg" ? M("warn", "Mic into a LINE setting", "The AUDIO IN 1 switch is on LINE, so the mic will be far too quiet.", "Slide the rear switch to MIC, then set it here.")
        : nb.type === "dr40" ? M("warn", "Mic into a LINE setting", "The DR-40 is set to LINE, so the mic will be far too quiet.", "Set EXT IN to MIC.")
        : M("warn", "Mic level is too quiet for this input", bName + " has no mic preamp.", "Go through the microKORG or DR-40 mic input, or add a preamp."));
    }
    if (A.level !== "mic" && B.level === "mic") {
      m.push(B.bias ? M("warn", "This jack puts out +5 V for a condenser mic", "It is not meant for line signals.", "Use AUDIO IN 2 LINE.")
        : M("warn", "Line signal into a MIC setting", "It will distort.", nb.type === "microkorg" ? "Slide the AUDIO IN 1 switch to LINE." : "Set EXT IN to LINE."));
    }
    if (B.phantom && A.level !== "mic") m.push(M("warn", "Phantom power is on", "48 V should not meet a pedal or phone output.", "Set EXT IN to LINE."));
    if (B.phantom && na.type === "sm58") m.push(M("tip", "Phantom power is not needed", "The SM58 ignores it, but it drains the DR-40 much faster."));
    if (A.level === "phones" && B.level === "line" && !B.phonesLoad) m.push(M("tip", "Set the level with the volume control", "A headphone output works as a line source. Start around half and raise it until just below clipping."));
    if (B.inst && A.level !== "mic") m.push(M("tip", "Microcosm Input Level is on Instrument", "A synth is closer to line level. If it distorts, change Input Level to Line (Global Config, Mix knob)."));
    if (nb.type === "dr40" && (na.type === "rc1" || na.type === "rc5")) m.push(M("tip", "Expect to raise the DR-40 input level", "The RC-1 puts out about -20 dBu and the DR-40 LINE input expects +4 dBu, so the meters will look low at first."));
    if (nb.type === "microkorg" && (c.b.p === "in2" || c.b.p === "in1") && na.type !== "sm58") m.push(M("tip", "Pick a program that uses Audio In", "The microKORG does not mix external audio straight through. It feeds oscillator 1 (Audio In) or the vocoder, so on other programs " + aName + " will be silent."));
    return { msgs: m, ch };
  }

  /* ---------- one connection ---------- */
  R.evalConn = (st, c) => {
    const pa = R.port(st, c.a), pb = R.port(st, c.b);
    if (!pa || !pb) return { status: "fail", msgs: [M("fail", "Missing jack")], dom: null };
    const dom = R.domainOf(pa, pb);
    if (!dom || dom === "ctrl") return { status: "fail", dom, msgs: [M("fail", "These do not connect", kindClash(pa, pb))] };
    if (!physical(pa, pb, c)) return { status: "fail", dom, msgs: [M("fail", "It does not physically fit", "This cable and adapter combination does not go from a " + jackName(pa) + " to a " + jackName(pb) + ".", "Pick one of the suggested options.")] };
    let msgs = [], ch = null;
    if (dom === "audio") { const r = evalAudio(st, c, pa, pb); msgs = r.msgs; ch = r.ch; }
    else if (dom === "midi") {
      if (pa.dir === pb.dir) msgs.push(M("fail", pa.dir === "out" ? "MIDI OUT into MIDI OUT" : "MIDI IN into MIDI IN", "Nothing will be received.", "MIDI always runs OUT to IN."));
      else msgs.push(M("ok", "MIDI OUT to IN", "See the Tempo tab for who follows whom."));
    }
    else if (dom === "usb" || dom === "bt") msgs.push(M("ok", dom === "bt" ? "Wireless MIDI link" : "USB data link"));
    else if (dom === "power") {
      if (pa.dir === pb.dir) msgs.push(M("fail", "Two power outputs or two inputs joined", "Never tie two supplies together."));
    }
    return { status: worst(msgs), msgs, dom, ch };
  };

  /* ==================================================================== POWER */
  const loadTyp = (st, n, d) => {
    const own = Number(n.set && n.set.measured) || 0;
    if (own) return own;
    if (n.type === "dr40") { const h = d.battery.modes[R.setting(st, n, "mode")].eneloop; return Math.round(7.2 / h / 5 / 0.9 * 1000 / 5) * 5; }
    return d.load.typ;
  };
  const loadWorst = (st, n, d) => Number(n.set && n.set.measured) || d.load.rated;

  function batteryHours(st, n, d) {
    const b = d.battery; if (!b) return null;
    if (b.builtin) return { typ: b.wh / b.typW, worst: b.wh / b.worstW, basis: "estimate", cell: "its own battery" };
    if (!n.bat) return null;
    const cell = R.CELLS[n.bat]; if (!cell || cell.form !== b.form) return null;
    if (b.modes) {
      const row = b.modes[R.setting(st, n, "mode")];
      const h = row[n.bat] || row.eneloop * cell.mAh / R.CELLS.eneloop.mAh;
      return { typ: h, worst: h * 0.9, basis: row[n.bat] ? "maker's figure" : "scaled from the maker's eneloop figure", cell: cell.name };
    }
    const own = Number(n.set && n.set.measured) || 0;
    if (own) return { typ: cell.mAh / own, worst: cell.min / own, basis: "your measured draw", cell: cell.name };
    if (b.published && b.published[n.bat]) return { typ: b.published[n.bat][0], worst: b.published[n.bat][1], basis: "maker's figure", cell: cell.name };
    return { typ: cell.mAh / b.cc.typ, worst: cell.min / b.cc.worst, basis: "estimate", cell: cell.name };
  }

  function power(st, res) {
    const outletOf = (n, p) => {
      const d = R.def(n.type, st), o = d.supply && d.supply.outs[p];
      return o ? Object.assign({}, o, { mA: o.setting ? Number(R.setting(st, n, o.setting)) : o.mA }) : null;
    };
    const isPower = c => { const pa = R.port(st, c.a), pb = R.port(st, c.b); return pa && pb && R.domainOf(pa, pb) === "power" && physical(pa, pb, c) && pa.dir !== pb.dir; };
    const pc = st.conns.filter(isPower);
    const into = (n, p) => pc.find(c => c.b.n === n && c.b.p === p);
    const from = (n, p) => pc.find(c => c.a.n === n && c.a.p === p);
    const seen = new Set();

    /* walk upstream from a power input to whatever feeds it */
    function feed(nid, pid) {
      const c = into(nid, pid); if (!c || seen.has(c.id)) return null;
      const sn = R.node(st, c.a.n), sd = R.def(sn.type, st), cd = R.CABLES[c.cable];
      let s;
      if (sd.distrib) { seen.add(c.id); s = feed(sn.id, sd.distrib.in); seen.delete(c.id); if (!s) return null; s = Object.assign({}, s, { path: s.path.concat(c) }); }
      else { const o = outletOf(sn, c.a.p); if (!o) return null; s = { v: o.v, pol: o.pol, cap: o.mA, supply: sn.id, outlet: c.a.p, group: sn.id + "/" + (o.group || c.a.p), path: [c], bad: [], out: o }; }
      if (cd.conv) {
        const k = cd.conv; s = Object.assign({}, s, { bad: s.bad.slice() });
        if (k.pd) {
          const cap9 = s.out && s.out.pd && s.out.pd[k.pd];
          s.pol = k.pol;
          if (cap9) { s.v = k.v; s.cap = Math.min(k.mA, cap9); } else s.bad.push(M("fail", "This USB-C port does not offer 9 V", "The cable asks for 9 V. A port without it hands over 5 V, which will not run a 9 V pedal.", "Use a bank whose label lists a 9 V PD output."));
        } else { s.cap = Math.min(k.mA, s.cap * k.from * k.eff / k.v); s.v = k.v; s.pol = k.pol; }
        if (k.iso) s.group = "iso/" + c.id;
      }
      for (const id of (c.adA || []).concat(c.adB || [])) if (R.ADAPTERS[id].flip) s = Object.assign({}, s, { pol: s.pol === "neg" ? "pos" : "neg" });
      return s;
    }
    const wInto = (nid, pid, mode) => {
      const n = R.node(st, nid), d = R.def(n.type, st);
      if (d.distrib) return d.distrib.outs.reduce((s, o) => { const c = from(nid, o); return s + (c ? wConn(c, mode) : 0); }, 0);
      if (d.load && d.load.port === pid) return d.load.v * (mode === "typ" ? loadTyp(st, n, d) : mode === "min" ? (d.load.min || d.load.rated) : mode === "size" ? d.load.rated : loadWorst(st, n, d)) / 1000;
      return 0;
    };
    const guard = new Set();
    const wConn = (c, mode) => {
      if (guard.has(c.id)) return 0; guard.add(c.id);
      const k = R.CABLES[c.cable].conv, w = wInto(c.b.n, c.b.p, mode) / (k ? k.eff : 1);
      guard.delete(c.id); return w;
    };

    /* supplies */
    const groups = {};
    st.nodes.forEach(n => {
      const d = R.def(n.type, st), S = d.supply; if (!S) return;
      const mah = Number(R.setting(st, n, "mAh")) || 0;
      const wh = S.wh || mah * 3.7 / 1000, r = { id: n.id, kind: S.kind, wh, usable: wh * (S.usable || 1), outs: [], typW: 0, worstW: 0, sizeW: 0, loads: [] };
      const msgs = res.nodes[n.id].msgs;
      for (const p in S.outs) {
        const o = outletOf(n, p), c = from(n.id, p); if (!c) continue;
        const cd = R.CABLES[c.cable], pd = cd.conv && cd.conv.pd && o.pd && o.pd[9], v = pd ? 9 : o.v, cap = pd ? o.pd[9] : o.mA;
        const typ = wConn(c, "typ"), wst = wConn(c, "worst"), size = wConn(c, "size"), min = wConn(c, "min");
        const mA = size / v * 1000, mAmin = min / v * 1000;
        r.typW += typ; r.worstW += wst; r.sizeW += size;
        r.outs.push({ p, label: d.ports.find(x => x.id === p).label, mA, typmA: typ / v * 1000, cap, v });
        if (mAmin > cap) msgs.push(M("fail", "Overloaded: " + Math.round(mA) + " mA asked from a " + cap + " mA output", d.ports.find(x => x.id === p).label + " cannot supply everything plugged into it. Expect resets, noise or a hot adapter.", n.type === "wall9" ? "Use a bigger supply, or move the microKORG onto eneloops to free up 600 mA." : "Move something to another output, or use a stronger one."));
        else if (mA > cap * 0.85) msgs.push(M("warn", "Close to the limit: " + Math.round(mA) + " of " + cap + " mA", "It should run, but there is little headroom."));
        else if (mA) msgs.push(M("ok", d.ports.find(x => x.id === p).label + ": " + Math.round(mA) + " of " + cap + " mA", "Sized with each maker's recommended current."));
      }
      if (S.totalmA && r.sizeW / 5 * 1000 > S.totalmA) msgs.push(M("fail", "The bank as a whole is overloaded", "About " + Math.round(r.sizeW * 200) + " mA at 5 V is needed and this bank gives " + S.totalmA + " mA across all ports."));
      if (S.kind === "battery" && r.typW > 0) {
        r.hours = r.usable / r.typW; r.worst = r.usable / r.worstW;
        const off = Number(R.setting(st, n, "off")) || 0, at5 = r.typW / 5 * 1000;
        if (S.bank && off && at5 < off * 1.5) msgs.push(M("warn", "The bank may switch itself off", "Only about " + Math.round(at5) + " mA is being drawn at 5 V. Banks that think nothing is charging shut down after 10 to 30 seconds.", "Choose a bank with a low-current mode, or share it with a bigger load."));
      }
      res.supplies[n.id] = r;
    });

    /* loads */
    st.nodes.forEach(n => {
      const d = R.def(n.type, st), L = d.load, R1 = res.nodes[n.id];
      if (!L) { R1.power = d.supply || d.distrib ? null : { kind: "none", text: "Needs no power" }; if (d.distrib && !into(n.id, d.distrib.in) && d.distrib.outs.some(o => from(n.id, o))) R1.msgs.push(M("fail", "The daisy chain has no supply", "Nothing is plugged into its input.", "Connect the wall adapter or a battery supply.")); return; }
      const f = feed(n.id, L.port), bh = batteryHours(st, n, d), c = into(n.id, L.port);
      const typ = loadTyp(st, n, d);
      if (f) {
        let bad = false; f.bad.forEach(b => { R1.msgs.push(b); bad = true; });
        const nice = { neg: "center-negative", pos: "center-positive", usb: "USB" };
        if (!f.bad.length && f.v !== L.v) { bad = true; R1.msgs.push(M("fail", "Wrong voltage: " + f.v + " V into a " + L.v + " V input", f.v > L.v ? "Too much voltage can destroy it. Do not connect this." : "It will not start.")); }
        if (f.pol !== L.pol && f.pol !== "usb" && L.pol !== "usb") { bad = true; R1.msgs.push(M("fail", "WRONG POLARITY: do not plug this in", "The supply is " + nice[f.pol] + " and " + d.name + " needs " + nice[L.pol] + ". This can damage it.", "Use the right adapter, or a polarity-reversing cable.")); }
        const cap = f.path.reduce((m, x) => { const k = R.CABLES[x.cable].conv; return k ? Math.min(m, k.mA) : m; }, Infinity);
        const min = L.min || L.rated;
        if (cap < min) R1.msgs.push(M("fail", "The converter is too small", d.name + " needs " + min + " mA and this converter gives " + cap + " mA.", "Use a 1 A step-up cable."));
        else if (cap < L.rated) R1.msgs.push(M("warn", "The converter is at the bare minimum", d.name + "'s maker recommends a supply above " + L.rated + " mA. This one gives " + cap + " mA.", "Use a 1 A step-up cable."));
        const sup = res.supplies[f.supply], sn = R.nodeName(st, f.supply);
        if (!bad) {
          R1.power = { kind: sup.kind === "mains" ? "mains" : "ext", supply: f.supply, text: (sup.kind === "mains" ? "Mains, from " : "Battery, from ") + sn, v: f.v, mA: typ, hours: sup.kind === "mains" ? Infinity : sup.hours, worst: sup.kind === "mains" ? Infinity : sup.worst };
          sup.loads.push(n.id);
          if (d.ports.some(p => p.kind === "audio")) (groups[f.group] = groups[f.group] || []).push(n.id);
          if (bh && !d.battery.builtin) R1.msgs.push(M("ok", "Batteries inside act as a backup", "External power is used first."));
        } else R1.power = { kind: "bad", text: "Bad supply, see checks", supply: f.supply, hours: 0, worst: 0 };
      } else if (bh) {
        R1.power = { kind: "cell", text: (d.battery.cells && !d.battery.builtin ? d.battery.cells + " x " : "") + bh.cell, hours: bh.typ, worst: bh.worst, basis: bh.basis, mA: typ };
        if (n.type === "rc1" && n.bat === "alk9v") R1.msgs.push(M("tip", "A 9 V block only lasts about 3 hours", "BOSS itself suggests an adapter because the RC-1 draws a lot for a battery."));
      } else if (!L.optional) {
        R1.power = { kind: "none!", text: "NO POWER", hours: 0, worst: 0 };
        R1.msgs.push(M("fail", "No power", c ? "It is plugged into something that is not powered itself." : d.battery ? "Plug in a supply or put batteries in." : d.name + " has no battery compartment, so it always needs an external supply.", ""));
      } else R1.power = { kind: "none", text: "No power needed" };
    });

    /* shared grounds */
    for (const k in groups) if (groups[k].length > 1) {
      const names = groups[k].map(i => R.nodeName(st, i)), hasMc = groups[k].some(i => R.node(st, i).type === "microcosm");
      const sup = k.startsWith("iso/") ? groups[k][0] : k.split("/")[0];
      res.nodes[sup].msgs.push(M("warn", "Shared ground: may add whine", names.join(", ") + " share one non-isolated output. Digital pedals on one ground often whine or hiss." + (hasMc ? " Hologram's manual asks for an isolated supply and warns about daisy chains." : ""), "If it sounds clean, leave it. If not, give the Microcosm its own supply, or use an isolated converter."));
      res.shared.push({ sup, names });
    }

    /* how long can the whole rig play? */
    const used = st.nodes.filter(n => { const p = res.nodes[n.id].power; return p && (p.kind === "ext" || p.kind === "cell"); });
    let lim = null;
    used.forEach(n => { const p = res.nodes[n.id].power; if (!lim || p.hours < lim.hours) lim = { id: n.id, hours: p.hours, worst: p.worst }; });
    const wlim = used.reduce((m, n) => Math.min(m, res.nodes[n.id].power.worst), Infinity);
    const mains = st.nodes.some(n => { const p = res.nodes[n.id].power; return p && p.kind === "mains"; });
    const dead = st.nodes.some(n => { const p = res.nodes[n.id].power; return p && (p.kind === "none!" || p.kind === "bad"); });
    res.session = { hours: lim ? lim.hours : Infinity, worst: wlim, limiter: lim ? lim.id : null, mains, dead, any: used.length > 0 || mains };
  }

  /* ==================================================================== MIDI CLOCK */
  function midi(st, res) {
    const links = st.conns.filter(c => { const e = res.conns[c.id]; return e && ["midi", "usb", "bt"].includes(e.dom) && e.status !== "fail"; });
    const has = n => R.def(n.type, st).midi, isBridge = n => R.def(n.type, st).bridge;
    const outs = n => R.def(n.type, st).ports.filter(p => ["midi", "usb", "bt", "multi"].includes(p.kind) && p.dir !== "in").map(p => p.id);
    const emits = n => {
      const d = has(n); if (!d || !d.canSend) return false;
      if (n.type === "microkorg") return R.setting(st, n, "clock") !== "ext";
      const s = R.setting(st, n, "sendClock"); return s === undefined ? true : s === "on";
    };
    const far = (n, p) => links.map(c => c.a.n === n && c.a.p === p ? c.b : c.b.n === n && c.b.p === p && R.port(st, c.b).dir === "io" ? c.a : null).filter(Boolean);
    const hears = {}; st.nodes.forEach(n => (hears[n.id] = []));
    const reached = {};
    st.nodes.filter(emits).forEach(src => {
      const seen = new Set(), q = outs(src).filter(p => !(R.def(src.type, st).ports.find(x => x.id === p).thru)).map(p => [src.id, p]);
      while (q.length) {
        const [n, p] = q.pop(), k = n + "/" + p; if (seen.has(k)) continue; seen.add(k);
        for (const t of far(n, p)) {
          const tn = R.node(st, t.n), d = R.def(tn.type, st);
          if (isBridge(tn)) { const kindOf = p => R.port(st, { n: tn.id, p }).kind; outs(tn).filter(o => o !== t.p && !(kindOf(t.p) === "midi" && kindOf(o) === "midi")).forEach(o => q.push([tn.id, o])); continue; }
          if (!hears[t.n].includes(src.id)) hears[t.n].push(src.id);
          reached[src.id] = true;
          d.ports.filter(x => x.thru).forEach(x => q.push([tn.id, x.id]));
          if (d.midi && d.midi.softThru) q.push([tn.id, d.midi.softThru]);
        }
      }
    });
    const rows = [], follows = {};
    st.nodes.filter(n => has(n)).forEach(n => {
      const m = has(n), name = R.nodeName(st, n.id), from = hears[n.id].filter(x => x !== n.id), msgs = res.nodes[n.id].msgs, row = { id: n.id, name, state: "free", text: "Runs on its own tempo" };
      if (hears[n.id].includes(n.id)) { msgs.push(M("warn", "MIDI loop", name + " is hearing its own clock come back around.", n.type === "microcosm" ? "Turn off MIDI Thru on the Microcosm, or remove one of the two MIDI cables." : "Remove one of the MIDI cables.")); }
      if (from.length > 1) { row.state = "bad"; row.text = "Hears " + from.length + " clocks at once"; msgs.push(M("warn", "Two tempo masters", name + " is receiving clock from " + from.map(i => R.nodeName(st, i)).join(" and ") + ".", "Leave Send Clock on for one device only.")); }
      else if (from.length === 1) {
        const s = R.node(st, from[0]), sn = R.nodeName(st, s.id);
        if (!m.canFollow && reached[n.id]) { row.state = "master"; row.text = "Sets the tempo"; }
        else if (!m.canFollow) { row.state = "no"; row.text = "Receives clock from " + sn + " but cannot follow it"; }
        else if (n.type === "microkorg" && R.setting(st, n, "clock") === "int") { row.state = "bad"; row.text = "Ignoring " + sn; msgs.push(M("warn", "microKORG is ignoring the incoming tempo", "MIDI CLOCK is set to Internal.", "Set MIDI CLOCK to Auto or External.")); }
        else if (m.needsStart && !has(s).sendsStart) { row.state = "bad"; row.text = "Probably not locking to " + sn; msgs.push(M("warn", "The Microcosm may not lock to the " + sn, "It only switches to external clock after a MIDI Start message. Forum reports say the microKORG sends clock but never sends Start.", "Swap the cable around: Microcosm MIDI OUT to microKORG MIDI IN, and let the Microcosm lead.")); }
        else { row.state = "ok"; row.text = "Follows " + sn; follows[n.id] = s.id; }
      } else if (reached[n.id]) { row.state = "master"; row.text = "Sets the tempo"; }
      rows.push(row);
    });
    st.nodes.filter(n => !has(n) && /loop|sequenc|drum/i.test(R.def(n.type, st).name + R.def(n.type, st).blurb) && R.def(n.type, st).cat === "pedal").forEach(n => rows.push({ id: n.id, name: R.nodeName(st, n.id), state: "none", text: "Has no MIDI. Match it by foot." }));
    st.nodes.filter(n => n.type === "iphone").forEach(n => {
      if (R.setting(st, n, "sendClock") === "on" && !reached[n.id]) res.nodes[n.id].msgs.push(M("tip", "GarageBand clock is on but goes nowhere", "The phone needs a USB-C MIDI interface or a Bluetooth MIDI adapter to reach 5-pin gear."));
    });
    res.midi = { rows, follows, masters: Object.keys(reached) };
  }

  /* ==================================================================== SIGNAL FLOW */
  function signal(st, res) {
    const ac = st.conns.filter(c => { const e = res.conns[c.id]; return e && e.status !== "fail" && (e.dom === "audio" || (e.dom === "usb" && [c.a.n, c.b.n].some(i => R.def(R.node(st, i).type, st).hub))); });
    const paths = [];
    const walk = (nid, viaPort, path, seen) => {
      const n = R.node(st, nid), d = R.def(n.type, st);
      if (d.audioSink) { paths.push({ path, end: nid, sink: true }); }
      const first = path.length === 1;
      let outs = first ? d.ports.filter(p => (p.kind === "audio" || p.kind === "multi") && p.dir !== "in").map(p => p.id) : (d.routes || []).filter(r => r.from.includes(viaPort)).flatMap(r => r.to);
      let went = false;
      for (const o of new Set(outs)) for (const c of ac.filter(x => x.a.n === nid && x.a.p === o)) {
        if (seen.has(c.b.n)) { res.nodes[c.b.n].msgs.push(M("warn", "Feedback loop", "The signal comes back around to " + R.nodeName(st, c.b.n) + ". It may howl.")); continue; }
        went = true; walk(c.b.n, c.b.p, path.concat({ c: c.id, n: c.b.n }), new Set(seen).add(c.b.n));
      }
      if (!went && !d.audioSink) paths.push({ path, end: nid, sink: false });
    };
    const out = [];
    st.nodes.filter(n => R.def(n.type, st).audioSource).forEach(n => {
      paths.length = 0; walk(n.id, null, [{ n: n.id }], new Set([n.id]));
      const uniq = {}; paths.forEach(p => { const k = p.path.map(x => x.n).join(">"); (uniq[k] = uniq[k] || { nodes: p.path.map(x => x.n), conns: new Set(), sink: p.sink }); p.path.forEach(x => x.c && uniq[k].conns.add(x.c)); });
      let list = Object.values(uniq).map(u => ({ nodes: u.nodes, conns: [...u.conns], sink: u.sink }));
      const good = list.filter(l => l.sink);
      const connected = ac.some(c => c.a.n === n.id);
      if (good.length) list = good;
      out.push({ id: n.id, list, ok: good.length > 0, connected });
      if (!good.length) res.nodes[n.id].msgs.push(connected ? M("warn", "This never reaches a recorder or speaker", "The signal stops at " + R.nodeName(st, list[0].nodes[list[0].nodes.length - 1]) + ".", "Connect that item's output onward.") : M("tip", "Not connected to anything yet"));
    });
    res.signal = out;
  }

  /* ---------- rules about one particular piece of gear ---------- */
  function quirks(st, res) {
    const used = (n, p) => !!R.connAt(st, n.id, p);
    st.nodes.forEach(n => {
      const m = res.nodes[n.id].msgs;
      if (n.type === "rc1" || n.type === "rc5") {
        const nm = R.nodeName(st, n.id);
        if (!used(n, "outA")) m.push(M("fail", nm + " will not switch on", "OUTPUT A doubles as the power switch. With nothing plugged in there, the pedal stays off.", "Plug a cable into OUTPUT A."));
        if (used(n, "inB") && !used(n, "inA")) m.push(M("warn", "INPUT B is used without INPUT A", "For a mono source, BOSS says to use INPUT A."));
        if (used(n, "inA") !== used(n, "inB") && used(n, "outB")) m.push(M("tip", "One input, two outputs", "With only one input used, both outputs should carry the same mono signal."));
      }
      if (n.type === "microkorg") {
        if (used(n, "outR") && !used(n, "outL")) m.push(M("warn", "OUTPUT R without L/MONO", "You will only hear the right half of the sound.", "Use L/MONO for mono."));
        if (used(n, "cond") && used(n, "in1")) m.push(M("warn", "CONDENSER overrides DYNAMIC", "With both jacks in use the synth only listens to the CONDENSER jack."));
        if (n.bat && /eneloop/.test(n.bat) && !used(n, "dc")) m.push(M("tip", "Korg lists alkaline cells in the manual", "NiMH works out at 7.2 V instead of 9 V, so the low-battery sign can come on while there is still charge left. Save your patches early."));
      }
      if (n.type === "dr40" && used(n, "inL") !== used(n, "inR")) m.push(M("tip", "Only one DR-40 input is in use", "The recording will be on one side. Set the track to mono, or run both sides."));
      if (n.type === "microcosm" && used(n, "outR") && !used(n, "outL")) m.push(M("warn", "OUTPUT R without OUTPUT L", "Use OUTPUT L for mono: it carries the sum of both sides."));
      if (R.def(n.type, st).needsMidiOutPower && used(n, "out") && !used(n, "in")) m.push(M("fail", "The Bluetooth adapter has no power", "Its main plug draws power from the gear's MIDI OUT jack.", "Plug the main plug into MIDI OUT as well."));
    });
  }

  /* ==================================================================== EVERYTHING */
  R.evaluate = st => {
    const res = { conns: {}, nodes: {}, supplies: {}, shared: [], session: null, midi: null, signal: null, issues: [] };
    st.nodes.forEach(n => (res.nodes[n.id] = { msgs: [], power: null }));
    st.conns.forEach(c => (res.conns[c.id] = R.evalConn(st, c)));
    power(st, res); midi(st, res); signal(st, res); quirks(st, res);
    /* anything a supply or load complains about should also color the cable that causes it */
    st.nodes.forEach(n => { const r = res.nodes[n.id]; r.status = worst(r.msgs); });
    st.conns.forEach(c => {
      const e = res.conns[c.id];
      if (e.dom === "power") { const p = res.nodes[c.b.n]; const bad = p.msgs.filter(m => /polarity|voltage|converter|does not offer/i.test(m.t)); e.msgs = e.msgs.concat(bad); if (!e.msgs.length) e.msgs = [M("ok", "Power connection", "")]; e.status = worst(e.msgs); }
    });
    st.nodes.forEach(n => res.nodes[n.id].msgs.forEach(m => res.issues.push(Object.assign({ ref: { node: n.id }, who: R.nodeName(st, n.id) }, m))));
    st.conns.forEach(c => res.conns[c.id].msgs.forEach(m => { if (res.conns[c.id].dom === "power" && m.sev !== "fail") return; if (res.issues.some(i => i.t === m.t && i.d === m.d)) return; res.issues.push(Object.assign({ ref: { conn: c.id }, who: R.nodeName(st, c.a.n) + " to " + R.nodeName(st, c.b.n) }, m)); }));
    res.issues.sort((a, b) => SEV[b.sev] - SEV[a.sev]);
    res.count = { fail: 0, warn: 0, tip: 0, ok: 0 }; res.issues.forEach(i => res.count[i.sev]++);
    res.status = !st.nodes.length ? "ok" : res.count.fail ? "fail" : res.count.warn ? "warn" : "ok";
    return res;
  };

  /* ---------- what to pack, what to buy ---------- */
  R.parts = st => {
    const n = {}; const add = (k, id) => (n[k + ":" + id] = (n[k + ":" + id] || 0) + 1);
    st.nodes.forEach(x => add("gear", x.type));
    st.conns.forEach(c => { if (!R.CABLES[c.cable].hidden) add("cable", c.cable); (c.adA || []).concat(c.adB || []).forEach(a => add("adapter", a)); });
    const cells = {}; st.nodes.forEach(x => { const d = R.def(x.type, st); if (x.bat && d.battery && !d.battery.builtin) cells[x.bat] = (cells[x.bat] || 0) + d.battery.cells; });
    const rows = Object.keys(n).map(k => {
      const [kind, id] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
      const d = kind === "cable" ? R.CABLES[id] : kind === "adapter" ? R.ADAPTERS[id] : R.def(id, st);
      const have = R.own(st, kind, id); return { key: k, kind, id, name: d.name, need: n[k], have, buy: Math.max(0, n[k] - have), links: d.buy || [["Shop", R.shop((d.maker && kind === "gear" ? d.maker + " " : "") + d.name)]] };
    });
    return { rows, cells };
  };

  /* ==================================================================== POWER PLANNER */
  let uid = 1; R.uid = p => p + (Date.now().toString(36).slice(-4)) + (uid++).toString(36);
  const clone = o => JSON.parse(JSON.stringify(o)); R.clone = clone;
  const STD = [5000, 10000, 20000, 26800];
  R.link = (st, a, b, prefer) => {
    const o = R.options(st, a, b); if (!o.list.length) return null;
    const pick = (prefer && o.list.find(x => x.c.cable === prefer)) || o.list[0];
    const c = Object.assign(clone(pick.c), { id: R.uid("c") }); st.conns.push(c); return c;
  };
  /* Remove how these items are powered today, plus any supply left feeding nothing. */
  function strip(st, ids) {
    st.conns = st.conns.filter(c => { const n = R.node(st, c.b.n), d = n && R.def(n.type, st); return !(ids.includes(c.b.n) && d.load && d.load.port === c.b.p); });
    for (let i = 0; i < 3; i++) st.nodes = st.nodes.filter(n => {
      const d = R.def(n.type, st); if (d.cat !== "power") return true;
      const live = st.conns.some(c => c.a.n === n.id);
      if (!live) st.conns = st.conns.filter(c => c.b.n !== n.id);
      return live;
    });
  }
  R.PLANS = [
    { id: "one", t: "One bank, two USB cables", sub: "The idea you described", for: ["microcosm", "rc1"], pros: "Cheap, compact, and the bank still charges your phone.", cons: "Both USB ports share a ground. The isolated converter on the RC-1 is there to stop whine." },
    { id: "two", t: "Two small banks", sub: "One bank per pedal", for: ["microcosm", "rc1"], pros: "Completely separate grounds, so this is the quietest of the USB options.", cons: "Two things to charge. The RC-1's bank must stay awake at a light load." },
    { id: "pd", t: "PD bank into your daisy chain", sub: "Fewest new parts", for: ["microcosm", "rc1", "microkorg"], pros: "One cable replaces the wall adapter and everything else stays as it is.", cons: "Same shared ground as today, so any noise you hear now stays. The bank must list a 9 V output." },
    { id: "iso", t: "Isolated pedal battery", sub: "Harley Benton ISO-Li05 type", for: ["microcosm", "rc1", "microkorg"], pros: "Made for the job: isolated outputs and proper barrel leads.", cons: "Costs more, and the battery is a fixed size." }
  ];
  R.plan = (st0, id, opt) => {
    const st = clone(st0), P = R.PLANS.find(p => p.id === id);
    const pick = t => st.nodes.find(n => n.type === t);
    const mc = opt.microcosm && pick("microcosm"), rc = opt.rc1 && (pick("rc1") || pick("rc5")), mk = opt.microkorg && pick("microkorg"), dr = opt.dr40 && pick("dr40");
    const mkExt = mk && opt.mkFrom === "pack" && P.for.includes("microkorg");
    strip(st, [mc, rc, mk, dr].filter(Boolean).map(n => n.id));
    if (mk && !mkExt) pick("microkorg").bat = opt.cell || "eneloop";
    if (dr) pick("dr40").bat = opt.cell || "eneloop";
    const spot = R.freeSpot || (() => [0, -40]);
    const put = (type, set) => { const d = R.def(type, st), [x, z] = spot(st, d); const n = { id: R.uid("n"), type, x, z, rot: 0, set: set || {} }; st.nodes.push(n); return n; };
    const ref = (n, p) => ({ n: n.id, p }), made = [];
    const loads = [mc, rc, mkExt && mk].filter(Boolean);
    if (loads.length) {
      if (id === "one") {
        const b = put("bank10"); made.push(b);
        if (mc) R.link(st, ref(b, "a1"), ref(mc, "dc"), "ripcord");
        if (rc) R.link(st, ref(b, "a2"), ref(rc, "dc"), "joyo");
      } else if (id === "two") {
        if (mc) { const b = put("bank5"); made.push(b); R.link(st, ref(b, "a1"), ref(mc, "dc"), "ripcord"); }
        if (rc) { const b = put("bank5"); made.push(b); R.link(st, ref(b, "a1"), ref(rc, "dc"), "ripcord"); }
      } else if (id === "pd") {
        const b = put("bankpd"); made.push(b);
        if (loads.length > 1) { const y = put("daisy"); R.link(st, ref(b, "c1"), ref(y, "in"), "pd9"); loads.forEach((l, i) => R.link(st, ref(y, "o" + (i + 1)), ref(l, "dc"))); }
        else R.link(st, ref(b, "c1"), ref(loads[0], "dc"), "pd9");
      } else if (id === "iso") {
        const b = put("hbiso"); made.push(b);
        if (mc) R.link(st, ref(b, "i1"), ref(mc, "dc"));
        if (rc) R.link(st, ref(b, "i3"), ref(rc, "dc"));
        if (mkExt) R.link(st, ref(b, "x"), ref(mk, "dc"));
      }
    }
    /* size the banks for the target time */
    let res = R.evaluate(st), need = null;
    if (id !== "iso") made.forEach(b => {
      const s = res.supplies[b.id]; if (!s || !s.typW) return;
      const mAh = opt.hours * s.typW / R.def(b.type, st).supply.usable / 3.7 * 1000; need = Math.max(need || 0, mAh);
      const size = STD.find(x => x >= mAh) || Math.ceil(mAh / 5000) * 5000;
      b.set.mAh = Math.max(size, id === "two" ? 5000 : 10000);
    });
    res = R.evaluate(st);
    const row = n => n && { id: n.id, name: R.nodeName(st, n.id), p: res.nodes[n.id].power };
    const parts = R.parts(st), keys = new Set(R.parts(st0).rows.map(r => r.key));
    const buy = parts.rows.filter(r => r.buy > 0 && (!keys.has(r.key) || ["cable", "gear", "adapter"].includes(r.kind)) && (R.def(r.id, st) ? R.def(r.id, st).cat === "power" : (R.CABLES[r.id] || {}).dom && R.CABLES[r.id].dom.includes("power")));
    return { P, st, res, need, banks: made.map(b => ({ id: b.id, type: b.type, mAh: b.set.mAh, s: res.supplies[b.id] })), rows: [mc, rc, mk, dr].filter(Boolean).map(row), buy, skipped: mk && opt.mkFrom === "pack" && !mkExt };
  };
})(typeof window !== "undefined" ? window : globalThis);
