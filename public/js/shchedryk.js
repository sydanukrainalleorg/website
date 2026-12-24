/* "Shchedryk" (Mykola Leontovych, 1916 — public domain; known in English as Carol of the Bells),
   played in the browser with the Web Audio API for the GMAH online Christmas cards (/api/card).
   Plays /audio/shchedryk.mp3 (a recording of the synthesis below) through an <audio> element: iPhones mute
   Web Audio when the ring switch is on silent, and in-app browsers may not start it. The file is preloaded
   as a blob, so Safari does not need HTTP Range support. The live synthesis is only the last fallback.
   API: Shchedryk.play(), Shchedryk.stop(), Shchedryk.playing(), Shchedryk.onend = fn */
(function () {
  var ctx = null, master = null, timer = null, on = false;
  var B = 0.4; // one beat, s (3/4 time)
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  // MIDI note numbers
  var G3 = 55, D3 = 50, Eb3 = 51, F3 = 53,
      G4 = 67, A4 = 69, Bb4 = 70, C5 = 72, D5 = 74, G5 = 79;

  function reverb() {
    var len = ctx.sampleRate * 2.2, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = buf.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    var c = ctx.createConvolver(); c.buffer = buf; return c;
  }
  function bell(n, t, dur, vol) {
    var car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.type = 'sine'; mod.type = 'sine';
    car.frequency.value = hz(n); mod.frequency.value = hz(n) * 3.5;
    mg.gain.setValueAtTime(hz(n) * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(master);
    car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }
  function low(n, t, dur, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = hz(n);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  // one bar of the ostinato: Bb A Bb G (quarter, eighth, eighth, quarter... held)
  function ost(t, up, v) {
    var k = up ? 12 : 0;
    bell(Bb4 + k, t, 1.1, v); bell(A4 + k, t + B, 0.7, v * .85); bell(Bb4 + k, t + 1.5 * B, 0.7, v * .85); bell(G4 + k, t + 2 * B, 1.2, v);
  }
  var BASS = [G3, F3, Eb3, D3];  // the falling line under the ostinato
  var TOP = [D5, C5, C5, Bb4];   // a soft upper voice above it

  function score(t0) {
    var bar = 3 * B, t = t0, i;
    for (i = 0; i < 4; i++, t += bar) ost(t, false, .22);                                   // 1–4: bells alone
    for (i = 0; i < 8; i++, t += bar) { ost(t, false, .22); low(BASS[i % 4], t, bar * .95, .16); } // 5–12: + bass
    for (i = 0; i < 8; i++, t += bar) { ost(t, false, .2); low(BASS[i % 4], t, bar * .95, .16); bell(TOP[i % 4], t, bar * 1.1, .1); } // 13–20
    for (i = 0; i < 8; i++, t += bar) {                                                       // 21–28: an octave up, high chimes
      ost(t, true, .14); ost(t, false, .12); low(BASS[i % 4], t, bar * .95, .16);
      if (i % 2 === 0) { bell(G5, t, 1.6, .09); bell(D5, t + B * 1.5, 1.2, .07); }
    }
    for (i = 0; i < 3; i++, t += bar) ost(t, false, .18 - i * .05);                           // 29–31: fading
    bell(G4, t, 3, .18); bell(Bb4, t, 3, .12); bell(D5, t, 3, .1); low(G3 - 12, t, 3, .18); // final G minor chord
    return t + 3 - t0;
  }

  function synth() {
    if (on) return;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.9;
    var dry = ctx.createGain(), wet = ctx.createGain(), rv = reverb();
    dry.gain.value = 0.8; wet.gain.value = 0.35;
    master.connect(dry); master.connect(rv); rv.connect(wet); dry.connect(ctx.destination); wet.connect(ctx.destination);
    on = true;
    var len = score(ctx.currentTime + 0.15);
    timer = setTimeout(function () { synthStop(); }, (len + 2.5) * 1000);
  }
  function synthStop() {
    if (!on) return; on = false; clearTimeout(timer);
    try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.15); var c = ctx; setTimeout(function () { c.close(); }, 600); } catch (e) {}
    if (typeof api.onend === 'function') api.onend();
  }
  // --- the recording ---
  var SRC = '/audio/shchedryk.mp3', el = new Audio(), blobUrl = null, want = false, usingBlob = false;
  el.preload = 'auto'; el.setAttribute('playsinline', '');
  function changed() { if (typeof api.onend === 'function') api.onend(); }
  var ready = (window.fetch ? fetch(SRC).then(function (r) { if (!r.ok) throw 0; return r.blob(); }) : Promise.reject())
    .then(function (b) {
      blobUrl = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }));
      if (!want) { usingBlob = true; el.src = blobUrl; }
    });
  ready.catch(function () {});
  function start() { var p = el.play(); return p && p.then ? p : Promise.resolve(); }
  function play() {
    if (want || on) return; want = true;
    if (!el.src) el.src = SRC;            // tapped before the preload finished
    start().catch(function () {
      if (!want) return;
      return ready.then(function () {
        if (!want) return;
        if (!usingBlob) { usingBlob = true; el.src = blobUrl; }
        return start();
      }).catch(function () { if (want) { want = false; synth(); changed(); } });
    });
  }
  function stop() { want = false; el.pause(); synthStop(); changed(); }
  el.addEventListener('ended', function () { want = false; changed(); });
  el.addEventListener('pause', function () { if (want && !el.ended && !el.error && el.currentTime > 0) { want = false; changed(); } });
  var api = { play: play, stop: stop, playing: function () { return want || on; }, onend: null };
  window.Shchedryk = api;
})();
