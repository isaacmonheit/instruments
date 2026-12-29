/* ---------------------------------------------------------------------------
   catalog.js : every instrument, power source, cable and adapter the app knows.

   TO ADD GEAR PERMANENTLY: copy a block in R.GEAR, change the id and numbers.
   (Or use "Build your own" in the app, which saves to this browser only.)

   Units: centimetres, volts, milliamps, watt-hours.
   conf (confidence) on a spec row:
     'manual' = from the maker's own manual
     'shop'   = from a retailer or secondary listing
     'photo'  = read off your setup photo
     'est'    = my estimate; replace it when you can measure it
--------------------------------------------------------------------------- */
(function (g) {
  const R = (g.RIG = g.RIG || {});

  /* ---------- where the numbers come from ---------- */
  R.SOURCES = {
    mk: { t: "Korg microKORG owner's manual (PDF)", u: "https://cdn.korg.com/us/support/download/files/8f226053113b3be59753dcce14e74cca.pdf" },
    mc: { t: "Hologram Microcosm manual (PDF)", u: "https://cdn.shopify.com/s/files/1/0920/2928/8752/files/MC_manual_WEB.pdf" },
    mcfaq: { t: "Hologram Microcosm FAQ", u: "https://hologramelectronics.freshdesk.com/support/solutions/articles/64000287589-microcosm-faqs" },
    rc1: { t: "BOSS RC-1 owner's manual (PDF)", u: "https://static.roland.com/assets/media/pdf/RC-1_eng03_W.pdf" },
    dr: { t: "TASCAM DR-40 manual, specifications", u: "https://www.manualsdir.com/manuals/789572/teac-dr-40.html?page=116" },
    dr2: { t: "TASCAM DR-40 manual, p.24 (ManualsLib)", u: "https://www.manualslib.com/manual/976043/Tascam-Dr-40.html?page=24" },
    gb: { t: "Apple: GarageBand for iPhone advanced song settings", u: "https://support.apple.com/en-lb/guide/garageband-iphone/chs2a762fad/ios" },
    ene: { t: "Panasonic eneloop BK-3MCCA specs", u: "https://panasonic.com/ca/consumer/batteries/rechargeable/eneloop/bk3mcca4ba.specs.html" },
    ka: { t: "KA-189 / microKORG adapter listing", u: "https://www.muziker.lt/korg-ka-189" },
    anker: { t: "Anker: what a 10,000 mAh bank really delivers", u: "https://www.anker.com/uk/blogs/power-banks/10-000mah-power-bank-how-many-charges" },
    rip: { t: "myVolts Ripcord 9V listing", u: "https://www.perfectcircuit.com/myvolts-ripcord-9v-center-negative.html" },
    joyo: { t: "Joyo JP-06W listing", u: "https://www.thomannmusic.com/joyo_jp_06w_zgpw_power_converter.htm" },
    rb: { t: "RockBoard Power Ace USB A3 listing", u: "https://www.thomann.de/ie/rockboard_usb_a_5v_voltage_converter.htm" },
    step: { t: "myVolts Step Up 9V listing", u: "https://www.perfectcircuit.com/myvolts-step-up-tip-9v-center-negative-2-1mm.html" },
    ada: { t: "Adafruit 6031 product page", u: "https://www.adafruit.com/product/6031" },
    hb: { t: "Harley Benton PowerPlant ISO-Li05 listing", u: "https://www.thomann.ie/harley_benton_powerplant_iso_li05_powerbank.htm" },
    mis: { t: "Mission Engineering 529i, Musician's Friend listing", u: "https://musiciansfriend.com/accessories/mission-engineering-usb-power-supply" },
    spot: { t: "Truetone 1 SPOT", u: "https://truetone.com/1SPOT/" },
    widi: { t: "CME WIDI Master", u: "https://zzounds.com/item--CMEWIDIMASTER" },
    c2: { t: "CME C2MIDI Pro", u: "https://www.cme-pro.com/c2midi-pro/" },
    rc5: { t: "BOSS RC-5 product page", u: "https://www.boss.info/us/products/rc-5/" },
    volca: { t: "Korg volca keys specifications", u: "https://www.korg.com/us/products/dj/volca_keys/page_2.php" },
    ka350: { t: "Korg KA-350 (center-positive) listing", u: "https://www.bhphotovideo.com/c/product/850145-REG/Korg_350012578000_KA350_Power_Adapter.html" },
    sky: { t: "Sweetwater: BigSky getting started", u: "https://www.sweetwater.com/sweetcare/articles/getting-started-with-the-strymon-bigsky/" },
    photo: { t: "Your setup photo", u: "" }
  };
  R.CONF = {
    manual: ["MANUAL", "From the maker's own manual"],
    shop: ["LISTING", "From a retailer or secondary listing"],
    photo: ["PHOTO", "Read off your setup photo"],
    est: ["ESTIMATE", "Not published. Replace it with a measured value when you can."]
  };
  R.shop = q => "https://www.google.com/search?tbm=shop&q=" + encodeURIComponent(q);

  /* ---------- connectors ---------- */
  R.PLUGS = {
    ts: '1/4" TS plug', trs: '1/4" TRS plug', mini: "3.5 mm TRS plug (aux)", xlrm: "XLR male plug (pins)", xlrf: "XLR female plug (holes)",
    din: "5-pin DIN plug", usba: "USB-A plug", usbc: "USB-C plug", minib: "USB mini-B plug", dc: "DC barrel plug 5.5 x 2.1 mm", bt: "Bluetooth"
  };
  R.JACKS = {
    jts: { name: '1/4" TS jack (mono)', accepts: ["ts", "trs"] },
    jtrs: { name: '1/4" TRS jack', accepts: ["ts", "trs"] },
    combo: { name: 'XLR + 1/4" TRS combo jack', accepts: ["xlrm", "trs", "ts"] },
    jmini: { name: "3.5 mm jack", accepts: ["mini"] },
    xlr3m: { name: "XLR male, 3-pin (on the mic)", accepts: ["xlrf"] },
    din: { name: "5-pin DIN MIDI jack", accepts: ["din"] },
    usba: { name: "USB-A port", accepts: ["usba"] },
    usbc: { name: "USB-C port", accepts: ["usbc"] },
    minib: { name: "USB mini-B port", accepts: ["minib"] },
    dc: { name: "DC barrel jack 5.5 x 2.1 mm", accepts: ["dc"] },
    bt: { name: "Bluetooth MIDI", accepts: ["bt"] }
  };

  /* ---------- cell chemistry ---------- */
  R.CELLS = {
    eneloop: { form: "AA", name: "eneloop AA (white)", v: 1.2, mAh: 2000, min: 1900, note: "The “2100” on the pack is the number of recharge cycles, not the capacity. Capacity is 2000 mAh typical, 1900 mAh minimum." },
    eneloop_pro: { form: "AA", name: "eneloop pro AA (black)", v: 1.2, mAh: 2550, min: 2500, note: "About 25% more runtime than the white cells, but far fewer recharge cycles." },
    alkaline: { form: "AA", name: "Alkaline AA", v: 1.5, mAh: 2500, min: 1800, note: "Starts at a higher voltage than NiMH, then sags under load. Not rechargeable." },
    alk9v: { form: "9V", name: "9 V alkaline block", v: 9, mAh: 500, min: 285, note: "BOSS specifies alkaline (6LR61) for the RC-1." }
  };

  const src = (...k) => k;
  const AUD = (ch, level, extra) => Object.assign({ ch, level }, extra || {});

  /* ==================================================================== GEAR
     size: [width, height, depth]; side: which face the jack is on;
     u: 0..1 position along that face (left to right seen from above/front,
        or back to front for the left and right faces). */
  const G = (R.GEAR = {});

  G.microkorg = {
    name: "microKORG", maker: "Korg", cat: "inst", size: [52.4, 7, 23.2], color: "#77746c", own: 1,
    blurb: "37-key analog-modeling synth and vocoder. Original 2002 model.",
    ports: [
      { id: "phones", label: "HEADPHONES", kind: "audio", dir: "out", jack: "jtrs", side: "back", u: 0.102, audio: AUD("stereo", "phones"), info: "Stereo on one TRS jack, 10 ohm, 35 mW max. Follows the VOLUME knob." },
      { id: "outL", label: "OUTPUT L/MONO", kind: "audio", dir: "out", jack: "jts", side: "back", u: 0.136, audio: AUD("mono", "line"), info: "Unbalanced, about 0 dBu max. Sums L+R to mono when it is the only output in use." },
      { id: "outR", label: "OUTPUT R", kind: "audio", dir: "out", jack: "jts", side: "back", u: 0.171, audio: AUD("mono", "line"), info: "Right side only. Use together with L/MONO." },
      { id: "in1", label: "AUDIO IN 1 DYNAMIC", kind: "audio", dir: "in", jack: "jts", side: "back", u: 0.216, audio: AUD("mono", "line"), info: '1/4" unbalanced. MIC/LINE switch beside it. This is the vocoder voice input.' },
      { id: "cond", label: "AUDIO IN 1 CONDENSER", kind: "audio", dir: "in", jack: "jmini", side: "back", u: 0.247, audio: AUD("mono", "mic", { bias: true }), info: "3.5 mm with +5 V for the included gooseneck mic. Overrides the DYNAMIC jack when used." },
      { id: "in2", label: "AUDIO IN 2 LINE", kind: "audio", dir: "in", jack: "jts", side: "back", u: 0.359, audio: AUD("mono", "line"), info: '1/4" unbalanced line input, 39 k ohm. External carrier for the vocoder.' },
      { id: "midiin", label: "MIDI IN", kind: "midi", dir: "in", jack: "din", side: "back", u: 0.54 },
      { id: "midiout", label: "MIDI OUT", kind: "midi", dir: "out", jack: "din", side: "back", u: 0.577 },
      { id: "midithru", label: "MIDI THRU", kind: "midi", dir: "out", thru: true, jack: "din", side: "back", u: 0.615, info: "Repeats whatever arrives at MIDI IN." },
      { id: "dc", label: "DC 9V", kind: "power", dir: "in", jack: "dc", side: "back", u: 0.911, info: "Center-negative, per the polarity symbol on Korg's rear-panel drawing." }
    ],
    routes: [{ from: ["in1", "cond", "in2"], to: ["phones", "outL", "outR"] }],
    audioSource: true,
    load: { port: "dc", v: 9, pol: "neg", rated: 600, typ: 430 },
    battery: { form: "AA", cells: 6, cc: { typ: 430, worst: 600 }, published: { alkaline: [4, 4] } },
    midi: { canSend: true, canFollow: true, sendsStart: false },
    settings: [
      { id: "in1", label: "AUDIO IN 1 switch", opts: [["mic", "MIC"], ["line", "LINE"]], def: "mic" },
      { id: "clock", label: "MIDI CLOCK (Global)", opts: [["auto", "Auto"], ["int", "Internal"], ["ext", "External"]], def: "auto" }
    ],
    specs: [
      ["Power input", "9 V DC, center-negative, 5.5 x 2.1 mm barrel", "manual", "mk"],
      ["Rated power", "6.5 W on the adapter. Korg's own replacement adapter is 9 V / 600 mA, so 600 mA is used for sizing.", "manual", "mk"],
      ["Typical draw", "about 430 mA (worked back from the 4 h alkaline battery life)", "est", ""],
      ["Batteries", "6 x AA. About 4 hours or more on alkaline.", "manual", "mk"],
      ["On 6 eneloops", "about 4.7 h typical, 3.2 h worst case. Korg does not publish a NiMH figure.", "est", ""],
      ["Main outputs", '2 x 1/4" TS unbalanced, 0 dBu max', "manual", "mk"],
      ["Headphones", '1/4" TRS stereo, 35 mW into 33 ohm', "manual", "mk"],
      ["Mic input max", "-33 dBu (MIC), -3.5 dBu (LINE)", "manual", "mk"],
      ["MIDI", "IN, OUT, THRU on 5-pin DIN", "manual", "mk"],
      ["Polyphony", "4 voices", "manual", "mk"],
      ["Size / weight", "524 x 232 x 70 mm, 2.2 kg without batteries", "manual", "mk"]
    ],
    notes: [
      "External audio is not mixed straight through. AUDIO IN 1/2 feed the synth as an oscillator or the vocoder, so the phone is only heard on a program set up to use it.",
      "The later microKORG XL uses the KA-350 adapter, which is center-POSITIVE. Never swap adapters between the two.",
      "NiMH cells sit at 7.2 V rather than 9 V, so the low-battery warning may show early."
    ],
    sources: src("mk", "ka")
  };

  G.microcosm = {
    name: "Microcosm", maker: "Hologram Electronics", cat: "pedal", size: [18, 5.1, 12], color: "#c9c8c4", own: 1,
    blurb: "Granular delay, sampler and 60-second looper.",
    ports: [
      { id: "exp", label: "EXP", kind: "ctrl", dir: "in", jack: "jtrs", side: "back", u: 0.12, info: "Expression pedal, TRS. Not for audio." },
      { id: "dc", label: "9V DC", kind: "power", dir: "in", jack: "dc", side: "back", u: 0.27 },
      { id: "midiout", label: "MIDI OUT/THRU", kind: "midi", dir: "out", jack: "din", side: "back", u: 0.38, info: "Sends its own clock and echoes MIDI IN by default." },
      { id: "midiin", label: "MIDI IN", kind: "midi", dir: "in", jack: "din", side: "back", u: 0.51 },
      { id: "outR", label: "OUTPUT R", kind: "audio", dir: "out", jack: "jts", side: "back", u: 0.67, audio: AUD("mono", "line") },
      { id: "outL", label: "OUTPUT L", kind: "audio", dir: "out", jack: "jts", side: "back", u: 0.79, audio: AUD("mono", "line"), info: "Carries the mono sum when it is the only output in use." },
      { id: "in", label: "MONO/STEREO IN (TRS)", kind: "audio", dir: "in", jack: "jtrs", side: "back", u: 0.9, audio: AUD("mono", "line"), info: "One TRS jack carries both channels: tip = left, ring = right. There is no separate right input." }
    ],
    routes: [{ from: ["in"], to: ["outL", "outR"] }],
    load: { port: "dc", v: 9, pol: "neg", rated: 450, min: 400, typ: 400 },
    midi: { canSend: true, canFollow: true, sendsStart: true, needsStart: true, softThru: "midiout" },
    settings: [
      { id: "inputMode", label: "Input Mode (Global Config, Activity knob)", opts: [["mono", "Mono (factory)"], ["stereo", "Stereo"]], def: "mono" },
      { id: "inputLevel", label: "Input Level (Global Config, Mix knob)", opts: [["inst", "Instrument (factory)"], ["line", "Line"]], def: "inst" },
      { id: "sendClock", label: "Send internal clock (Global Config, Filter knob)", opts: [["on", "On (factory)"], ["off", "Off"]], def: "on" }
    ],
    specs: [
      ["Power input", "9 V DC, center-negative, 2.1 mm barrel", "manual", "mc"],
      ["Current", "400 mA minimum in the manual. Hologram's FAQ asks for a supply able to give more than 450 mA, so 450 is used for sizing.", "manual", "mc"],
      ["Battery", "None. Always needs an external 9 V source.", "manual", "mc"],
      ["Actual draw", "Not published. Runtimes assume the full 400 mA, so real life should be as good or better.", "est", ""],
      ["Audio in", '1 x 1/4" TRS, mono or stereo (menu setting)', "manual", "mc"],
      ["Audio out", '2 x 1/4" TS, L and R', "manual", "mc"],
      ["Levels", "Instrument or line, in and out (menu setting)", "manual", "mc"],
      ["MIDI", "IN and OUT/THRU, 5-pin DIN", "manual", "mc"],
      ["Clock", "Sends clock. Follows external clock only after a MIDI Start message.", "manual", "mc"],
      ["Expression", '1/4" TRS, pot above 10 k ohm', "manual", "mc"],
      ["Looper", "60 seconds, stereo", "manual", "mc"],
      ["Size", "180 x 120 x 51 mm", "shop", ""]
    ],
    notes: [
      "The manual asks for an isolated supply and warns that a switching supply or a daisy chain can add noise. It is the first thing to move off the chain if you hear whine.",
      "Global Configuration: hold Shift + Phrase Looper for two seconds until the lights go amber.",
      "The order of the jacks along the back is taken from your photo, so EXP and MIDI IN positions are approximate."
    ],
    sources: src("mc", "mcfaq", "photo")
  };

  G.rc1 = {
    name: "RC-1 Loop Station", maker: "BOSS", cat: "pedal", size: [7.3, 5.9, 12.9], color: "#c3251c", own: 1,
    blurb: "One-knob stereo looper. No MIDI.",
    ports: [
      { id: "outA", label: "OUTPUT A (MONO)", kind: "audio", dir: "out", jack: "jts", side: "left", u: 0.4, audio: AUD("mono", "line"), info: "Also the power switch: the pedal only turns on with a plug in here." },
      { id: "outB", label: "OUTPUT B", kind: "audio", dir: "out", jack: "jts", side: "left", u: 0.56, audio: AUD("mono", "line") },
      { id: "stop", label: "STOP/UNDO", kind: "ctrl", dir: "in", jack: "jtrs", side: "right", u: 0.26, info: "For a footswitch (FS-5U, FS-6, FS-7). Not for audio." },
      { id: "inA", label: "INPUT A (MONO)", kind: "audio", dir: "in", jack: "jts", side: "right", u: 0.42, audio: AUD("mono", "line") },
      { id: "inB", label: "INPUT B", kind: "audio", dir: "in", jack: "jts", side: "right", u: 0.58, audio: AUD("mono", "line") },
      { id: "dc", label: "DC IN 9V", kind: "power", dir: "in", jack: "dc", side: "back", u: 0.62 }
    ],
    routes: [{ from: ["inA"], to: ["outA"] }, { from: ["inB"], to: ["outB"] }],
    load: { port: "dc", v: 9, pol: "neg", rated: 95, typ: 95 },
    battery: { form: "9V", cells: 1, published: { alk9v: [3, 3] } },
    settings: [],
    specs: [
      ["Power input", "9 V DC, center-negative (BOSS PSA series)", "manual", "rc1"],
      ["Current", "95 mA. Some shops list 85 mA.", "manual", "rc1"],
      ["Battery", "One 9 V alkaline block, about 3 hours", "manual", "rc1"],
      ["Inputs", '2 x 1/4" TS, 1 M ohm, -20 dBu nominal', "manual", "rc1"],
      ["Outputs", '2 x 1/4" TS, 1 k ohm, -20 dBu nominal', "manual", "rc1"],
      ["Record time", "about 12 minutes, stereo", "manual", "rc1"],
      ["MIDI", "None. Cannot sync to tempo.", "manual", "rc1"],
      ["Size / weight", "73 x 129 x 59 mm, 440 g with battery", "manual", "rc1"]
    ],
    notes: [
      "It has no clock input, so loops only match tempo as closely as you press the pedal. The RC-5 is the closest BOSS pedal with MIDI.",
      "Unplug OUTPUT A when you pack up, or an installed 9 V battery will drain.",
      "Keeping a 9 V battery inside while on external power works as a backup if the DC plug gets pulled."
    ],
    sources: src("rc1")
  };

  G.dr40 = {
    name: "DR-40", maker: "TASCAM", cat: "rec", size: [7, 3.5, 15.5], color: "#26262a", own: 1,
    blurb: "Four-track handheld recorder. The end of the chain.",
    ports: [
      { id: "inL", label: "EXT IN L", kind: "audio", dir: "in", jack: "combo", side: "front", u: 0.26, audio: AUD("bal", "line") },
      { id: "inR", label: "EXT IN R", kind: "audio", dir: "in", jack: "combo", side: "front", u: 0.74, audio: AUD("bal", "line") },
      { id: "line", label: "PHONES / LINE OUT", kind: "audio", dir: "out", jack: "jmini", side: "left", u: 0.42, audio: AUD("stereo", "phones"), info: "3.5 mm stereo, -14 dBV nominal, 20 mW into 32 ohm." },
      { id: "usb", label: "USB (mini-B)", kind: "power", dir: "in", jack: "minib", side: "right", u: 0.45, info: "Runs from any 5 V USB source." }
    ],
    routes: [{ from: ["inL", "inR"], to: ["line"] }],
    audioSink: true,
    load: { port: "usb", v: 5, pol: "usb", rated: 340, typ: 170 },
    battery: { form: "AA", cells: 3, modes: {
      "4ch44": { alkaline: 9, eneloop: 8.5 }, "4ch96": { alkaline: 8.5, eneloop: 8 }, "2ch44": { alkaline: 20.5, eneloop: 17 }, "2ch96": { alkaline: 16, eneloop: 12 }, "2chmp3": { alkaline: 18, eneloop: 15 }
    } },
    settings: [
      { id: "extin", label: "EXT IN setting", opts: [["line", "LINE"], ["mic", "MIC"], ["phantom", "MIC + PHANTOM"]], def: "line" },
      { id: "mode", label: "Recording mode", opts: [["4ch44", "4-channel WAV 44.1k/16"], ["4ch96", "4-channel WAV 96k/24"], ["2ch44", "2-channel WAV 44.1k/16"], ["2ch96", "2-channel WAV 96k/24"], ["2chmp3", "2-channel MP3 128k"]], def: "4ch44" }
    ],
    specs: [
      ["Batteries", "3 x AA, alkaline or NiMH", "manual", "dr"],
      ["On eneloop, 2-ch 44.1/16", "about 17 h recording", "manual", "dr"],
      ["On eneloop, 4-ch 44.1/16", "about 8.5 h recording. The 4CH light is on in your photo.", "manual", "dr"],
      ["External power", "5 V over USB mini-B, or the TASCAM PS-P515U adapter", "manual", "dr"],
      ["Power draw", "1.7 W, 0.34 A maximum", "manual", "dr2"],
      ["Inputs", '2 x XLR / 1/4" TRS combo, balanced, phantom available', "manual", "dr"],
      ["Line input", "+4 dBu nominal, +20 dBu max, 10 k ohm", "manual", "dr"],
      ["Mic input", "-19 dBV nominal, -3 dBV max, 2.2 k ohm", "manual", "dr"],
      ["Output", "3.5 mm stereo, -14 dBV nominal", "manual", "dr"],
      ["Size", "70 x 155 x 35 mm, mics closed", "shop", ""]
    ],
    notes: [
      "The cable is USB mini-B, the older chunky type. The DR-40X uses micro-B and the DR-40XP uses USB-C, so check before buying one.",
      "Phantom power shortens battery life a lot. An SM58 does not need it.",
      "MIDI: none."
    ],
    sources: src("dr", "dr2")
  };

  G.iphone = {
    name: "iPhone (GarageBand)", maker: "Apple", cat: "inst", size: [14.8, 0.8, 7.2], color: "#1d1d20", own: 1,
    blurb: "Drum machine and backing tracks. USB-C model assumed.",
    ports: [
      { id: "usbc", label: "USB-C", kind: "multi", dir: "io", jack: "usbc", side: "right", u: 0.5, audio: AUD("stereo", "phones"), info: "One port for audio, MIDI and charging. A hub is needed to do more than one at once." },
      { id: "bt", label: "Bluetooth MIDI", kind: "bt", dir: "io", jack: "bt", side: "top", u: 0.5, info: "MIDI over the air, leaving USB-C free. Not for audio: Bluetooth audio lags too much to play along with." }
    ],
    audioSource: true,
    load: { port: "usbc", v: 5, pol: "usb", rated: 1500, typ: 500 },
    battery: { form: "built-in", builtin: true, wh: 13, typW: 2.5, worstW: 3.7 },
    midi: { canSend: true, canFollow: false, sendsStart: true },
    settings: [
      { id: "monoAudio", label: "iOS Mono Audio (Settings > Accessibility > Audio)", opts: [["off", "Off"], ["on", "On"]], def: "off" },
      { id: "sendClock", label: "GarageBand: Send MIDI Clock", opts: [["off", "Off"], ["on", "On"]], def: "off" }
    ],
    specs: [
      ["Port", "USB-C (iPhone 15 or later)", "photo", ""],
      ["Battery", "about 13 Wh. Varies by model.", "est", ""],
      ["GarageBand draw", "about 2.5 W with the screen on, roughly 5 h", "est", ""],
      ["MIDI clock", "GarageBand can send it: Song Settings > Advanced > Send MIDI Clock", "manual", "gb"],
      ["Live Loops", "Clock is only sent while recording or playing back a Live Loops performance", "manual", "gb"],
      ["Following a clock", "I found no confirmation that GarageBand can follow external clock, so treat the phone as the master.", "est", ""]
    ],
    notes: [
      "Use Airplane mode with Bluetooth back on if you need it. A phone near unbalanced cables can cause buzzing.",
      "Going into a mono jack, turn on iOS Mono Audio so nothing panned right goes missing."
    ],
    sources: src("gb", "photo")
  };

  G.sm58 = {
    name: "SM58", maker: "Shure", cat: "rec", size: [16.2, 5.1, 5.1], color: "#3a3a3d", own: 1,
    blurb: "Dynamic vocal mic. Needs no power.",
    ports: [{ id: "xlr", label: "XLR OUT", kind: "audio", dir: "out", jack: "xlr3m", side: "right", u: 0.5, y: 2.5, audio: AUD("bal", "mic") }],
    audioSource: true, settings: [],
    specs: [
      ["Type", "Dynamic, cardioid", "est", ""],
      ["Power", "None. No battery and no phantom power needed.", "est", ""],
      ["Connector", "3-pin XLR male, so the cable end must be XLR female", "photo", ""],
      ["Output", "Mic level. Needs a mic preamp or a MIC input.", "est", ""]
    ],
    notes: ["Into the microKORG it needs an XLR female to 1/4\" TS cable, with the AUDIO IN 1 switch set to MIC.", "Straight into the DR-40 a normal XLR cable works, with EXT IN set to MIC."],
    sources: src("photo")
  };

  /* ---------- extra gear to try out ---------- */
  G.rc5 = {
    name: "RC-5 Loop Station", maker: "BOSS", cat: "pedal", size: [7.3, 5.9, 12.9], color: "#a3192b", own: 0,
    blurb: "Stereo looper with MIDI clock. The tempo-synced alternative to the RC-1.",
    ports: [
      { id: "outA", label: "OUTPUT A (MONO)", kind: "audio", dir: "out", jack: "jts", side: "left", u: 0.4, audio: AUD("mono", "line"), info: "Works as the power switch, like other BOSS compacts." },
      { id: "outB", label: "OUTPUT B", kind: "audio", dir: "out", jack: "jts", side: "left", u: 0.56, audio: AUD("mono", "line") },
      { id: "inA", label: "INPUT A (MONO)", kind: "audio", dir: "in", jack: "jts", side: "right", u: 0.42, audio: AUD("mono", "line") },
      { id: "inB", label: "INPUT B", kind: "audio", dir: "in", jack: "jts", side: "right", u: 0.58, audio: AUD("mono", "line") },
      { id: "midiin", label: "MIDI IN (3.5 mm)", kind: "midi", dir: "in", jack: "jmini", side: "back", u: 0.2 },
      { id: "midiout", label: "MIDI OUT (3.5 mm)", kind: "midi", dir: "out", jack: "jmini", side: "back", u: 0.38 },
      { id: "dc", label: "DC IN 9V", kind: "power", dir: "in", jack: "dc", side: "back", u: 0.72 }
    ],
    routes: [{ from: ["inA"], to: ["outA"] }, { from: ["inB"], to: ["outB"] }],
    load: { port: "dc", v: 9, pol: "neg", rated: 170, typ: 170 },
    battery: { form: "9V", cells: 1, cc: { typ: 170, worst: 170 } },
    midi: { canSend: true, canFollow: true, sendsStart: true },
    settings: [],
    specs: [
      ["Power input", "9 V DC, center-negative", "shop", "rc5"],
      ["Current", "about 170 mA. I could not confirm this in a manual, so check before buying a supply.", "est", ""],
      ["MIDI", "IN and OUT on 3.5 mm TRS. Needs a TRS to 5-pin adapter cable (BOSS BMIDI-5-35).", "shop", "rc5"],
      ["Record time", "1.5 h per phrase, 13 h total", "shop", "rc5"]
    ],
    notes: ["Drop it in place of the RC-1 to see your whole rig lock to one tempo."], sources: src("rc5")
  };
  G.volca = {
    name: "volca keys", maker: "Korg", cat: "inst", size: [19.3, 4.6, 11.5], color: "#2f2c2a", own: 0,
    blurb: "Small analog synth. Center-POSITIVE power: a good test of the polarity checker.",
    ports: [
      { id: "phones", label: "HEADPHONE OUT", kind: "audio", dir: "out", jack: "jmini", side: "back", u: 0.75, audio: AUD("stereo", "phones") },
      { id: "midiin", label: "MIDI IN", kind: "midi", dir: "in", jack: "din", side: "back", u: 0.25 },
      { id: "dc", label: "DC 9V", kind: "power", dir: "in", jack: "dc", side: "back", u: 0.92, info: "Center-positive." }
    ],
    audioSource: true, routes: [],
    load: { port: "dc", v: 9, pol: "pos", rated: 300, typ: 200 },
    battery: { form: "AA", cells: 6, cc: { typ: 200, worst: 300 }, published: { alkaline: [10, 10] } },
    midi: { canSend: false, canFollow: true }, settings: [],
    specs: [
      ["Power input", "9 V DC, center-POSITIVE (Korg KA-350)", "shop", "ka350"],
      ["Batteries", "6 x AA, alkaline or NiMH. About 10 h on alkaline.", "manual", "volca"],
      ["Current", "about 200 mA (worked back from battery life)", "est", ""],
      ["MIDI", "IN only, 5-pin DIN. Can follow clock.", "manual", "volca"],
      ["Size", "193 x 115 x 46 mm", "manual", "volca"]
    ],
    notes: ["Never plug this into a normal pedal daisy chain without a polarity-reversing cable, and even then prefer its own adapter or batteries."], sources: src("volca", "ka350")
  };
  G.bigsky = {
    name: "BigSky", maker: "Strymon", cat: "pedal", size: [17.1, 6.8, 13], color: "#4f7fb5", own: 0,
    blurb: "Stereo reverb pedal with MIDI.",
    ports: [
      { id: "inL", label: "INPUT L", kind: "audio", dir: "in", jack: "jts", side: "back", u: 0.9, audio: AUD("mono", "line") },
      { id: "inR", label: "INPUT R", kind: "audio", dir: "in", jack: "jts", side: "back", u: 0.78, audio: AUD("mono", "line") },
      { id: "outL", label: "OUTPUT L", kind: "audio", dir: "out", jack: "jts", side: "back", u: 0.64, audio: AUD("mono", "line") },
      { id: "outR", label: "OUTPUT R", kind: "audio", dir: "out", jack: "jts", side: "back", u: 0.52, audio: AUD("mono", "line") },
      { id: "midiin", label: "MIDI IN", kind: "midi", dir: "in", jack: "din", side: "back", u: 0.36 },
      { id: "midiout", label: "MIDI OUT", kind: "midi", dir: "out", jack: "din", side: "back", u: 0.23 },
      { id: "dc", label: "9V DC", kind: "power", dir: "in", jack: "dc", side: "back", u: 0.09 }
    ],
    routes: [{ from: ["inL", "inR"], to: ["outL", "outR"] }],
    load: { port: "dc", v: 9, pol: "neg", rated: 300, typ: 300 },
    midi: { canSend: false, canFollow: false, softThru: "midiout" }, settings: [],
    specs: [["Power input", "9 V DC, center-negative, 300 mA", "shop", "sky"], ["Battery", "None", "shop", "sky"], ["MIDI", "IN and OUT, 5-pin DIN", "shop", ""], ["Size", "171 x 130 x 69 mm", "shop", ""]],
    notes: ["Jack positions are approximate."], sources: src("sky")
  };
  G.speaker = {
    name: "Powered speaker", maker: "Generic", cat: "rec", size: [18, 27, 20], color: "#2b2b2e", own: 0,
    blurb: "One active monitor. Add two for stereo.",
    ports: [{ id: "in", label: "LINE IN", kind: "audio", dir: "in", jack: "combo", side: "back", u: 0.4, y: 9, audio: AUD("bal", "line") }],
    audioSink: true, settings: [], specs: [["Input", 'XLR / 1/4" TRS combo, line level', "est", ""], ["Power", "Its own mains lead, not modeled here", "est", ""]], notes: [], sources: []
  };
  G.headphones = {
    name: "Headphones", maker: "Generic", cat: "rec", size: [17, 7, 18], color: "#2a2a2e", own: 0,
    blurb: "3.5 mm stereo headphones.",
    ports: [{ id: "plug", label: "Headphone plug", kind: "audio", dir: "in", lead: "mini", side: "right", u: 0.6, audio: AUD("stereo", "line", { phonesLoad: true }) }],
    audioSink: true, settings: [], specs: [["Plug", '3.5 mm TRS. Needs a 3.5 mm to 1/4" TRS adapter for the microKORG.', "est", ""]],
    notes: ["Never plug headphones into the RC-1 outputs. BOSS warns it can damage them."], sources: src("rc1")
  };

  /* ==================================================================== POWER */
  G.wall9 = {
    name: "9 V wall adapter", maker: "Yours: check the label", cat: "power", size: [5.2, 4.2, 7], color: "#232326", own: 1,
    blurb: "Pedal-style wall adapter, center-negative.",
    ports: [{ id: "out", label: "9 V plug", kind: "power", dir: "out", lead: "dc", side: "right", u: 0.5 }],
    supply: { kind: "mains", outs: { out: { v: 9, pol: "neg", mA: 1700, setting: "mA" } } },
    settings: [{ id: "mA", label: "Rated output printed on the label (mA)", num: true, min: 100, max: 5000, step: 50, def: 1700 }],
    specs: [["Output", "9 V DC, center-negative", "est", ""], ["Current", "1700 mA assumed, as on a Truetone 1 SPOT. Read the real figure off the label and set it above.", "est", "spot"]],
    notes: ["This number decides whether your daisy chain is safe. Microcosm + RC-1 + microKORG need about 1150 mA."], sources: src("spot"),
    buy: [["Truetone 1 SPOT 9V 1700 mA", "https://truetone.com/1SPOT/"]]
  };
  G.daisy = {
    name: "Daisy chain harness", maker: "Generic", cat: "power", size: [5, 1.6, 2.6], color: "#1c1c1f", own: 1,
    blurb: "Splits one 9 V supply to several pedals. Every plug shares the same ground.",
    ports: [
      { id: "in", label: "Chain input", kind: "power", dir: "in", jack: "dc", side: "left", u: 0.5 },
      { id: "o1", label: "Plug 1", kind: "power", dir: "out", lead: "dc", side: "front", u: 0.1 },
      { id: "o2", label: "Plug 2", kind: "power", dir: "out", lead: "dc", side: "front", u: 0.3 },
      { id: "o3", label: "Plug 3", kind: "power", dir: "out", lead: "dc", side: "front", u: 0.5 },
      { id: "o4", label: "Plug 4", kind: "power", dir: "out", lead: "dc", side: "front", u: 0.7 },
      { id: "o5", label: "Plug 5", kind: "power", dir: "out", lead: "dc", side: "front", u: 0.9 }
    ],
    distrib: { in: "in", outs: ["o1", "o2", "o3", "o4", "o5"] }, settings: [],
    specs: [["Plugs", "5 shown. Yours looks longer, with several spare plugs near the mic.", "photo", ""], ["Isolation", "None", "est", ""]],
    notes: ["It is a splitter, not a supply. The current of everything on it adds up at the adapter."], sources: src("photo"),
    buy: [["Truetone MC5 or MC8 daisy chain", R.shop("Truetone MC8 1 SPOT daisy chain cable")]]
  };
  const bankSpecs = extra => [["Rating basis", "mAh is quoted at 3.7 V inside the pack. At 5 V you get roughly 60 to 75% of that number.", "shop", "anker"], ["Usable energy", "85% of the watt-hours is assumed at the USB port", "est", ""]].concat(extra);
  const bankSettings = (mAh, off) => [
    { id: "mAh", label: "Capacity (mAh)", num: true, min: 1000, max: 50000, step: 500, def: mAh },
    { id: "off", label: "Auto shut-off below (mA at 5 V)", num: true, min: 0, max: 300, step: 10, def: off }
  ];
  G.bank10 = {
    name: "Power bank, 2 x USB-A", maker: "10,000 mAh class", cat: "power", size: [7, 2, 14.5], color: "#30343c", own: 0,
    blurb: "The one you had in mind: 10,000 mAh with two USB-A ports.",
    ports: [
      { id: "a1", label: "USB-A 1", kind: "power", dir: "out", jack: "usba", side: "back", u: 0.28 },
      { id: "a2", label: "USB-A 2", kind: "power", dir: "out", jack: "usba", side: "back", u: 0.72 }
    ],
    supply: { kind: "battery", bank: true, usable: 0.85, totalmA: 3000, outs: { a1: { v: 5, pol: "usb", mA: 2400, group: "bank" }, a2: { v: 5, pol: "usb", mA: 2400, group: "bank" } } },
    settings: bankSettings(10000, 60),
    specs: bankSpecs([["Ports", "5 V / 2.4 A each, 3 A together. Typical figures: check yours.", "est", ""], ["Ground", "Both ports share one ground, so two pedals on one bank are not isolated", "est", ""]]),
    notes: ["Many banks switch off when they think nothing is charging. A light load on its own, such as the DR-40, can trigger that. Look for a “low-current” or “always-on” mode."], sources: src("anker"),
    buy: [["10,000 mAh bank with 2 USB-A ports", R.shop("10000mAh power bank dual USB-A 5V 2.4A low current mode")]]
  };
  G.bank5 = {
    name: "Small power bank", maker: "5,000 mAh class", cat: "power", size: [6.4, 1.6, 9.6], color: "#4a4f5a", own: 0,
    blurb: "One small bank per pedal is the cheapest way to get true isolation.",
    ports: [{ id: "a1", label: "USB-A", kind: "power", dir: "out", jack: "usba", side: "back", u: 0.5 }],
    supply: { kind: "battery", bank: true, usable: 0.85, totalmA: 2400, outs: { a1: { v: 5, pol: "usb", mA: 2400, group: "bank" } } },
    settings: bankSettings(5000, 60), specs: bankSpecs([["Ports", "5 V / 2.4 A typical", "est", ""]]), notes: [], sources: src("anker"),
    buy: [["5,000 mAh bank with USB-A", R.shop("5000mAh power bank USB-A 5V 2.4A slim")]]
  };
  G.bankpd = {
    name: "USB-C PD power bank", maker: "10,000 mAh class", cat: "power", size: [7, 2.4, 13], color: "#23262d", own: 0,
    blurb: "Can put out 9 V directly, so no step-up converter is needed.",
    ports: [
      { id: "c1", label: "USB-C PD", kind: "power", dir: "out", jack: "usbc", side: "back", u: 0.3 },
      { id: "a1", label: "USB-A", kind: "power", dir: "out", jack: "usba", side: "back", u: 0.72 }
    ],
    supply: { kind: "battery", bank: true, usable: 0.85, totalmA: 4000, outs: { c1: { v: 5, pol: "usb", mA: 3000, pd: { 9: 2220 }, group: "bank" }, a1: { v: 5, pol: "usb", mA: 2400, group: "bank" } } },
    settings: bankSettings(10000, 60), specs: bankSpecs([["USB-C PD", "9 V / 2.22 A (20 W). The label must list a 9 V output.", "est", ""]]),
    notes: ["Some banks re-negotiate when you plug something into the second port, which briefly cuts power. Test it before a show."], sources: src("anker", "ada"),
    buy: [["10,000 mAh 20 W USB-C PD bank", R.shop("10000mAh power bank USB-C PD 20W 9V output")]]
  };
  G.hbiso = {
    name: "PowerPlant ISO-Li05", maker: "Harley Benton", cat: "power", size: [15, 4, 8], color: "#17181b", own: 0,
    blurb: "Rechargeable pedal supply with isolated 9 V outputs, plus one strong output for the microKORG.",
    ports: [
      { id: "i1", label: "ISO 1, 9 V 500 mA", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.1 },
      { id: "i2", label: "ISO 2, 9 V 500 mA", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.26 },
      { id: "i3", label: "ISO 3, 9 V 300 mA", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.42 },
      { id: "i4", label: "ISO 4, 9 V 300 mA", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.58 },
      { id: "x", label: "Switchable, 9 V 2000 mA", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.76, info: "Not isolated. Switchable 9, 12 or 18 V: make sure it is on 9 V." },
      { id: "c", label: "USB-C 18 W", kind: "power", dir: "out", jack: "usbc", side: "back", u: 0.92 }
    ],
    supply: { kind: "battery", wh: 36, usable: 0.92, outs: {
      i1: { v: 9, pol: "neg", mA: 500, group: "i1" }, i2: { v: 9, pol: "neg", mA: 500, group: "i2" }, i3: { v: 9, pol: "neg", mA: 300, group: "i3" }, i4: { v: 9, pol: "neg", mA: 300, group: "i4" },
      x: { v: 9, pol: "neg", mA: 2000, group: "x" }, c: { v: 5, pol: "usb", mA: 3000, group: "x" } } },
    settings: [],
    specs: [["Battery", "36 Wh (7.2 V, 5000 mAh)", "shop", "hb"], ["Isolated outputs", "2 x 9 V 500 mA and 2 x 9 V 300 mA", "shop", "hb"], ["Switchable output", "9 V 2 A, 12 V 1.5 A or 18 V 1 A, not isolated", "shop", "hb"], ["USB-C", "18 W", "shop", "hb"], ["Charge time", "about 2 hours", "shop", "hb"], ["Real-world check", "One reviewer got 3 h 49 min at about 1.1 A, which matches this calculator", "shop", "hb"], ["Price seen", "EUR 89, December 2026", "shop", "hb"]],
    notes: ["The one box here that can run Microcosm, RC-1 and microKORG together from a battery."], sources: src("hb"),
    buy: [["Thomann", "https://www.thomann.ie/harley_benton_powerplant_iso_li05_powerbank.htm"]]
  };
  G.mission = {
    name: "529i", maker: "Mission Engineering", cat: "power", size: [16, 3.6, 8.6], color: "#5a5d63", own: 0,
    blurb: "Rechargeable supply with eight isolated 9 V outputs.",
    ports: [
      { id: "h1", label: "9 V 500 mA (1)", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.1 },
      { id: "h2", label: "9 V 500 mA (2)", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.27 },
      { id: "l1", label: "9 V 300 mA (3)", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.44 },
      { id: "l2", label: "9 V 300 mA (4)", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.61 },
      { id: "l3", label: "9 V 300 mA (5)", kind: "power", dir: "out", jack: "dc", side: "back", u: 0.78 }
    ],
    supply: { kind: "battery", wh: 29.6, usable: 0.85, outs: {
      h1: { v: 9, pol: "neg", mA: 500, group: "h1" }, h2: { v: 9, pol: "neg", mA: 500, group: "h2" }, l1: { v: 9, pol: "neg", mA: 300, group: "l1" }, l2: { v: 9, pol: "neg", mA: 300, group: "l2" }, l3: { v: 9, pol: "neg", mA: 300, group: "l3" } } },
    settings: [],
    specs: [["Battery", "29.6 Wh", "shop", "mis"], ["Outputs", "8 isolated: 2 x 500 mA and 6 x 300 mA. Five shown here.", "shop", "mis"], ["Rated runtime", "4 hours at a 500 mA load", "shop", "mis"], ["Charge time", "about 3.5 hours", "shop", "mis"]],
    notes: ["No single output is strong enough for the microKORG, so keep that on eneloops."], sources: src("mis"),
    buy: [["Sweetwater", "https://www.sweetwater.com/c1382--Mission_Engineering--Pedalboard_Power_Supplies"], ["Musician's Friend", "https://musiciansfriend.com/accessories/mission-engineering-usb-power-supply"]]
  };
  G.usbwall = {
    name: "USB wall charger", maker: "Generic 5 V", cat: "power", size: [5, 5, 3.2], color: "#e8e6e0", own: 0,
    blurb: "Mains power for the DR-40 or the phone.",
    ports: [{ id: "a1", label: "USB-A", kind: "power", dir: "out", jack: "usba", side: "back", u: 0.3 }, { id: "c1", label: "USB-C", kind: "power", dir: "out", jack: "usbc", side: "back", u: 0.72 }],
    supply: { kind: "mains", outs: { a1: { v: 5, pol: "usb", mA: 2400, group: "u" }, c1: { v: 5, pol: "usb", mA: 3000, pd: { 9: 2220 }, group: "u" } } },
    settings: [], specs: [["Output", "5 V, 2.4 A on USB-A, 20 W on USB-C", "est", ""]], notes: [], sources: [],
    buy: [["USB-A + USB-C 20 W charger", R.shop("20W USB-C PD USB-A wall charger")]]
  };

  /* ==================================================================== SPLITTERS, HUBS, MIDI BOXES */
  G.y2ts = {
    name: 'Y-cable: 2 x 1/4" TS to 1/4" TRS', maker: "Hosa STP-202 type", cat: "util", size: [4, 1.6, 2.4], color: "#16161a", own: 0,
    blurb: "Joins L and R onto one stereo TRS plug. The proper way from L/MONO + R into the Microcosm.",
    ports: [
      { id: "l", label: "LEFT plug (TS)", kind: "audio", dir: "in", lead: "ts", side: "back", u: 0.3, audio: AUD("mono", "line", { pass: true }) },
      { id: "r", label: "RIGHT plug (TS)", kind: "audio", dir: "in", lead: "ts", side: "back", u: 0.7, audio: AUD("mono", "line", { pass: true }) },
      { id: "st", label: "STEREO plug (TRS)", kind: "audio", dir: "out", lead: "trs", side: "left", u: 0.5, audio: AUD("stereo", "line") }
    ],
    routes: [{ from: ["l", "r"], to: ["st"] }], settings: [],
    specs: [["Wiring", "Tip = left, ring = right", "shop", ""], ["Also sold as", "Insert cable", "shop", ""]], notes: [], sources: [],
    buy: [["Hosa STP-202, Sweetwater", "https://www.sweetwater.com/store/detail/STP202"]]
  };
  G.ymini = {
    name: 'Y-cable: 3.5 mm to 2 x 1/4" TS', maker: "Hosa CMP-153 type", cat: "util", size: [4, 1.6, 2.4], color: "#16161a", own: 0,
    blurb: "Splits a phone or headphone output into separate left and right 1/4\" plugs.",
    ports: [
      { id: "st", label: "3.5 mm plug (stereo)", kind: "audio", dir: "in", lead: "mini", side: "left", u: 0.5, audio: AUD("stereo", "line", { pass: true }) },
      { id: "l", label: "LEFT plug (TS)", kind: "audio", dir: "out", lead: "ts", side: "back", u: 0.3, audio: AUD("mono", "line") },
      { id: "r", label: "RIGHT plug (TS)", kind: "audio", dir: "out", lead: "ts", side: "back", u: 0.7, audio: AUD("mono", "line") }
    ],
    routes: [{ from: ["st"], to: ["l", "r"] }], settings: [],
    specs: [["Wiring", "Tip = left, ring = right", "shop", ""]], notes: [], sources: [],
    buy: [["Hosa CMP-153, Sweetwater", "https://www.sweetwater.com/store/detail/CMP153"]]
  };
  G.hub = {
    name: "USB-C hub for the phone", maker: "Audio + USB + charging", cat: "util", size: [9, 1.4, 4], color: "#8d9096", own: 0,
    blurb: "Lets the iPhone do audio, MIDI and charging at the same time.",
    ports: [
      { id: "host", label: "USB-C lead to phone", kind: "usb", dir: "io", lead: "usbc", side: "left", u: 0.5 },
      { id: "aux", label: "3.5 mm audio out", kind: "audio", dir: "out", jack: "jmini", side: "back", u: 0.2, audio: AUD("stereo", "phones") },
      { id: "u1", label: "USB-A (MIDI)", kind: "usb", dir: "io", jack: "usba", side: "back", u: 0.5 },
      { id: "u2", label: "USB-C (MIDI)", kind: "usb", dir: "io", jack: "usbc", side: "back", u: 0.75 },
      { id: "pd", label: "USB-C power in", kind: "power", dir: "in", jack: "usbc", side: "right", u: 0.5 }
    ],
    bridge: true, hub: true, routes: [{ from: ["host"], to: ["aux"] }], settings: [],
    load: { port: "pd", v: 5, pol: "usb", rated: 1500, typ: 700, optional: true },
    specs: [["Look for", "A 3.5 mm jack, at least one USB data port, and PD pass-through", "est", ""]], notes: ["Charging and audio on the same phone is a common source of whine. Unplug the charger first if you hear it."], sources: [],
    buy: [["USB-C hub with 3.5 mm audio and PD", R.shop("USB-C hub iPhone 3.5mm audio USB-A PD charging")]]
  };
  G.c2midi = {
    name: "USB-C MIDI interface", maker: "CME C2MIDI Pro type", cat: "util", size: [6, 1.4, 2.4], color: "#1a2b4a", own: 0,
    blurb: "Puts 5-pin MIDI IN and OUT on the phone.",
    ports: [
      { id: "usb", label: "USB-C plug", kind: "usb", dir: "io", lead: "usbc", side: "left", u: 0.5 },
      { id: "out", label: "MIDI OUT plug (to gear's MIDI IN)", kind: "midi", dir: "out", lead: "din", side: "right", u: 0.3 },
      { id: "in", label: "MIDI IN plug (from gear's MIDI OUT)", kind: "midi", dir: "in", lead: "din", side: "right", u: 0.7 }
    ],
    bridge: true, settings: [], specs: [["Type", "Class-compliant USB MIDI, 1 in and 1 out, no driver", "shop", "c2"], ["iPhone support", "Expected because it is class-compliant, but I found no listing that names the iPhone 15 or later", "est", ""]],
    notes: ["It fills the phone's only port, so add a hub if you also want wired audio."], sources: src("c2"),
    buy: [["CME C2MIDI Pro", "https://www.cme-pro.com/c2midi-pro/"], ["Thomann", "https://www.thomann.co.uk/cme_c2midi_pro.htm"]]
  };
  G.widi = {
    name: "Bluetooth MIDI (WIDI Master)", maker: "CME", cat: "util", size: [4, 1.8, 2], color: "#0f1013", own: 0,
    blurb: "Wireless MIDI from the phone, leaving USB-C free for audio.",
    ports: [
      { id: "bt", label: "Bluetooth to phone", kind: "bt", dir: "io", jack: "bt", side: "top", u: 0.5 },
      { id: "out", label: "Plug for gear's MIDI IN", kind: "midi", dir: "out", lead: "din", side: "right", u: 0.3 },
      { id: "in", label: "Main plug for gear's MIDI OUT", kind: "midi", dir: "in", lead: "din", side: "right", u: 0.7, info: "This plug is also how it gets power." }
    ],
    bridge: true, needsMidiOutPower: true, settings: [],
    specs: [["Power", "Drawn from the gear's MIDI OUT jack (3.3 or 5 V)", "shop", "widi"], ["Latency", "From 3 ms between two WIDI units. No iPhone figure found.", "shop", "widi"], ["Clock", "Passes MIDI clock", "shop", "widi"]],
    notes: ["Both plugs go to the same instrument: the main one into MIDI OUT for power, the small one into MIDI IN."], sources: src("widi"),
    buy: [["zZounds", "https://zzounds.com/item--CMEWIDIMASTER"]]
  };

  /* ==================================================================== CABLES
     ends: [source end, destination end]. cond: signal conductors + ground. */
  R.CABLES = {
    ts: { name: '1/4" TS instrument cable', short: "TS", dom: ["audio"], ends: ["ts", "ts"], cond: 1, color: "#d9642c", own: 1, what: "One signal wire plus ground: mono, unbalanced. One black band on the plug.", use: "Mono jack to mono jack: synth outputs, pedals.", buy: [["Shop", R.shop('1/4" TS instrument cable')]] },
    tspatch: { name: '1/4" TS patch cable, right-angle', short: "TS patch", dom: ["audio"], ends: ["ts", "ts"], cond: 1, color: "#d9642c", own: 4, short_len: true, what: "Same wiring as an instrument cable, but short with flat right-angle plugs.", use: "Pedal to pedal. Four of these are in your photo.", buy: [["Shop", R.shop('1/4" TS flat patch cable right angle 30cm')]] },
    trs: { name: '1/4" TRS cable', short: "TRS", dom: ["audio"], ends: ["trs", "trs"], cond: 2, color: "#e8a33d", own: 1, what: "Two signal wires plus ground. Carries stereo unbalanced, or mono balanced. Two black bands on the plug.", use: "microKORG HEADPHONES to Microcosm IN in stereo.", buy: [["Shop", R.shop('1/4" TRS cable stereo')]] },
    xlrts: { name: 'XLR female to 1/4" TS mic cable', short: "XLR to TS", dom: ["audio"], ends: ["xlrf", "ts"], cond: 1, color: "#a8432f", own: 1, coiled: true, what: "Takes a balanced mic and ties the cold leg to ground, giving an unbalanced mono plug.", use: "SM58 to microKORG AUDIO IN 1. This is your coiled cable.", buy: [["Shop", R.shop('XLR female to 1/4" TS microphone cable')]] },
    xlr: { name: "XLR mic cable", short: "XLR", dom: ["audio"], ends: ["xlrf", "xlrm"], cond: 2, color: "#a8432f", own: 0, what: "Balanced three-wire cable. Rejects hum over long runs.", use: "SM58 straight into the DR-40.", buy: [["Shop", R.shop("XLR microphone cable")]] },
    aux: { name: "3.5 mm aux cable", short: "Aux", dom: ["audio"], ends: ["mini", "mini"], cond: 2, color: "#cf8f86", own: 1, what: "Stereo unbalanced on 3.5 mm plugs at both ends.", use: "Needs a USB-C adapter at the phone end.", buy: [["Shop", R.shop("3.5mm TRS aux cable")]] },
    usbcaux: { name: "USB-C to 3.5 mm audio cable", short: "USB-C to aux", dom: ["audio"], ends: ["usbc", "mini"], cond: 2, color: "#cf8f86", own: 1, what: "Has a tiny audio converter (DAC) inside the USB-C plug. The braided cable in your photo.", use: "iPhone to anything with a 3.5 mm jack.", buy: [["Shop", R.shop("USB-C to 3.5mm aux cable DAC iPhone")]] },
    summini: { name: '3.5 mm to 1/4" mono summing cable', short: "Mono sum", dom: ["audio"], ends: ["mini", "ts"], cond: 1, sum: true, color: "#cf8f86", own: 0, what: "Mixes left and right through resistors into one mono plug, so nothing is lost and nothing is shorted.", use: "The tidy way from phone audio into a mono input.", buy: [["Shop", R.shop('3.5mm stereo to 1/4" mono summing cable resistor')]] },
    midi: { name: "5-pin MIDI cable", short: "MIDI", dom: ["midi"], ends: ["din", "din"], color: "#5f86d6", own: 1, what: "Carries notes, tempo clock and control data in one direction. No audio.", use: "Always OUT to IN.", buy: [["Shop", R.shop("5-pin DIN MIDI cable")]] },
    midi35: { name: "3.5 mm TRS to 5-pin MIDI cable (Type A)", short: "TRS MIDI", dom: ["midi"], ends: ["mini", "din"], rev: true, color: "#5f86d6", own: 0, what: "Connects small-jack MIDI gear to 5-pin gear. BOSS and most new gear use Type A wiring.", use: "BOSS RC-5 to microKORG or Microcosm.", buy: [["BOSS BMIDI-5-35", R.shop("BOSS BMIDI-5-35 MIDI cable")]] },
    dcdc: { name: "DC barrel cable, male to male", short: "DC", dom: ["power"], ends: ["dc", "dc"], color: "#e2c33a", own: 0, what: "Straight-through 5.5 x 2.1 mm pedal power lead. Keeps center-negative as it is.", use: "From a multi-output supply to one pedal. Usually included with the supply.", buy: [["Shop", R.shop("pedal power cable 2.1mm male to male center negative")]] },
    ripcord: { name: "USB-A to 9 V step-up cable, 1 A", short: "USB to 9V (1 A)", dom: ["power"], ends: ["usba", "dc"], conv: { from: 5, v: 9, mA: 1000, pol: "neg", eff: 0.87 }, color: "#e2c33a", own: 0, what: "Boosts a power bank's 5 V to 9 V center-negative, up to 1000 mA. Not isolated.", use: "Microcosm from a power bank.", src: "rip", buy: [["myVolts Ripcord, Perfect Circuit", "https://www.perfectcircuit.com/myvolts-ripcord-9v-center-negative.html"], ["Thomann", "https://www.thomann.de/ie/myvolts_ripcord_9v_dc_center_negative.htm"]] },
    joyo: { name: "Isolated USB to 9 V converter, 400 mA", short: "USB to 9V (isolated)", dom: ["power"], ends: ["usba", "dc"], conv: { from: 5, v: 9, mA: 400, pol: "neg", eff: 0.8, iso: true }, color: "#d9d06a", own: 0, what: "Same job, but the listing says its input is isolated, which breaks the ground loop between two pedals on one bank. 400 mA max.", use: "RC-1. Too small for the Microcosm's 450 mA recommendation.", src: "joyo", buy: [["Joyo JP-06W, Thomann ($8.90 in Dec 2026)", "https://www.thomannmusic.com/joyo_jp_06w_zgpw_power_converter.htm"]] },
    rockboard: { name: "USB-A to 9 V converter, 500 mA", short: "USB to 9V (500 mA)", dom: ["power"], ends: ["usba", "dc"], conv: { from: 5, v: 9, mA: 500, pol: "neg", eff: 0.85 }, color: "#e2c33a", own: 0, what: "RockBoard Power Ace USB A3 type. 9 V center-negative, up to 500 mA.", use: "One mid-size pedal.", src: "rb", buy: [["Thomann", "https://www.thomann.de/ie/rockboard_usb_a_5v_voltage_converter.htm"]] },
    pd9: { name: "USB-C PD to 9 V cable, center-negative", short: "PD to 9V", dom: ["power"], ends: ["usbc", "dc"], conv: { pd: 9, v: 9, mA: 3000, pol: "neg", eff: 0.98 }, color: "#f0d860", own: 0, what: "Asks a PD bank for 9 V directly, so no boost converter. Up to 3 A, limited by the bank.", use: "Feeding your existing daisy chain from a battery.", src: "step", buy: [["myVolts Step Up tip, Perfect Circuit", "https://www.perfectcircuit.com/myvolts-step-up-tip-9v-center-negative-2-1mm.html"], ["Reverb", "https://reverb.com/item/98472930-myvolts-step-up-usb-to-dc-tip-9v-center-negative"]] },
    pd9pos: { name: "USB-C PD to 9 V cable, center-POSITIVE", short: "PD to 9V (+)", dom: ["power"], ends: ["usbc", "dc"], conv: { pd: 9, v: 9, mA: 3000, pol: "pos", eff: 0.98 }, color: "#c94f4f", own: 0, what: "Adafruit 6031. Cheap and good, but the polarity is backwards for guitar pedals.", use: "Only with a polarity reverser, or for center-positive gear.", src: "ada", buy: [["Adafruit 6031 ($2.25 in Dec 2026)", "https://www.adafruit.com/product/6031"]] },
    usbminib: { name: "USB-A to mini-B cable", short: "USB mini-B", dom: ["power"], ends: ["usba", "minib"], color: "#d8d5cb", own: 0, what: "The older, chunkier small USB plug.", use: "Powering the DR-40 from a bank or charger.", buy: [["Shop", R.shop("USB-A to mini-B cable")]] },
    usbac: { name: "USB-A to USB-C cable", short: "USB A-C", dom: ["power", "usb"], ends: ["usba", "usbc"], color: "#d8d5cb", own: 1, what: "Charging and data.", use: "Phone charging.", buy: [["Shop", R.shop("USB-A to USB-C cable")]] },
    usbcc: { name: "USB-C to USB-C cable", short: "USB C-C", dom: ["power", "usb"], ends: ["usbc", "usbc"], color: "#d8d5cb", own: 1, what: "Charging and data.", use: "Phone or hub charging.", buy: [["Shop", R.shop("USB-C to USB-C cable")]] },
    lead: { name: "Built-in lead", short: "Lead", dom: ["audio", "midi", "power", "usb"], ends: [null, null], color: "#9a958a", own: 99, hidden: true, what: "The cable that is permanently attached to this item.", use: "" },
    air: { name: "Bluetooth link", short: "Bluetooth", dom: ["bt"], ends: ["bt", "bt"], color: "#7fc4ff", own: 99, hidden: true, wireless: true, what: "No cable.", use: "" }
  };

  /* ==================================================================== ADAPTERS
     takes: the plug that goes into it; gives: the plug it presents. */
  R.ADAPTERS = {
    mini_ts: { name: '3.5 mm to 1/4" TS adapter (mono)', short: '3.5 to 1/4" TS', takes: "mini", gives: "ts", cond: 1, dom: ["audio"], own: 1, what: "Mono plug. With a stereo source, the right channel is usually shorted to ground inside it.", buy: [["Shop", R.shop('3.5mm female to 1/4" TS male adapter')]] },
    mini_trs: { name: '3.5 mm to 1/4" TRS adapter (stereo)', short: '3.5 to 1/4" TRS', takes: "mini", gives: "trs", cond: 2, dom: ["audio"], own: 1, what: "Stereo plug. Keeps left and right separate. In a mono jack the right channel is simply left unconnected.", buy: [["Shop", R.shop('3.5mm female to 1/4" TRS male adapter')]] },
    q_mini: { name: '1/4" to 3.5 mm adapter', short: '1/4" to 3.5', takes: "trs", also: ["ts"], gives: "mini", cond: 2, dom: ["audio"], own: 0, what: 'Puts a 1/4" plug into a 3.5 mm jack.', buy: [["Shop", R.shop('1/4" TRS female to 3.5mm male adapter')]] },
    usbc_aux: { name: "USB-C to 3.5 mm headphone adapter", short: "USB-C dongle", takes: "mini", gives: "usbc", cond: 2, dom: ["audio"], own: 1, what: "The small phone dongle with a DAC inside.", buy: [["Shop", R.shop("Apple USB-C to 3.5mm headphone jack adapter")]] },
    xlrm_trs: { name: 'XLR to 1/4" TRS adapter', short: 'XLR to 1/4"', takes: "xlrm", gives: "trs", cond: 2, dom: ["audio"], own: 0, what: 'Turns the pins end of an XLR cable into a 1/4" plug.', buy: [["Shop", R.shop('XLR female to 1/4" TRS male adapter')]] },
    ac: { name: "USB-A to USB-C adapter (OTG)", short: "A to C", takes: "usba", gives: "usbc", dom: ["usb", "power"], own: 0, what: "Lets a USB-A plug go into a USB-C port.", buy: [["Shop", R.shop("USB-C male to USB-A female OTG adapter")]] },
    dcflip: { name: "DC polarity reverser", short: "Polarity flip", takes: "dc", gives: "dc", flip: true, dom: ["power"], own: 0, what: "Swaps center-negative and center-positive. Label it clearly.", buy: [["Shop", R.shop("2.1mm DC polarity reversal cable pedal")]] }
  };

  R.CATS = [
    ["gear", "Gear"], ["power", "Power"], ["cable", "Cables"], ["adapter", "Adapters"], ["util", "Splitters & MIDI"], ["cell", "Batteries"], ["custom", "Build your own"]
  ];
})(typeof window !== "undefined" ? window : globalThis);
