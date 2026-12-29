/* ---------------------------------------------------------------------------
   app.js : holds the current rig, draws the panels, saves your work.
--------------------------------------------------------------------------- */
(function (g) {
  const R = g.RIG, S = R.scene, $ = q => document.querySelector(q);
  const esc = (R.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const KEY = "instruments.rig", KEYS = "instruments.saved", store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
  let st, ev, sel = null, tab = "info", cat = "gear", armed = null, card = null, openPick = null, last = "", undo = [], redo = [];
  const plan = { microcosm: true, rc1: true, microkorg: true, dr40: true, mkFrom: "cells", hours: 4, cell: "eneloop" };
  const KCOL = { audio: "#ff8a3c", midi: "#6d9bff", power: "#ffd83a", usb: "#e9e6da", multi: "#e9e6da", bt: "#7fd0ff", ctrl: "#9aa39a" };
  const orb = s => `<i class="orb ${s}"></i>`;
  const say = t => { $("#status").textContent = t; };
  const cm = l => Math.round(l) + " cm";
  const STDL = [0.15, 0.3, 0.6, 1, 1.5, 2, 3, 5, 10], buyLen = l => { const m = STDL.find(x => x * 100 >= l * 1.12) || 10; return m < 1 ? Math.round(m * 100) + " cm" : m + " m"; };

  /* ================================================================ state */
  function commit(opt) {
    const now = JSON.stringify(st);
    if (now !== last) { if (last && !(opt && opt.fresh)) { undo.push(last); if (undo.length > 80) undo.shift(); redo = []; } last = now; store.set(KEY, st); }
    ev = R.evaluate(st);
    if (sel && ((sel.node && !R.node(st, sel.node)) || (sel.conn && !st.conns.some(c => c.id === sel.conn)))) sel = null;
    S.sync(st, ev); S.select(sel); draw();
  }
  const valid = o => o && Array.isArray(o.nodes) && Array.isArray(o.conns);
  function clean(o) { /* drop anything this version does not know about, so an old file never breaks the page */
    const wid = v => String(v).replace(/[^\w-]/g, ""), own = {}; for (const k in o.owned || {}) own[k] = Math.max(0, Math.round(+o.owned[k] || 0));
    const s = Object.assign(R.blank(), { custom: (Array.isArray(o.custom) ? o.custom : []).filter(c => c && c.form && Array.isArray(c.form.ports)).map(c => R.customDef(c.form, PRESET_PORTS, "cust_" + wid(c.id).replace(/^cust_/, ""))), owned: own });
    s.nodes = o.nodes.filter(n => n && R.def(n.type, s)).map(n => ({ id: wid(n.id), type: n.type, x: Number(n.x) || 0, z: Number(n.z) || 0, rot: (Number(n.rot) || 0) % 4, set: n.set || {}, bat: R.CELLS[n.bat] ? n.bat : null }));
    s.conns = o.conns.filter(c => c && c.a && c.b && R.port(s, c.a) && R.port(s, c.b) && R.CABLES[c.cable]).map(c => ({ id: wid(c.id), a: { n: c.a.n, p: c.a.p }, b: { n: c.b.n, p: c.b.p }, cable: c.cable, flip: !!c.flip, adA: (c.adA || []).filter(x => R.ADAPTERS[x]), adB: (c.adB || []).filter(x => R.ADAPTERS[x]) }));
    return s;
  }
  function open(o, msg) { const keep = st ? { custom: st.custom, owned: st.owned } : {}; st = clean(o); (keep.custom || []).forEach(c => { if (!st.custom.some(x => x.id === c.id)) st.custom.push(c); }); if (keep.owned) st.owned = Object.assign({}, st.owned, keep.owned); sel = null; card = null; openPick = null; commit(); if (msg) say(msg); }

  const select = (s, keepTab) => { sel = s; card = null; openPick = null; if (s && !keepTab) tab = "info"; S.select(sel); draw(); };
  function addGear(type, at) {
    const d = R.def(type, st), [x, z] = at || R.freeSpot(st, d), n = { id: R.uid("n"), type, x, z, rot: 0, set: {}, bat: null };
    st.nodes.push(n); sel = { node: n.id }; card = null; tab = "info"; commit(); say(d.name + " added. Drag from one of its jacks to connect it."); return n;
  }
  function connect(r1, r2, cable) {
    const o = R.options(st, r1, r2, S.dist(r1, r2)), list = cable ? o.list.filter(x => x.c.cable === cable) : o.list;
    disarm(); if (!list.length) { tab = "info"; card = { t: "That will not connect", d: cable && o.list.length ? R.CABLES[cable].name + " does not fit between those two jacks, even with adapters. " + (o.list[0].ev.status === "fail" ? "" : "Try: " + R.CABLES[o.list[0].c.cable].name + ".") : o.why, s: "fail" }; sel = null; S.select(null); draw(); return say("No match"); }
    [r1, r2].forEach(r => { st.conns = st.conns.filter(c => !((c.a.n === r.n && c.a.p === r.p) || (c.b.n === r.n && c.b.p === r.p))); });
    const c = Object.assign(R.clone(list[0].c), { id: R.uid("c") }); st.conns.push(c); sel = { conn: c.id }; card = null; tab = "info"; openPick = null; commit();
    say("Connected with: " + R.CABLES[c.cable].name + (c.adA.concat(c.adB).length ? " plus " + c.adA.concat(c.adB).map(a => R.ADAPTERS[a].short).join(", ") : ""));
  }
  const unplug = id => { st.conns = st.conns.filter(c => c.id !== id); sel = null; commit(); say("Unplugged"); };
  function removeSel() { if (!sel) return; if (sel.conn) return unplug(sel.conn); const nm = R.nodeName(st, sel.node); st.conns = st.conns.filter(c => c.a.n !== sel.node && c.b.n !== sel.node); st.nodes = st.nodes.filter(n => n.id !== sel.node); sel = null; commit(); say(nm + " removed"); }
  function turn() { if (!sel || !sel.node) return; const n = R.node(st, sel.node), d = R.def(n.type, st), r = ((n.rot || 0) + 1) % 4; if (!R.inTable(d, n.x, n.z, r) || R.overlaps(st, n.id, d, n.x, n.z, r, 0.2)) return say("No room to turn it here"); n.rot = r; commit(); }
  function putCells(id, cell) { const n = R.node(st, id), d = n && R.def(n.type, st); if (!d || !d.battery || d.battery.form !== R.CELLS[cell].form) return say(d ? d.name + " does not take " + R.CELLS[cell].name : "Drop batteries on an instrument"); n.bat = cell; sel = { node: id }; tab = "info"; commit(); say(d.battery.cells + " x " + R.CELLS[cell].name + " in the " + d.name); }
  const disarm = () => { armed = null; S.stopWire(); document.querySelectorAll(".item.armed").forEach(b => b.classList.remove("armed")); };

  /* ================================================================ library */
  const libItems = () => {
    if (cat === "cable") return Object.keys(R.CABLES).filter(k => !R.CABLES[k].hidden).map(k => ({ k: "cable", id: k, t: R.CABLES[k].short, full: R.CABLES[k].name, make: () => R.models.cableIcon(k) }));
    if (cat === "adapter") return Object.keys(R.ADAPTERS).map(k => ({ k: "adapter", id: k, t: R.ADAPTERS[k].short, full: R.ADAPTERS[k].name, make: () => R.models.adapterIcon(k) }));
    if (cat === "cell") return Object.keys(R.CELLS).map(k => ({ k: "cell", id: k, t: R.CELLS[k].name, full: R.CELLS[k].name + ". Drag onto an instrument.", make: () => R.models.cellIcon(k) }));
    if (cat === "custom") return st.custom.map(d => ({ k: "gear", id: d.id, t: d.name, full: d.name, make: () => R.models.make(d) }));
    return Object.keys(R.GEAR).filter(k => cat === "gear" ? ["inst", "pedal", "rec"].includes(R.GEAR[k].cat) : R.GEAR[k].cat === cat).map(k => ({ k: "gear", id: k, t: R.GEAR[k].name, full: R.GEAR[k].maker + " " + R.GEAR[k].name + ". " + R.GEAR[k].blurb, make: () => R.models.make(R.GEAR[k]) }));
  };
  const pics = {};
  function drawLib() {
    $("#cats").innerHTML = R.CATS.map(([k, t]) => `<button role="tab" aria-selected="${k === cat}" data-cat="${k}">${t}</button>`).join("");
    const items = libItems(), box = $("#strip"); box.innerHTML = "";
    if (cat === "custom") { const b = document.createElement("button"); b.className = "item new"; b.innerHTML = "<b>New item</b><span>Enter the specs and test it</span>"; b.onclick = () => builder(); box.append(b); }
    const jobs = [];
    items.forEach(it => {
      const b = document.createElement("button"), k = it.k + it.id + (cat === "custom" ? JSON.stringify(R.def(it.id, st)) : ""); b.className = "item" + (armed === it.id && it.k === "cable" ? " armed" : ""); b.dataset.tip = it.full; b.dataset.k = it.k; b.dataset.id = it.id;
      if (!pics[k]) { pics[k] = document.createElement("canvas"); jobs.push({ make: it.make, canvas: pics[k] }); } b.append(pics[k]); const s = document.createElement("span"); s.textContent = it.t; b.append(s); box.append(b);
    });
    if (jobs.length) S.thumbs(jobs, 88, 50);
  }
  function libClick(k, id) {
    if (k === "gear") return addGear(id);
    if (k === "cable") { const on = armed === id; disarm(); sel = null; S.select(null); if (!on) { armed = id; document.querySelector(`.item[data-id="${id}"]`).classList.add("armed"); say("Drag from one jack to another to use this cable"); } card = { cable: id }; tab = "info"; return draw(); }
    if (k === "cell" && sel && sel.node) return putCells(sel.node, id);
    card = { [k]: id }; sel = null; S.select(null); tab = "info"; draw();
  }
  $("#strip").addEventListener("pointerdown", e => {
    const b = e.target.closest(".item[data-k]"); if (!b || e.button) return; const { k, id } = b.dataset, x0 = e.clientX, y0 = e.clientY, touch = e.pointerType === "touch"; let on = false, dead = false; const gh = $("#ghost");
    const move = m => { if (dead) return; if (!on) { const dx = Math.abs(m.clientX - x0), dy = Math.abs(m.clientY - y0); if (touch && dx > 9 && dx > dy) { dead = true; return; } if (Math.hypot(dx, dy) < 7 || (k !== "gear" && k !== "cell")) return; on = true; S.ghost(id, k === "cell"); gh.textContent = b.lastChild.textContent; gh.style.display = "block"; } gh.style.left = m.clientX + "px"; gh.style.top = m.clientY + "px"; S.ghostMove(m); };
    const end = m => { removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); gh.style.display = "none"; if (on) { const at = S.ghostEnd(); if (m.type === "pointerup") { if (k === "gear" && at) addGear(id, at); else if (k === "cell" && at) putCells(at, id); else say("Drop it on a clear part of the table"); } } b._drag = on; };
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end);
  });
  $("#strip").addEventListener("click", e => { const b = e.target.closest(".item[data-k]"); if (!b) return; if (b._drag) { b._drag = false; return; } libClick(b.dataset.k, b.dataset.id); });
  $("#cats").addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (b) { cat = b.dataset.cat; drawLib(); } });

  /* ================================================================ panel pieces */
  const conf = c => `<abbr class="conf ${c}" title="${esc(R.CONF[c][1])}">${R.CONF[c][0]}</abbr>`;
  const msgs = (list, who) => list.length ? list.map(m => `<div class="msg">${orb(m.sev)}<div>${who && m.who ? `<span class="who">${esc(m.who)}</span>` : ""}<b>${esc(m.t)}</b>${m.d ? `<span>${esc(m.d)}</span>` : ""}${m.fix ? `<p class="fix">${esc(m.fix)}</p>` : ""}</div></div>`).join("") : "";
  const links = a => (a || []).map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("");
  const powerLine = p => !p ? "" : p.kind === "none" ? "Needs no power" : p.kind === "none!" ? `<b class="t-fail">No power</b>` : p.kind === "bad" ? `<b class="t-fail">Bad supply: do not switch on</b>` : p.kind === "mains" ? esc(p.text) + ", so no time limit" : `${esc(p.text)}. <b>About ${R.h(p.hours)}</b>${p.worst < p.hours * 0.97 ? `, ${R.h(p.worst)} at worst` : ""}${p.basis ? ` <span class="dim">(${esc(p.basis)})</span>` : ""}`;
  const parts = c => { const cd = R.CABLES[c.cable], f = a => R.ADAPTERS[a].short, s = c.adA.slice().reverse().map(f).concat(c.cable === "lead" ? "its own lead" : c.cable === "air" ? "Bluetooth" : cd.name, c.adB.map(f)); return s.join(" + "); };

  const VIEWS = {};
  /* ---------------------------------------------------------------- Details */
  VIEWS.info = () => {
    if (sel && sel.node) return gearView(R.node(st, sel.node));
    if (sel && sel.conn) return cableView(st.conns.find(c => c.id === sel.conn));
    if (card) return cardView();
    const mains = ev.session.mains, s = ev.session;
    return `<h2>What is on the table</h2>${st.nodes.length ? `<table>${st.nodes.map(n => { const p = ev.nodes[n.id].power; return `<tr><td>${orbS(ev.nodes[n.id].status)}</td><td><a href="#" data-act="sel" data-id="${n.id}">${esc(R.nodeName(st, n.id))}</a></td><td class="dim">${p ? p.kind === "mains" ? "mains" : p.kind === "none" ? "no power needed" : p.kind === "none!" ? "NO POWER" : p.kind === "bad" ? "bad supply" : "battery, " + R.h(p.hours) : ""}</td></tr>`; }).join("")}</table>` : `<p>The table is empty. Pick something from the library at the top, or open a scene below.</p>`}
      <h3>How to use this</h3><ul class="plain">
      <li><b>Add gear:</b> drag it from the strip at the top onto the table, or click it.</li>
      <li><b>Connect:</b> drag from one glowing jack to another. Green will work, amber works with a catch, red is wrong. The right cable and adapters are chosen for you, and you can swap them after.</li>
      <li><b>Test one cable:</b> click it in the Cables strip first, then drag between jacks.</li>
      <li><b>Look closer:</b> click any instrument, cable or supply.</li>
      <li><b>Move around:</b> drag empty space to orbit, scroll to zoom, right-drag to slide. The Jacks view looks from behind.</li>
      <li><b>Keys:</b> R turns, D copies, Delete removes, Ctrl+Z undoes, Esc lets go.</li></ul>
      <h3>Jack colors</h3><p>${[["audio", "Audio"], ["midi", "MIDI"], ["power", "Power"], ["usb", "USB"], ["bt", "Bluetooth"], ["ctrl", "Footswitch or expression"]].map(([k, t]) => `<label class="c"><i class="dot" style="--c:${KCOL[k]}"></i>${t}</label>`).join("")}</p>
      <h3>Where the numbers come from</h3><p>${Object.keys(R.CONF).map(k => `${conf(k)} ${esc(R.CONF[k][1])}`).join("<br>")}</p>`;
  };
  const orbS = s => `<i class="orb ${s}" style="width:12px;height:12px"></i>`;

  function gearView(n) {
    const d = R.def(n.type, st), r = ev.nodes[n.id], L = d.load, b = d.battery, sup = ev.supplies[n.id];
    let h = `<h2>${esc(R.nodeName(st, n.id))}</h2><p class="dim">${esc(d.maker || "")}</p><p>${esc(d.blurb || "")}</p><div class="row"><button class="btn s" data-act="turn">Turn</button><button class="btn s" data-act="copy">Copy</button><button class="btn s" data-act="focus">Zoom to it</button><button class="btn s" data-act="del">Remove</button>${d.user ? `<button class="btn s" data-act="editgear" data-id="${d.id}">Edit specs</button>` : ""}</div>`;
    const bad = r.msgs.filter(m => m.sev !== "ok").sort((a, b) => R.SEV[b.sev] - R.SEV[a.sev]); if (bad.length) h += `<h3>Checks</h3>${msgs(bad)}`;
    if (L || b) {
      h += `<h3>Power</h3><p>${powerLine(r.power)}</p>`;
      if (b && !b.builtin) h += `<label class="f">Batteries inside (${b.cells} x ${b.form})<select data-act="bat"><option value="">None</option>${Object.keys(R.CELLS).filter(k => R.CELLS[k].form === b.form).map(k => `<option value="${k}" ${n.bat === k ? "selected" : ""}>${R.CELLS[k].name}</option>`).join("")}</select></label>`;
      if (n.bat) h += `<p class="dim">${esc(R.CELLS[n.bat].note)}</p>`;
      if (L && !(b && b.builtin)) h += `<label class="f">Measured draw in mA at ${L.v} V, if you have a USB or inline meter<input type="number" min="0" max="5000" step="5" data-act="meas" value="${esc(n.set.measured || "")}" placeholder="Using ${n.type === "dr40" ? "the maker's battery table" : L.typ + " mA"}"></label>`;
    }
    if (sup) {
      h += `<h3>What it is feeding</h3>`;
      h += sup.outs.length ? sup.outs.map(o => `<div class="bar" style="--w:${Math.min(100, o.mA / o.cap * 100)};--b:${o.mA > o.cap ? "#ff4a30" : o.mA > o.cap * 0.85 ? "#f0a020" : "#5fae58"}"><span>${esc(o.label.split(",")[0])}</span><u></u><span>${Math.round(o.mA)} / ${Math.round(o.cap)} mA</span></div>`).join("") : `<p>Nothing yet.</p>`;
      if (sup.kind === "battery") h += `<p>${sup.wh.toFixed(1)} Wh inside, about ${sup.usable.toFixed(1)} Wh usable.${sup.hours ? ` Drawing ${sup.typW.toFixed(1)} W: <b>about ${R.h(sup.hours)}</b>, ${R.h(sup.worst)} at worst.` : ""}</p>`;
    }
    if ((d.settings || []).length) h += `<h3>Switches and settings</h3>${d.settings.map(s => { const v = R.setting(st, n, s.id); return `<label class="f">${esc(s.label)}${s.num ? `<input type="number" data-act="set" data-id="${s.id}" data-num="1" min="${s.min}" max="${s.max}" step="${s.step}" value="${esc(v)}">` : `<select data-act="set" data-id="${s.id}">${s.opts.map(([k, t]) => `<option value="${k}" ${k === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`}</label>`; }).join("")}`;
    h += `<h3>Jacks</h3>${d.ports.map(p => jackRow(n, p)).join("")}`;
    if ((d.specs || []).length) h += `<h3>Specs</h3><table>${d.specs.map(([k, v, c, s]) => `<tr><th>${esc(k)}</th><td>${esc(v)} ${conf(c)}</td></tr>`).join("")}</table>`;
    if ((d.notes || []).length) h += `<h3>Good to know</h3><ul class="plain">${d.notes.map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;
    const srcs = (d.sources || []).map(k => R.SOURCES[k]).filter(s => s.u); if (srcs.length) h += `<h3>Sources</h3><ul class="plain">${links(srcs.map(s => [s.t, s.u]))}</ul>`;
    if (d.buy) h += `<h3>Where to get one</h3><ul class="plain">${links(d.buy)}</ul>`;
    return h;
  }
  function jackRow(n, p) {
    const c = R.connAt(st, n.id, p.id), key = p.id; let h = `<div class="jack"><div class="hd"><i class="dot" style="--c:${KCOL[p.kind]}"></i><b>${esc(p.label)}</b>`;
    if (c) { const o = c.a.n === n.id && c.a.p === p.id ? c.b : c.a, i = st.conns.indexOf(c) + 1; h += `<button class="btn s" data-act="selc" data-id="${c.id}">Cable ${i}</button><button class="btn s" data-act="unplug" data-id="${c.id}">Unplug</button></div><p>${p.dir === "in" ? "from" : "to"} ${esc(R.nodeName(st, o.n))}, ${esc(R.port(st, o).label)}</p>`; }
    else h += (p.kind === "ctrl" ? "" : `<button class="btn s" data-act="pick" data-id="${key}" aria-expanded="${openPick === key}">Connect</button>`) + `</div>`;
    h += `<p class="dim">${esc(R.jackName(p))}${p.info ? ". " + esc(p.info) : ""}</p>`;
    if (openPick === key && !c) {
      const list = []; st.nodes.forEach(m => { if (m.id === n.id) return; R.def(m.type, st).ports.forEach(q => { const b = { n: m.id, p: q.id }, o = R.options(st, { n: n.id, p: p.id }, b, S.dist({ n: n.id, p: p.id }, b)); if (o.list.length) list.push({ b, q, o: o.list[0], busy: R.connAt(st, m.id, q.id) }); }); });
      list.sort((a, b) => R.SEV[a.o.ev.status] - R.SEV[b.o.ev.status] || !!a.busy - !!b.busy || a.o.score - b.o.score);
      h += list.length ? `<div class="pickl">${list.map(x => `<button data-act="link" data-p="${p.id}" data-n="${x.b.n}" data-q="${x.b.p}">${orb(x.o.ev.status)}<span><b>${esc(R.nodeName(st, x.b.n))}</b>, ${esc(x.q.label)}<br><span class="dim">${esc(parts(x.o.c))}${x.busy ? ". Replaces what is there." : ""}</span></span></button>`).join("")}</div>` : `<p>Nothing on the table fits this jack yet.</p>`;
    }
    return h + `</div>`;
  }
  function cableView(c) {
    const e = ev.conns[c.id], cd = R.CABLES[c.cable], i = st.conns.indexOf(c) + 1, pa = R.port(st, c.a), pb = R.port(st, c.b), len = S.lengths()[c.id] || 0, o = R.options(st, c.a, c.b, S.dist(c.a, c.b));
    const same = x => x.c.cable === c.cable && x.c.flip === c.flip && x.c.adA.join() === c.adA.join() && x.c.adB.join() === c.adB.join();
    let h = `<h2>Cable ${i}: ${esc(cd.name)}</h2><p><a href="#" data-act="sel" data-id="${c.a.n}">${esc(R.nodeName(st, c.a.n))}</a>, ${esc(pa.label)}<br>to <a href="#" data-act="sel" data-id="${c.b.n}">${esc(R.nodeName(st, c.b.n))}</a>, ${esc(pb.label)}</p><div class="row"><button class="btn s" data-act="unplug" data-id="${c.id}">Unplug</button></div>`;
    const cur = o.list.find(same), mine = o.list.find(x => x.own && x.ev.status !== "fail"); if (cur && !cur.own) h += `<p class="t-warn">You do not have this yet.${mine ? " With what you own: " + esc(parts(mine.c)) + ". Pick it under “Swap it for”." : ""}</p>`;
    h += `<h3>Does it work?</h3>${msgs(e.msgs.slice().sort((a, b) => R.SEV[b.sev] - R.SEV[a.sev]))}`;
    if (e.ch) h += `<p class="dim">What gets through: ${{ stereo: "left and right", mono: "mono", left: "left channel only", diff: "left minus right", none: "nothing" }[e.ch]}</p>`;
    h += `<h3>End to end</h3><table>${[["Plugs into", R.jackName(pa)], ...c.adA.slice().reverse().map(a => ["Adapter", R.ADAPTERS[a].name + ". " + R.ADAPTERS[a].what]), ["Cable", cd.what], ...c.adB.map(a => ["Adapter", R.ADAPTERS[a].name + ". " + R.ADAPTERS[a].what]), ["Plugs into", R.jackName(pb)]].map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join("")}`;
    if (cd.conv) h += `<tr><th>Output</th><td>${cd.conv.v} V, up to ${cd.conv.mA} mA, center-${cd.conv.pol === "neg" ? "negative" : "positive"}, ${cd.conv.iso ? "isolated" : "not isolated"}</td></tr>`;
    if (!cd.wireless) h += `<tr><th>Length here</th><td>${cm(len)} along the table${cd.hidden ? "" : `, so get ${buyLen(len)} or longer`}</td></tr>`;
    h += `</table>`;
    if (o.list.length > 1) h += `<h3>Swap it for</h3><div class="pickl">${o.list.map((x, k) => `<button data-act="swap" data-id="${c.id}" data-k="${k}" aria-pressed="${same(x)}">${orb(x.ev.status)}<span>${esc(parts(x.c))}${x.own ? "" : ` <span class="t-warn">to buy</span>`}</span></button>`).join("")}</div>`;
    if (pa.kind === "power" || pb.kind === "power") h += e.dom === "power" ? `<div class="row"><button class="btn s" data-act="flip" data-id="${c.id}">${c.adB.includes("dcflip") || c.adA.includes("dcflip") ? "Remove" : "Add"} polarity reverser</button></div>` : "";
    if (cd.src) h += `<h3>Source</h3><ul class="plain">${links([[R.SOURCES[cd.src].t, R.SOURCES[cd.src].u]])}</ul>`;
    const buy = (cd.buy || []).concat(...c.adA.concat(c.adB).map(a => R.ADAPTERS[a].buy.map(([t, u]) => [R.ADAPTERS[a].name, u]))); if (buy.length) h += `<h3>Where to get it</h3><ul class="plain">${links(buy)}</ul>`;
    return h;
  }
  function cardView() {
    if (card.t) return `<h2>${esc(card.t)}</h2>${msgs([{ sev: card.s, t: card.t, d: card.d }])}`;
    if (card.cable) { const d = R.CABLES[card.cable]; return `<h2>${esc(d.name)}</h2><p>${esc(d.what)}</p><table><tr><th>Ends</th><td>${esc(R.PLUGS[d.ends[0]])}<br>${esc(R.PLUGS[d.ends[1]])}</td></tr><tr><th>Good for</th><td>${esc(d.use)}</td></tr>${d.conv ? `<tr><th>Output</th><td>${d.conv.v} V, up to ${d.conv.mA} mA, center-${d.conv.pol === "neg" ? "negative" : "positive"}, ${d.conv.iso ? "isolated" : "not isolated"}</td></tr>` : ""}<tr><th>You have</th><td>${R.own(st, "cable", card.cable)}</td></tr></table>${armed ? `<p class="t-ok">Ready. Drag from one jack to another to test this cable. Jacks it can reach are lit.</p>` : ""}${d.src ? `<h3>Source</h3><ul class="plain">${links([[R.SOURCES[d.src].t, R.SOURCES[d.src].u]])}</ul>` : ""}<h3>Where to get it</h3><ul class="plain">${links(d.buy)}</ul>`; }
    if (card.adapter) { const a = R.ADAPTERS[card.adapter]; return `<h2>${esc(a.name)}</h2><p>${esc(a.what)}</p><table><tr><th>Takes</th><td>${esc(R.PLUGS[a.takes])}</td></tr><tr><th>Becomes</th><td>${esc(R.PLUGS[a.gives])}</td></tr><tr><th>You have</th><td>${R.own(st, "adapter", card.adapter)}</td></tr></table><p>Adapters are added for you when you connect two jacks that need one. To change one, click the cable and look under “Swap it for”.</p><h3>Where to get it</h3><ul class="plain">${links(a.buy)}</ul>`; }
    const c = R.CELLS[card.cell]; return `<h2>${esc(c.name)}</h2><p>${esc(c.note)}</p><table><tr><th>Voltage</th><td>${c.v} V</td></tr><tr><th>Capacity</th><td>${c.mAh} mAh typical, ${c.min} mAh low end</td></tr></table><p>Drag it onto an instrument with a battery compartment, or select the instrument first and click it.</p>`;
  }

  /* ---------------------------------------------------------------- Checks */
  VIEWS.checks = () => {
    const G = { fail: "Will not work", warn: "Works, with a catch", tip: "Good to know", ok: "Fine" };
    if (!st.nodes.length) return `<h2>Checks</h2><p>Nothing on the table yet.</p>`;
    return `<h2>${verdict()[0]}</h2>` + ["fail", "warn", "tip", "ok"].map(s => { const l = ev.issues.filter(i => i.sev === s); return l.length ? `<h3 class="t-${s}">${G[s]} (${l.length})</h3>${l.map(m => `<button class="msg" data-act="goto" data-n="${m.ref.node || ""}" data-c="${m.ref.conn || ""}">${orb(m.sev)}<div><span class="who">${esc(m.who)}</span><b>${esc(m.t)}</b><span>${esc(m.d)}</span>${m.fix ? `<p class="fix">${esc(m.fix)}</p>` : ""}</div></button>`).join("")}` : ""; }).join("");
  };

  /* ---------------------------------------------------------------- Power */
  const hbar = (name, p, goal) => { const inf = p.hours === Infinity, w = inf ? 100 : Math.min(100, p.hours / 12 * 100); return `<div class="bar" style="--w:${w};--b:${inf ? "#5fae58" : p.hours <= 0 ? "#ff4a30" : goal && p.hours < goal ? "#f0a020" : "#5fae58"};${goal ? `--g:${goal / 12 * 100};--gd:block` : ""}"><span>${esc(name)}</span><u></u><span>${inf ? "mains" : p.hours <= 0 ? "none" : R.h(p.hours)}</span></div>`; };
  VIEWS.power = () => {
    const ps = st.nodes.filter(n => { const p = ev.nodes[n.id].power; return p && p.kind !== "none"; }), s = ev.session, sup = Object.values(ev.supplies);
    let h = `<h2>Power right now</h2>`;
    h += !ps.length ? `<p>Nothing here needs power.</p>` : `<p>${s.dead ? `<b class="t-fail">Something has no usable power. See Checks.</b>` : s.limiter ? `On batteries, the first thing to run out is the <b>${esc(R.nodeName(st, s.limiter))}</b>.` : "Everything is on mains, so there is no time limit."}</p>${s.limiter && !s.dead ? `<p class="big">${R.h(s.hours)}</p><p class="dim">${R.h(s.worst)} in the worst case</p>` : ""}${ps.map(n => hbar(R.nodeName(st, n.id).replace(" Loop Station", "").replace(" (GarageBand)", ""), ev.nodes[n.id].power)).join("")}<p class="dim">Bars run from 0 to 12 hours.</p>`;
    if (ps.length) h += `<table><thead><tr><th>Item</th><th>Fed by</th><th class="num">Volts</th><th class="num">mA</th></tr></thead>${ps.map(n => { const d = R.def(n.type, st), p = ev.nodes[n.id].power; return `<tr><td><a href="#" data-act="sel" data-id="${n.id}">${esc(R.nodeName(st, n.id))}</a></td><td>${esc(p.supply ? R.nodeName(st, p.supply) : p.text)}</td><td class="num">${d.load.v} V${d.load.pol === "neg" ? " \u2296" : d.load.pol === "pos" ? " \u2295" : ""}</td><td class="num">${p.mA && !(d.battery && d.battery.builtin) ? p.mA : ""}</td></tr>`; }).join("")}</table><p class="dim">\u2296 center-negative, \u2295 center-positive. mA is the typical draw used for run times. Supplies are sized with the higher rated figure.</p>`;
    if (sup.length) h += `<h3>Supplies</h3>${sup.map(x => `<p><a href="#" data-act="sel" data-id="${x.id}">${esc(R.nodeName(st, x.id))}</a>${x.kind === "battery" ? `, ${x.wh.toFixed(0)} Wh` : ", mains"}</p>${x.outs.map(o => `<div class="bar" style="--w:${Math.min(100, o.mA / o.cap * 100)};--b:${o.mA > o.cap ? "#ff4a30" : o.mA > o.cap * 0.85 ? "#f0a020" : "#5fae58"}"><span>${esc(o.label.split(",")[0])}</span><u></u><span>${Math.round(o.mA)}/${Math.round(o.cap)} mA</span></div>`).join("")}`).join("")}`;
    const has = t => st.nodes.some(n => n.type === t), box = (k, t) => has(k) || (k === "rc1" && has("rc5")) ? `<label class="c"><input type="checkbox" data-act="pl" data-id="${k}" ${plan[k] ? "checked" : ""}>${t}</label>` : "";
    h += `<h3>Go battery: planner</h3><p>Pick what should run without a wall socket and for how long. Each plan is tried on your actual rig.</p><div>${box("microcosm", "Microcosm")}${box("rc1", has("rc1") ? "RC-1" : "RC-5")}${box("microkorg", "microKORG")}${box("dr40", "DR-40")}</div>
      <label class="f"><span>Play for <b id="hrs" class="t-ok">${plan.hours} h</b></span><input type="range" min="1" max="12" step="0.5" value="${plan.hours}" data-act="hours"></label>
      <div class="g2">${has("microkorg") ? `<label class="f">microKORG runs on<select data-act="mkfrom"><option value="cells" ${plan.mkFrom === "cells" ? "selected" : ""}>Its own 6 AAs</option><option value="pack" ${plan.mkFrom === "pack" ? "selected" : ""}>The same pack</option></select></label>` : ""}<label class="f">AA type<select data-act="pcell">${["eneloop", "eneloop_pro", "alkaline"].map(k => `<option value="${k}" ${plan.cell === k ? "selected" : ""}>${R.CELLS[k].name}</option>`).join("")}</select></label></div><div id="plans">${plansView()}</div>`;
    return h;
  };
  function plansView() {
    const any = ["microcosm", "rc1", "rc5"].some(t => st.nodes.some(n => n.type === t) && plan[t === "rc5" ? "rc1" : t]), pack = plan.mkFrom === "pack" && plan.microkorg && st.nodes.some(n => n.type === "microkorg");
    if (!any && !pack) return `<p>Tick a pedal, or run the microKORG from the pack, to see the plans.</p>`;
    const pickId = pack ? "iso" : "one";
    return R.PLANS.map(P => {
      const r = R.plan(st, P.id, plan), rows = r.rows.filter(x => x.p), short = rows.filter(x => x.p.hours < plan.hours && x.p.kind !== "mains"), warn = r.res.issues.filter(i => (i.sev === "fail" || i.sev === "warn") && r.banks.some(b => b.id === i.ref.node));
      return `<div class="card"><h4>${esc(P.t)} ${P.id === pickId ? `<span class="pick">my pick</span>` : ""}</h4><p class="dim">${esc(P.sub)}</p>${rows.map(x => hbar(x.name.replace(" Loop Station", ""), x.p, plan.hours)).join("")}
        <p>${r.banks.filter(b => b.mAh && b.s && b.s.typW).map(b => `<b>${b.mAh.toLocaleString("en-US")} mAh</b> bank feeding ${b.s.loads.map(l => esc(R.nodeName(r.st, l))).join(" and ")}: needs ${Math.ceil(plan.hours * b.s.typW / 0.85 / 3.7 * 10) * 100} mAh for ${R.h(plan.hours)}`).join("<br>") || `A fixed 36 Wh pack.`}</p>
        ${short.length ? `<p class="t-warn">Short of your target: ${short.map(x => esc(x.name) + " (" + R.h(x.p.hours) + ")").join(", ")}.${short.some(x => /microKORG/.test(x.name)) && plan.mkFrom === "cells" ? " Carry a second set of 6 AAs, or run it from the pack." : ""}</p>` : `<p class="t-ok">Reaches ${R.h(plan.hours)}.</p>`}${r.skipped ? `<p class="t-warn">This plan cannot feed the microKORG, so it stays on AAs.</p>` : ""}${warn.map(w => `<p class="t-${w.sev}">${esc(w.t)}</p>`).join("")}
        <p><b>For it:</b> ${esc(P.pros)}</p><p><b>Against:</b> ${esc(P.cons)}</p>${r.buy.length ? `<p><b>To buy:</b></p><ul class="plain">${r.buy.map(b => `<li>${b.buy} x ${esc(b.name)}: ${b.links.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(", ")}</li>`).join("")}</ul>` : ""}<div class="row"><button class="btn go" data-act="build" data-id="${P.id}">Build this on the table</button></div></div>`;
    }).join("");
  }

  /* ---------------------------------------------------------------- Tempo */
  VIEWS.tempo = () => {
    const r = ev.midi.rows, S1 = { ok: "ok", master: "ok", free: "off", bad: "warn", no: "warn", none: "off" };
    return `<h2>Who follows whose tempo</h2>${r.length ? `<table>${r.map(x => `<tr><td>${orbS(S1[x.state])}</td><td><a href="#" data-act="sel" data-id="${x.id}">${esc(x.name)}</a></td><td>${esc(x.text)}</td></tr>`).join("")}</table>` : `<p>Nothing on the table has MIDI.</p>`}
      ${msgs(ev.issues.filter(i => /MIDI|tempo|clock|lock to/i.test(i.t) && i.sev !== "ok"), true)}
      <h3>How to lock your rig together</h3><ul class="plain">
      <li><b>With what you own:</b> let the Microcosm lead. Its MIDI OUT goes to the microKORG's MIDI IN, with MIDI CLOCK on Auto. The arpeggiator and synced LFOs and delay then follow the pedal's tap tempo. This is how your photo is wired.</li>
      <li><b>Not the other way round:</b> the Microcosm waits for a MIDI Start message, which the microKORG reportedly never sends.</li>
      <li><b>With the phone in charge:</b> GarageBand can send clock (Song Settings, Advanced, Send MIDI Clock). It needs a USB-C MIDI interface or a Bluetooth MIDI adapter. In Live Loops, clock only runs while a performance is recording or playing.</li>
      <li><b>The RC-1 cannot join in.</b> It has no MIDI. The RC-5 does, over 3.5 mm TRS jacks.</li>
      <li>Open the scene “All on one tempo” to see the full version wired up.</li></ul>`;
  };

  /* ---------------------------------------------------------------- Sound */
  VIEWS.sound = () => `<h2>Where the sound goes</h2>${ev.signal.length ? ev.signal.map(s => `<h3>${esc(R.nodeName(st, s.id))} ${s.ok ? "" : `<span class="t-warn">does not reach a recorder or speaker</span>`}</h3>${s.connected ? s.list.map(l => { const w = l.conns.map(id => ev.conns[id].ch), nar = w.includes("left") ? "left channel only" : null; return `<div class="flow">${l.nodes.map(n => `<button data-act="sel" data-id="${n}">${esc(R.nodeName(st, n))}</button>`).join("<span>\u2192</span>")}</div><p class="dim">${nar ? `Somewhere on the way only the left channel survives. ` : ""}<a href="#" data-act="light" data-id="${l.conns.join(",")}">Light up this path</a></p>`; }).join("") : `<p class="dim">Not plugged in yet.</p>`}`).join("") : `<p>Add an instrument or a microphone to trace its signal.</p>`}
    <h3>TS, TRS and your phone</h3><ul class="plain"><li><b>TS</b> has one black band and carries one signal: mono.</li><li><b>TRS</b> has two bands and carries two: stereo, or one balanced signal.</li><li><b>Phone into AUDIO IN 2:</b> that jack is mono, so either adapter gives you the left channel only. Use the TRS adapter, since a TS one shorts the phone's right channel to ground. Then turn on iOS Mono Audio so left holds everything.</li><li><b>microKORG into Microcosm:</b> the Microcosm has a single stereo TRS input. HEADPHONES with one TRS cable gives stereo. So does L/MONO plus R through a 2 x TS to TRS Y-cable, which keeps the headphone jack free.</li></ul>`;

  /* ---------------------------------------------------------------- Cables and shopping */
  VIEWS.cables = () => {
    const L = S.lengths(), P = R.parts(st), sum = {}; st.conns.forEach(c => { const d = ev.conns[c.id].dom; sum[d] = (sum[d] || 0) + (L[c.id] || 0); });
    const need = P.rows.filter(r => r.buy), all = P.rows.filter(r => r.kind !== "gear" || R.def(r.id, st).cat === "power" || R.def(r.id, st).cat === "util");
    return `<h2>Cable list</h2>${st.conns.length ? `<p>Numbers match the tags on the table.</p><table><thead><tr><th>#</th><th>From and to</th><th class="num">Run</th><th class="num">Get</th></tr></thead>${st.conns.map((c, i) => { const cd = R.CABLES[c.cable], e = ev.conns[c.id]; return `<tr><td style="white-space:nowrap"><i class="dot" style="--c:${KCOL[e.dom]}"></i> ${i + 1}</td><td><a href="#" data-act="selc" data-id="${c.id}">${esc(R.nodeName(st, c.a.n))} to ${esc(R.nodeName(st, c.b.n))}</a><br><span class="dim">${esc(parts(c))}</span></td><td class="num">${cd.wireless ? "air" : cm(L[c.id] || 0)}</td><td class="num">${cd.hidden ? "" : buyLen(L[c.id] || 0)}</td></tr>`; }).join("")}</table>` : `<p>No cables yet.</p>`}
      <h3>Keeping it tidy</h3><p>Audio ${cm(sum.audio || 0)}, MIDI ${cm(sum.midi || 0)}, power ${cm(sum.power || 0)} in total.</p><div class="row"><button class="btn s" data-act="tidy">${S.opts.tidy ? "Loose routing" : "Tidy routing"}</button></div><ul class="plain"><li>Tidy routing bundles cables of the same kind and keeps power away from audio.</li><li>Where power has to meet audio, cross it at a right angle instead of running alongside.</li><li>Move gear closer and the lengths update, which shows how short your patch cables could be.</li></ul>
      <h3>To buy</h3>${need.length ? `<ul class="plain">${need.map(r => `<li><b>${r.buy} x ${esc(r.name)}</b><br>${r.links.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(", ")}</li>`).join("")}</ul><p class="dim">“Shop” links open a shopping search. The rest go to the product.</p>` : `<p class="t-ok">You already have everything this rig needs.</p>`}
      ${Object.keys(P.cells).length ? `<p>Batteries: ${Object.keys(P.cells).map(k => `${P.cells[k]} x ${R.CELLS[k].name}`).join(", ")}.</p>` : ""}
      <h3>What you own</h3><p class="dim">Change a number and the list above updates.</p><table><thead><tr><th>Part</th><th class="num">Used</th><th class="num">Own</th></tr></thead>${all.map(r => `<tr><td>${esc(r.name)}</td><td class="num">${r.need}</td><td class="num"><input class="qty" type="number" min="0" max="99" value="${r.have}" data-act="own" data-id="${esc(r.key)}" aria-label="How many you own: ${esc(r.name)}"></td></tr>`).join("")}</table>`;
  };

  /* ================================================================ drawing the panels */
  const TABS = [["info", "Details"], ["checks", "Checks"], ["power", "Power"], ["tempo", "Tempo"], ["sound", "Sound"], ["cables", "Cables"]];
  function verdict() {
    const c = ev.count, s = ev.session, pl = (n, a, b) => n + " " + (n === 1 ? a : b);
    const t = !st.nodes.length ? "Empty table" : c.fail ? pl(c.fail, "thing will not work", "things will not work") : c.warn ? "Works, with " + pl(c.warn, "thing", "things") + " to look at" : "Everything checks out";
    const u = !st.nodes.length ? "Add something to begin" : s.dead ? "Something has no usable power" : s.limiter ? "Batteries last about " + R.h(s.hours) + ". " + R.nodeName(st, s.limiter) + " runs out first." : s.mains ? "All on mains power" : "Nothing needs power";
    return [t, u];
  }
  let lastTop = "";
  function draw() {
    const b = $("#body"), k = tab + JSON.stringify(sel) + JSON.stringify(card), y = k === lastTop ? b.scrollTop : 0; lastTop = k;
    $("#tabs").innerHTML = TABS.map(([id, t]) => `<button role="tab" aria-selected="${id === tab}" data-tab="${id}">${t}${id === "checks" && (ev.count.fail || ev.count.warn) ? `<sup class="t-${ev.count.fail ? "fail" : "warn"}">${ev.count.fail || ev.count.warn}</sup>` : ""}</button>`).join("");
    b.innerHTML = VIEWS[tab](); b.scrollTop = y;
    const [t, u] = verdict(), v = $("#verdict"); v.firstElementChild.className = "orb " + (st.nodes.length ? ev.status : "off"); v.lastElementChild.innerHTML = `<b>${esc(t)}</b><small>${esc(u)}</small>`;
    $("#undo").disabled = !undo.length; $("#redo").disabled = !redo.length;
    if (cat === "custom") drawLib();
  }
  function drawScenes(cur) { const saved = store.get(KEYS) || {}; $("#scene").innerHTML = `<option value="">Open a scene</option><optgroup label="Ready-made">${R.SCENES.map(s => `<option value="b:${s.id}">${esc(s.t)}</option>`).join("")}</optgroup>${Object.keys(saved).length ? `<optgroup label="Saved here">${Object.keys(saved).map(k => `<option value="s:${esc(k)}">${esc(k)}</option>`).join("")}</optgroup>` : ""}`; $("#scene").value = cur || ""; }

  $("#tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) { tab = b.dataset.tab; S.lit = null; S.highlight(null); draw(); } });
  $("#body").addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b || /SELECT|INPUT/.test(b.tagName)) return; const D = b.dataset; e.preventDefault();
    ({
      sel: () => { select({ node: D.id }); S.focus(D.id); }, selc: () => select({ conn: D.id }), unplug: () => unplug(D.id), del: removeSel, turn, focus: () => S.focus(sel.node),
      copy: () => { const n = R.node(st, sel.node), m = addGear(n.type); m.set = R.clone(n.set); m.bat = n.bat; commit(); }, editgear: () => builder(R.def(D.id, st)),
      pick: () => { openPick = openPick === D.id ? null : D.id; draw(); }, link: () => connect({ n: sel.node, p: D.p }, { n: D.n, p: D.q }),
      swap: () => { const c = st.conns.find(x => x.id === D.id), o = R.options(st, c.a, c.b, S.dist(c.a, c.b)).list[+D.k].c; Object.assign(c, { cable: o.cable, flip: o.flip, adA: o.adA, adB: o.adB }); commit(); },
      flip: () => { const c = st.conns.find(x => x.id === D.id), on = c.adA.concat(c.adB).includes("dcflip"); c.adA = c.adA.filter(x => x !== "dcflip"); c.adB = c.adB.filter(x => x !== "dcflip"); if (!on) (R.port(st, c.b).lead ? c.adA : c.adB).push("dcflip"); commit(); },
      goto: () => { if (D.n) { select({ node: D.n }); S.focus(D.n); } else select({ conn: D.c }); }, light: () => { S.highlight(new Set(D.id.split(","))); say("Path lit on the table"); }, tidy: () => $("#tidy").click(),
      build: () => { const r = R.plan(st, D.id, plan); st = r.st; sel = null; commit(); tab = "power"; draw(); say("Built: " + r.P.t + ". Undo brings the old wiring back."); }
    }[D.act] || (() => {}))();
  });
  $("#body").addEventListener("change", e => {
    const D = e.target.dataset, v = e.target.value, n = sel && sel.node && R.node(st, sel.node); if (!D.act) return;
    if (D.act === "bat") { n.bat = v || null; commit(); }
    else if (D.act === "meas") { if (+v > 0) n.set.measured = +v; else delete n.set.measured; commit(); }
    else if (D.act === "set") { const s = R.def(n.type, st).settings.find(x => x.id === D.id); n.set[D.id] = D.num ? Math.min(s.max, Math.max(s.min, +v || s.def)) : v; commit(); }
    else if (D.act === "own") { st.owned[D.id] = Math.max(0, Math.round(+v || 0)); commit(); }
    else if (D.act === "pl") { plan[D.id] = e.target.checked; $("#plans").innerHTML = plansView(); }
    else if (D.act === "mkfrom") { plan.mkFrom = v; $("#plans").innerHTML = plansView(); }
    else if (D.act === "pcell") { plan.cell = v; $("#plans").innerHTML = plansView(); }
  });
  $("#body").addEventListener("input", e => { if (e.target.dataset.act === "hours") { plan.hours = +e.target.value; $("#hrs").textContent = R.h(plan.hours); $("#plans").innerHTML = plansView(); } });

  /* ================================================================ build your own */
  const PRESET_PORTS = [
    ["inTS", 'Mono in, 1/4"', { label: "INPUT", kind: "audio", dir: "in", jack: "jts", audio: { ch: "mono", level: "line" } }],
    ["inR", 'Second mono in, 1/4"', { label: "INPUT R", kind: "audio", dir: "in", jack: "jts", audio: { ch: "mono", level: "line" } }],
    ["inTRS", 'Stereo in, one 1/4" TRS', { label: "STEREO IN", kind: "audio", dir: "in", jack: "jtrs", audio: { ch: "stereo", level: "line" } }],
    ["inMini", "Stereo in, 3.5 mm", { label: "AUX IN", kind: "audio", dir: "in", jack: "jmini", audio: { ch: "stereo", level: "line" } }],
    ["inMic", "Mic in, XLR combo", { label: "MIC IN", kind: "audio", dir: "in", jack: "combo", audio: { ch: "bal", level: "mic" } }],
    ["outTS", 'Mono out, 1/4"', { label: "OUTPUT", kind: "audio", dir: "out", jack: "jts", audio: { ch: "mono", level: "line" } }],
    ["outR", 'Second mono out, 1/4"', { label: "OUTPUT R", kind: "audio", dir: "out", jack: "jts", audio: { ch: "mono", level: "line" } }],
    ["outMini", "Headphone out, 3.5 mm", { label: "PHONES", kind: "audio", dir: "out", jack: "jmini", audio: { ch: "stereo", level: "phones" } }],
    ["outPh", 'Headphone out, 1/4"', { label: "PHONES", kind: "audio", dir: "out", jack: "jtrs", audio: { ch: "stereo", level: "phones" } }],
    ["midiIn", "MIDI IN, 5-pin", { label: "MIDI IN", kind: "midi", dir: "in", jack: "din" }], ["midiOut", "MIDI OUT, 5-pin", { label: "MIDI OUT", kind: "midi", dir: "out", jack: "din" }],
    ["tmIn", "MIDI IN, 3.5 mm", { label: "MIDI IN", kind: "midi", dir: "in", jack: "jmini" }], ["tmOut", "MIDI OUT, 3.5 mm", { label: "MIDI OUT", kind: "midi", dir: "out", jack: "jmini" }]
  ];
  function builder(d) {
    const f = d ? d.form : { name: "", maker: "", cat: "pedal", w: 7, h: 6, d: 13, color: "#5f7f5a", pw: "neg9", v: 9, mA: 100, aa: 0, ports: ["inTS", "outTS"], start: false }, dl = $("#dlg"), o = (v, t, c) => `<option value="${v}" ${v === c ? "selected" : ""}>${t}</option>`;
    dl.innerHTML = `<form method="dialog"><h2>${d ? "Edit specs" : "Build your own"}</h2><p class="dim">Copy these off the spec sheet or the label by the power jack.</p>
      <div class="g2"><label class="f">Name<input name="name" required maxlength="40" value="${esc(f.name)}"></label><label class="f">Maker<input name="maker" maxlength="40" value="${esc(f.maker)}"></label></div>
      <div class="g2"><label class="f">Type<select name="cat">${o("inst", "Instrument (makes sound)", f.cat)}${o("pedal", "Pedal or effect", f.cat)}${o("rec", "Recorder or speaker (end of chain)", f.cat)}</select></label><label class="f">Color<input type="color" name="color" value="${esc(f.color)}" style="height:31px;padding:2px"></label></div>
      <div class="g3"><label class="f">Width, cm<input type="number" name="w" min="2" max="120" step="0.1" value="${f.w}"></label><label class="f">Depth, cm<input type="number" name="d" min="2" max="60" step="0.1" value="${f.d}"></label><label class="f">Height, cm<input type="number" name="h" min="0.5" max="50" step="0.1" value="${f.h}"></label></div>
      <fieldset><legend>Power</legend><div class="g2"><label class="f">Power jack<select name="pw">${o("neg9", "Barrel, center-negative (most pedals)", f.pw)}${o("pos9", "Barrel, center-positive", f.pw)}${o("usbc", "USB-C, 5 V", f.pw)}${o("minib", "USB mini-B, 5 V", f.pw)}${o("none", "Needs no power", f.pw)}</select></label><label class="f">Voltage (barrel jacks)<input type="number" name="v" min="3" max="24" step="0.5" value="${f.v}"></label><label class="f">Current draw, mA<input type="number" name="mA" min="0" max="5000" step="5" value="${f.mA}"></label><label class="f">AA batteries it can hold<input type="number" name="aa" min="0" max="12" value="${f.aa}"></label></div></fieldset>
      <fieldset><legend>Jacks</legend>${PRESET_PORTS.map(([k, t]) => `<label class="c"><input type="checkbox" name="ports" value="${k}" ${f.ports.includes(k) ? "checked" : ""}>${t}</label>`).join("")}</fieldset>
      <label class="c"><input type="checkbox" name="start" ${f.start ? "checked" : ""}>Sends MIDI Start as well as clock</label>
      <div class="row"><button class="btn go" value="ok">${d ? "Save changes" : "Put it on the table"}</button><button class="btn" value="no" formnovalidate>Cancel</button>${d ? `<button class="btn" value="del" formnovalidate>Delete this item</button>` : ""}</div></form>`;
    dl.onclose = () => {
      if (dl.returnValue === "del" && d) { const ids = st.nodes.filter(n => n.type === d.id).map(n => n.id); st.conns = st.conns.filter(c => !ids.includes(c.a.n) && !ids.includes(c.b.n)); st.nodes = st.nodes.filter(n => n.type !== d.id); st.custom = st.custom.filter(c => c.id !== d.id); sel = null; commit(); return drawLib(); }
      if (dl.returnValue !== "ok") return; const F = new FormData(dl.querySelector("form")), form = Object.assign(Object.fromEntries(F), { ports: F.getAll("ports"), start: F.has("start") });
      const nd = R.customDef(form, PRESET_PORTS, d ? d.id : R.uid("cust_"));
      if (d) { st.custom = st.custom.map(c => (c.id === d.id ? nd : c)); st.conns = st.conns.filter(c => R.port(st, c.a) && R.port(st, c.b)); commit(); drawLib(); } else { st.custom.push(nd); cat = "custom"; drawLib(); addGear(nd.id); }
    }; dl.returnValue = ""; dl.showModal();
  }
  R.customDef = (raw, P, id) => {
    const num = (v, a, b, z) => { const q = parseFloat(v); return Math.min(b, Math.max(a, isNaN(q) ? z : q)); }, txt = v => String(v || "").trim().slice(0, 40);
    const f = { name: txt(raw.name) || "Unnamed", maker: txt(raw.maker), cat: ["inst", "pedal", "rec"].includes(raw.cat) ? raw.cat : "pedal", color: /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : "#5f7f5a", w: num(raw.w, 2, 120, 8), d: num(raw.d, 2, 60, 12), h: num(raw.h, 0.5, 50, 5), pw: ["neg9", "pos9", "usbc", "minib", "none"].includes(raw.pw) ? raw.pw : "neg9", v: num(raw.v, 3, 24, 9), mA: num(raw.mA, 0, 5000, 100), aa: Math.round(num(raw.aa, 0, 12, 0)), ports: P.map(p => p[0]).filter(k => raw.ports.includes(k)), start: !!raw.start };
    const ps = P.filter(([k]) => f.ports.includes(k)).map(([k, , p]) => Object.assign(R.clone(p), { id: k, side: "back" })); if (f.pw !== "none") ps.push({ id: "dc", label: /usb|mini/.test(f.pw) ? "USB POWER" : "DC IN", kind: "power", dir: "in", jack: f.pw === "usbc" ? "usbc" : f.pw === "minib" ? "minib" : "dc", side: "back" }); ps.forEach((p, i) => (p.u = (i + 1) / (ps.length + 1)));
    const au = ps.filter(p => p.kind === "audio"), ins = au.filter(p => p.dir === "in").map(p => p.id), outs = au.filter(p => p.dir === "out").map(p => p.id), usb = f.pw === "usbc" || f.pw === "minib", mi = ps.some(p => p.kind === "midi" && p.dir === "in"), mo = ps.some(p => p.kind === "midi" && p.dir === "out");
    return { id, user: true, form: f, name: f.name, maker: f.maker || "Custom", cat: f.cat, size: [f.w, f.h, f.d], color: f.color, blurb: "Your own entry.", ports: ps, routes: ins.length && outs.length ? [{ from: ins, to: outs }] : [], audioSource: f.cat === "inst", audioSink: f.cat === "rec", load: f.pw === "none" ? undefined : { port: "dc", v: usb ? 5 : f.v, pol: usb ? "usb" : f.pw === "pos9" ? "pos" : "neg", rated: f.mA, typ: f.mA }, battery: f.aa ? { form: "AA", cells: f.aa, cc: { typ: Math.max(1, f.mA), worst: Math.max(1, f.mA * 1.2) } } : undefined, midi: mi || mo ? { canSend: mo, canFollow: mi, sendsStart: f.start } : undefined, settings: [], specs: [["Power", f.pw === "none" ? "None" : (usb ? "5 V USB" : f.v + " V, center-" + (f.pw === "pos9" ? "positive" : "negative")) + ", " + f.mA + " mA", "est", ""], ["Size", f.w + " x " + f.d + " x " + f.h + " cm", "est", ""]], notes: ["These figures are what you typed in."], sources: [] };
  };

  /* ================================================================ files, buttons, keys */
  const code = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), decode = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))));
  const dl = (name, url) => { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); };
  $("#scene").onchange = e => { const v = e.target.value; if (!v) return; const id = v.slice(2), b = v[0] === "b" && R.SCENES.find(s => s.id === id); open(b ? b.make() : (store.get(KEYS) || {})[id], b ? b.d : id + " opened"); tab = "info"; draw(); S.view("three"); };
  const back = (a, b) => { if (!a.length) return; b.push(JSON.stringify(st)); st = JSON.parse(a.pop()); last = JSON.stringify(st); store.set(KEY, st); sel = null; commit(); };
  $("#undo").onclick = () => { back(undo, redo); say("Undone"); }; $("#redo").onclick = () => { back(redo, undo); say("Redone"); };
  $("#save").onclick = () => { const n = prompt("Name this scene"); if (!n || !n.trim()) return; const s = store.get(KEYS) || {}; s[n.trim()] = st; store.set(KEYS, s); drawScenes("s:" + n.trim()); say("Saved in this browser"); };
  $("#export").onclick = () => { const u = URL.createObjectURL(new Blob([JSON.stringify(st, null, 2)], { type: "application/json" })); dl("instruments-scene.json", u); setTimeout(() => URL.revokeObjectURL(u), 2000); say("Scene downloaded"); };
  $("#import").onclick = () => $("#file").click(); $("#file").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const o = JSON.parse(await f.text()); if (!valid(o)) throw 0; open(o, "Scene opened"); } catch (x) { say("That file is not a scene from this page"); } };
  $("#share").onclick = async () => { const u = location.href.split("#")[0] + "#r=" + code(st); try { await navigator.clipboard.writeText(u); say("Link copied"); } catch (e) { prompt("Copy this link", u); } };
  $("#pic").onclick = () => { dl("instruments.png", S.picture()); say("Picture saved"); };
  $("#render").onclick = () => S.bryce(); $("#verdict").onclick = () => { tab = "checks"; draw(); };
  $("#left").addEventListener("click", e => { const b = e.target.closest("[data-view]"); if (b) S.view(b.dataset.view); });
  const press = (id, on) => $(id).setAttribute("aria-pressed", on);
  $("#wire").onclick = () => { const w = S.opts.mode !== "wire"; S.mode(w ? "wire" : "solid"); press("#wire", w); };
  $("#tidy").onclick = () => { S.opts.tidy = !S.opts.tidy; press("#tidy", S.opts.tidy); S.sync(st, ev); draw(); say(S.opts.tidy ? "Tidy routing" : "Loose routing"); };
  $("#tagsb").onclick = () => { S.opts.tags = !S.opts.tags; press("#tagsb", S.opts.tags); S.need(); };
  $("#skyb").onclick = () => { const k = Object.keys(S.SKIES), n = k[(k.indexOf(S.opts.sky) + 1) % k.length]; S.setSky(n); store.set("instruments.sky", n); say("Sky: " + S.SKIES[n].t); };
  document.addEventListener("pointerover", e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) say(b.dataset.tip); });
  addEventListener("keydown", e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || $("#dlg").open) return; const k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey;
    if (m && k === "z" && !e.shiftKey) { e.preventDefault(); $("#undo").click(); } else if (m && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); $("#redo").click(); } else if (m || e.altKey) return;
    else if (k === "escape") { disarm(); S.highlight(null); select(null); } else if ((k === "delete" || k === "backspace") && sel) { e.preventDefault(); removeSel(); } else if (k === "r") turn(); else if (k === "d" && sel && sel.node) { const n = R.node(st, sel.node), c = addGear(n.type); c.set = R.clone(n.set); c.bat = n.bat; commit(); }
  });

  /* ================================================================ wiring the 3D view to the app */
  Object.assign(S.on, {
    select: s => { if (s && s.port) { openPick = null; return select({ node: s.node }); } if (!s && card && armed) return; select(s); },
    connect, armed: () => armed, say, moved: () => commit(), mode: () => press("#wire", false), render: p => $("#render").style.setProperty("--p", p >= 1 ? 0 : p),
    hover: h => { if (!h) return; if (h.port) { const p = R.port(st, h.port); say(R.nodeName(st, h.port.n) + ": " + p.label + ", " + R.jackName(p)); } else if (h.node) say(R.nodeName(st, h.node)); else if (h.conn) { const c = st.conns.find(x => x.id === h.conn); if (c) say("Cable " + (st.conns.indexOf(c) + 1) + ": " + parts(c)); } },
    wirehover: (a, b) => { if (!b || b.n === a.n) return say("From " + R.port(st, a).label + ". Now pick the other jack."); const o = R.options(st, a, b, S.dist(a, b)), l = armed ? o.list.filter(x => x.c.cable === armed) : o.list; say(l.length ? { ok: "Works: ", tip: "Works: ", warn: "Works with a catch: ", fail: "Wrong: " }[l[0].ev.status] + parts(l[0].c) : armed ? "This cable does not reach that jack" : o.why); }
  });

  /* ================================================================ start */
  const fail = m => { $("#view").innerHTML = `<p style="padding:24px;color:#1c1409">${esc(m)}</p>`; };
  try { S.init($("#view")); } catch (e) { console.error(e); return fail("The 3D view could not start. Check that hardware acceleration (WebGL) is turned on in your browser."); }
  let first = null; const m = location.hash.match(/^#r=(.+)$/); if (m) { try { first = decode(m[1]); } catch (e) { say("That link was damaged"); } history.replaceState(null, "", location.pathname + location.search); }
  const shared = valid(first), saved = store.get(KEY); if (!shared) first = valid(saved) ? saved : R.SCENES[0].make();
  st = clean(first); const sky = store.get("instruments.sky"); if (S.SKIES[sky]) S.setSky(sky);
  drawScenes(!shared && !valid(saved) ? "b:now" : ""); commit({ fresh: true }); drawLib(); say(shared ? "Opened from a link" : "Drag from jack to jack to connect"); setTimeout(() => S.bryce(), 60);
  R.app = { get st() { return st; }, get ev() { return ev; }, connect, addGear, select, open, commit, setTab: t => { tab = t; draw(); } };
})(window);
