/* Spellogik: inloggning, skaka tomten, avslöjande, snö och ljud. */
(function () {
  const $ = id => document.getElementById(id);
  const tomte = $('tomte'), hatTip = $('hatTip'), brim = $('brim'), browsEl = $('brows'), faceEl = $('surprise'), pupils = $('pupils'), dizzy = $('dizzy'), bubble = $('bubble');
  const meter = $('meter'), meterFill = $('meterFill'), shadow = $('tshadow');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  /* ---------------- data från länken ---------------- */
  const tok = location.hash.replace(/^#/, '');
  const raw = tok ? SS.decode(tok) : null;
  // Länkar från en gammal dragning (med personer som inte längre är med) gäller inte
  const isOld = raw && (raw.v !== SS.LIST_ID || !SS.HUMANS.includes(raw.g) || !SS.HUMANS.includes(raw.r));
  const data = isOld ? null : raw;
  const doneKey = data ? 'ss-done-' + data.id + '-' + data.g : '';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  let phases = [];      // vad som ska avslöjas, i ordning
  let phaseIdx = 0;
  let active = false;   // räknas skakningen?

  if (!data) {
    $('nolink').hidden = false;
    if (isOld) $('nolink').querySelector('p:not(.lead)').innerHTML = 'Den här länken kommer från en <b>gammal dragning</b> och gäller inte längre. Be den som håller i Secret Santa om din nya länk.';
  } else {
    phases = data.t ? ['__ted__', data.r] : [data.r];
    $('login').hidden = false;
    if (!TOUCH) setTimeout(() => $('nameInput').focus({ preventScroll: true }), 300);
  }

  $('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('nameInput').value;
    if (SS.norm(v) !== SS.norm(data.g)) {
      $('loginErr').textContent = 'Hmm, den här länken verkar tillhöra någon annan. Kolla att du öppnat din egen länk!';
      $('nameInput').select();
      return;
    }
    $('nameInput').blur();
    $('login').hidden = true;
    unlockAudio();
    if (store.get(doneKey)) {
      phaseIdx = phases.length - 1;
      showReveal(phases[phaseIdx], true);
    } else {
      startShaking();
    }
  });

  /* ---------------- pratbubbla ---------------- */
  let bubbleTimer = 0;
  function say(text, ms) {
    bubble.textContent = text;
    bubble.classList.remove('hide', 'pop');
    void bubble.offsetWidth; // starta om pop-animationen
    bubble.classList.add('pop');
    clearTimeout(bubbleTimer);
    if (ms) bubbleTimer = setTimeout(() => bubble.classList.add('hide'), ms);
  }

  function startShaking() {
    active = true;
    progress = 0; shownProgress = 0; milestone = 0;
    meter.hidden = false;
    meter.classList.remove('hot');
    say(phaseIdx === 0 ? (TOUCH ? 'Håll tummen på mig & skaka!' : 'Ta tag i mig & skaka!') : 'Skaka igen!');
  }

  /* ---------------- regler-modal ---------------- */
  const rules = $('rules');
  document.querySelectorAll('[data-open-rules]').forEach(b => b.addEventListener('click', () => (rules.hidden = false)));
  $('rulesBtn').addEventListener('click', () => (rules.hidden = false));
  rules.addEventListener('click', e => { if (e.target === rules || e.target.closest('[data-close]')) rules.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') rules.hidden = true; });

  /* ---------------- ljud ---------------- */
  let ac = null, master = null, soundOn = store.get('ss-sound') !== 'off';
  const soundBtn = $('soundBtn');
  const syncSoundBtn = () => soundBtn.classList.toggle('off', !soundOn);
  syncSoundBtn();
  soundBtn.addEventListener('click', () => { soundOn = !soundOn; store.set('ss-sound', soundOn ? 'on' : 'off'); syncSoundBtn(); if (soundOn) { unlockAudio(); bell(1046, 0, .12); } });
  function unlockAudio() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination);
        // iOS: spela en tyst buffert i samma tryck för att låsa upp ljudet
        const src = ac.createBufferSource();
        src.buffer = ac.createBuffer(1, 1, 22050);
        src.connect(ac.destination); src.start(0);
      }
      if (ac.state !== 'running') ac.resume();
    } catch (e) { ac = null; }
  }
  // Bjällra: två deltoner räcker och är snälla mot mobilens processor
  function bell(freq, delay = 0, vol = .1) {
    try { bellRaw(freq, delay, vol); } catch (e) {}
  }
  function bellRaw(freq, delay, vol) {
    if (!soundOn || !ac || ac.state !== 'running') return;
    const t = ac.currentTime + delay;
    [[1, 1, .9], [2.76, .35, .35]].forEach(([m, v, len]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * v, t + .005);
      g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + len + .05);
    });
  }
  // Pentatonisk skala – låter alltid fint, och tonen stiger ju närmare målet man kommer
  const SCALE = [523, 587, 659, 784, 880, 1046, 1175, 1319, 1568, 1760, 2093];
  // litet förvånat "oj!" när man tar tag i tomten
  function gasp() {
    try { gaspRaw(); } catch (e) {}
  }
  function gaspRaw() {
    if (!soundOn || !ac || ac.state !== 'running') return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(900, t + .14);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
    o.connect(g).connect(master); o.start(t); o.stop(t + .25);
  }
  function fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => bell(f, i * .11 + (i > 3 ? .1 : 0), .13));
  }

  /* ---------------- fysik för tomten ----------------
   * Tomten sitter fast i fingret med en mjuk fjäder: han följer tummen men
   * släpar och svänger lite efter, och gungar tillbaka när man släpper.
   * Fysiken räknas i små delsteg så att den blir jämn oavsett bildfrekvens.
   */
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  let surp = 0, surpVel = 0, surpriseUntil = 0;
  let rot = 0, rotVel = 0, hat = 0, hatVel = 0, sqx = 0, sqVel = 0;
  let energy = 0, progress = 0, shownProgress = 0, milestone = 0;
  let dragging = false, grab = { x: 0, y: 0 }, pointerId = null;
  let last = { x: 0, y: 0, t: 0 }, dirX = 0, swing = 0, lastBell = 0, kbDir = 1;
  // Hur lång skakväg (px) som behövs. Tummen gör kortare rörelser än musen.
  const SHAKE_PATH = TOUCH ? 2000 : 4200;
  const MIN_SPEED = TOUCH ? 110 : 220; // långsam dragning räknas inte som skak

  const limits = () => ({ x: Math.min(innerWidth * .34, 210), up: Math.min(innerHeight * .25, 180), down: 28 });
  // Mjuk gräns: ju längre ut man drar, desto mer gummiband-motstånd
  const soft = (v, max) => max * Math.tanh(v / max);

  // iOS: hindra att sidan studsar/scrollar eller zoomar medan man skakar med tummen
  document.addEventListener('touchmove', e => { if (dragging) e.preventDefault(); }, { passive: false });
  tomte.addEventListener('touchstart', e => { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
  tomte.addEventListener('contextmenu', e => e.preventDefault());

  tomte.addEventListener('pointerdown', e => {
    if (dragging) return;
    e.preventDefault();
    unlockAudio();
    dragging = true; pointerId = e.pointerId;
    if (surp < .3) gasp();
    try { tomte.setPointerCapture(e.pointerId); } catch (err) {}
    tomte.classList.add('grabbing');
    document.body.classList.add('shaking');
    grab.x = e.clientX - target.x; grab.y = e.clientY - target.y;
    const L = limits();
    target.x = soft(e.clientX - grab.x, L.x); target.y = soft(e.clientY - grab.y, L.up);
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (active && bubble.textContent.indexOf('kaka') > -1) bubble.classList.add('hide');
  });

  function onMove(x, y, t) {
    const L = limits();
    const tx = x - grab.x, ty = y - grab.y;
    target.x = soft(tx, L.x);
    target.y = ty < 0 ? -soft(-ty, L.up) : soft(ty, L.down);
    const dx = x - last.x, dy = y - last.y, dt = Math.max(1, t - last.t) / 1000;
    const d = Math.hypot(dx, dy);
    last = { x, y, t };
    if (!active || d === 0) return;
    if (d / dt > MIN_SPEED) addShake(Math.min(d, 120));
    // vändningar i sidled = ett "skak": bjällra + snö + ibland ett paket
    if (Math.abs(dx) > 1.5) {
      const nd = Math.sign(dx);
      swing += Math.abs(dx);
      if (dirX && nd !== dirX && swing > 18) onShakeBeat(swing);
      if (nd !== dirX) swing = 0;
      dirX = nd;
    }
  }
  tomte.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== pointerId) return;
    // Använd alla mellanliggande punkter (jämnare på iPhone)
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (list && list.length) list.forEach(c => onMove(c.clientX, c.clientY, c.timeStamp || e.timeStamp));
    else onMove(e.clientX, e.clientY, e.timeStamp);
  });
  const release = () => {
    if (dragging) surpriseUntil = performance.now() + 700;
    if (dragging) unlockAudio();
    dragging = false; pointerId = null; dirX = 0; swing = 0;
    target.x = 0; target.y = 0;
    tomte.classList.remove('grabbing');
    document.body.classList.remove('shaking');
  };
  tomte.addEventListener('pointerup', release);
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  document.addEventListener('touchend', e => { if (!e.touches || !e.touches.length) release(); });
  document.addEventListener('touchcancel', release);
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  tomte.addEventListener('pointercancel', release);
  tomte.addEventListener('lostpointercapture', release);

  // Tangentbord: mellanslag/enter ger tomten en knuff åt varannat håll
  tomte.addEventListener('keydown', e => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    unlockAudio();
    kbDir *= -1;
    vel.x += kbDir * 900; vel.y -= 200;
    if (active) { bubble.classList.add('hide'); addShake(150); onShakeBeat(60); }
  });

  function addShake(d) {
    progress = Math.min(1, progress + d / SHAKE_PATH);
  }

  const LINES = [[.3, 'Hihi, det kittlas!'], [.55, 'Oj oj, jag blir yr!'], [.8, 'Snart… snart!']];
  function onShakeBeat(amp) {
    const now = performance.now();
    energy = Math.min(1.4, energy + Math.min(amp, 120) / 260);
    if (now - lastBell > 90) {
      lastBell = now;
      const i = Math.min(SCALE.length - 1, Math.floor(progress * (SCALE.length - 3)) + ((Math.random() * 3) | 0));
      bell(SCALE[i], 0, .07);
    }
    burst(2 + ((Math.random() * 3) | 0), Math.random() < .22 + progress * .25);
    while (milestone < LINES.length && progress >= LINES[milestone][0]) {
      say(LINES[milestone][1], 1400);
      meter.classList.remove('pulse'); void meter.offsetWidth; meter.classList.add('pulse');
      milestone++;
    }
    if (progress > .8) meter.classList.add('hot');
  }

  const STEP = 1 / 240;
  let acc = 0, prevT = performance.now(), dizzyOn = false, idleOn = false;
  function physics(h) {
    // position: fjäder mot fingret (stark) eller hem (mjuk och gungig)
    const K = dragging ? 520 : 190, C = dragging ? 26 : 9;
    const ax = K * (target.x - pos.x) - C * vel.x;
    const ay = K * (target.y - pos.y) - C * vel.y;
    vel.x += ax * h; vel.y += ay * h;
    pos.x += vel.x * h; pos.y += vel.y * h;
    // förvåning: poppar fram snabbt (med lite överslag) och lägger sig långsamt
    const sT = dragging || performance.now() < surpriseUntil ? 1 : 0;
    surpVel += ((sT ? 520 : 90) * (sT - surp) - (sT ? 18 : 16) * surpVel) * h;
    surp += surpVel * h;
    // lutning: tomten lutar efter rörelsen och svänger som en pendel
    const rTarget = Math.max(-32, Math.min(32, vel.x * .028 - ax * .0011));
    rotVel += (260 * (rTarget - rot) - 14 * rotVel) * h;
    rot += rotVel * h;
    // luvan släpar efter ännu mer
    const hTarget = Math.max(-38, Math.min(38, -vel.x * .05));
    hatVel += (150 * (hTarget - hat) - 7 * hatVel) * h;
    hat += hatVel * h;
    // geléaktig squash & stretch
    const sTarget = Math.max(-.14, Math.min(.14, (Math.abs(vel.x) - Math.abs(vel.y)) * .00007));
    sqVel += (420 * (sTarget - sqx) - 16 * sqVel) * h;
    sqx += sqVel * h;
  }

  function frame(now) {
    try { tick(now); } catch (err) { if (window.console) console.error(err); }
    requestAnimationFrame(frame);
  }
  function tick(now) {
    const dt = Math.min(.05, (now - prevT) / 1000); prevT = now;
    acc += dt;
    while (acc >= STEP) { physics(STEP); acc -= STEP; }

    energy *= Math.pow(.35, dt);
    if (active && !dragging) progress = Math.max(0, progress - .05 * dt);

    const sx = 1 + sqx, sy = 1 - sqx * .8;
    tomte.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    // luvan lyfts när tomten blir förvånad så att de stora ögonen syns.
    // Allt anges i procent av tomtens egen storlek, så inget beror på mätningar.
    if (!isFinite(surp) || !isFinite(surpVel)) { surp = 0; surpVel = 0; }
    if (!dragging && performance.now() > surpriseUntil + 1500 && surp < .05) { surp = 0; surpVel = 0; } // vila helt
    const sv = Math.min(1.2, Math.max(0, surp));
    const lift = (-sv * 5).toFixed(2); // 15 av 300 ritenheter = 5 %
    hatTip.style.transform = `translate3d(0, ${lift}%, 0) rotate(${hat.toFixed(2)}deg)`;
    brim.style.transform = `translate3d(0, ${lift}%, 0)`;
    browsEl.style.transform = `translate3d(0, ${(-sv * 6.3).toFixed(2)}%, 0)`;
    const sc = (.55 + .45 * sv).toFixed(3), op = sv < .02 ? '0' : Math.min(1, sv * 1.4).toFixed(2);
    faceEl.style.transform = `scale(${sc})`;
    faceEl.style.opacity = op; browsEl.style.opacity = op; pupils.style.opacity = op;
    // pupillerna släpar efter rörelsen och skakar runt
    const px = Math.max(-2, Math.min(2, -vel.x * .003)), py = Math.max(-1.3, Math.min(1.3, -vel.y * .002));
    pupils.style.transform = `translate3d(${px.toFixed(2)}%, ${py.toFixed(2)}%, 0) scale(${sc})`;
    const dz = Math.min(1, Math.max(0, (energy - .25) * 2));
    dizzy.style.opacity = dz.toFixed(2);
    if ((dz > 0) !== dizzyOn) { dizzyOn = dz > 0; dizzy.classList.toggle('on', dizzyOn); }
    const idle = !dragging && Math.abs(vel.x) + Math.abs(vel.y) < 15;
    if (idle !== idleOn) { idleOn = idle; tomte.classList.toggle('idle', idle); }
    shadow.style.transform = `translate3d(${pos.x.toFixed(1)}px, 0, 0) scale(${(1 + pos.y / 400).toFixed(3)}, 1)`;

    if (active) {
      shownProgress += (progress - shownProgress) * (1 - Math.pow(.0005, dt)); // mjuk mätare
      meterFill.style.width = (Math.min(1, shownProgress) * 100).toFixed(1) + '%';
      if (progress >= 1) finishShake();
    }

    stepFx(dt, now);
  }

  function finishShake() {
    active = false;
    meterFill.style.width = '100%';
    release();
    say('HO HO HO!');
    vel.y -= 700; rotVel += 300;
    burst(30, true);
    bell(1568, 0, .1); bell(2093, .08, .1);
    setTimeout(() => {
      meter.hidden = true;
      bubble.classList.add('hide');
      showReveal(phases[phaseIdx]);
    }, 700);
  }

  /* ---------------- avslöjande ---------------- */
  const reveal = $('reveal');
  function btn(label, cls, fn) {
    const b = document.createElement('button');
    b.className = 'btn ' + (cls || '');
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }
  function showReveal(who, quiet) {
    const budget = data.b ? `<br><span class="secret">Budget: ${escapeHtml(data.b)}</span>` : '';
    // starta om animationerna
    const card = reveal.querySelector('.card');
    card.replaceWith(card.cloneNode(true));
    const c = reveal.querySelector('.card');
    const a = c.querySelector('#revealActions');
    a.innerHTML = '';
    if (who === '__ted__') {
      c.querySelector('#revealPre').textContent = 'Wow, du fick…';
      c.querySelector('#revealTitle').textContent = 'Ted 🐶';
      c.querySelector('#revealText').innerHTML = 'Ted är en hund och ska också få en julklapp – av dig! Men eftersom Ted är en hund får du <b>även en person</b> att köpa till.';
      a.appendChild(btn('Skaka fram nästa namn!', 'green', () => { reveal.hidden = true; phaseIdx++; startShaking(); }));
    } else {
      c.querySelector('#revealPre').textContent = 'Du ska köpa julklapp till';
      c.querySelector('#revealTitle').textContent = who;
      c.querySelector('#revealText').innerHTML =
        (data.t ? '…och till <b>Ted 🐶</b>!<br>' : '') +
        '<span class="secret">Psst! Håll det hemligt 🤫</span>' + budget;
      a.appendChild(btn('Läs reglerna', 'ghost', () => (rules.hidden = false)));
      a.appendChild(btn('Klart! 🎄', '', () => { reveal.hidden = true; $('againBtn').hidden = false; }));
      store.set(doneKey, '1');
    }
    reveal.hidden = false;
    if (!quiet) { fanfare(); confetti(); }
  }
  $('againBtn').addEventListener('click', () => { $('againBtn').hidden = true; showReveal(phases[phases.length - 1], true); });
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* ---------------- snö, gnistor, paket och konfetti ---------------- */
  const cv = $('fx'), ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  const flakes = [], parts = [];
  function resize() {
    DPR = Math.min(TOUCH ? 1.5 : 2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = reduced ? 25 : Math.min(140, Math.round(W * H / 7500));
    while (flakes.length < n) flakes.push(newFlake(true));
    flakes.length = n;
  }
  function newFlake(anywhere) {
    const z = Math.random();
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : -10, r: .8 + z * 2.4, vy: 18 + z * 50, ph: Math.random() * 6.28, big: z > .55 };
  }
  // Tomtens position räknas från hans viloläge + nuvarande förflyttning (ingen layout-läsning per skak)
  let home = { x: 0, y: 0, w: 0, h: 0 };
  function measureHome() {
    const t = tomte.style.transform; tomte.style.transform = 'none';
    const r = tomte.getBoundingClientRect();
    tomte.style.transform = t;
    home = { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  function burst(n, gift) {
    if (reduced) return;
    const hx = home.x + pos.x + home.w * .55, hy = home.y + pos.y + home.h * .2;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 240;
      parts.push({ x: hx, y: hy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 140, life: 1, kind: Math.random() < .35 ? 'spark' : 'snow', r: 1.5 + Math.random() * 2.5 });
    }
    if (gift) {
      // ett litet paket hoppar ur säcken
      const sx = home.x + pos.x + home.w * .8, sy = home.y + pos.y + home.h * .55;
      parts.push({ x: sx, y: sy, vx: (Math.random() - .3) * 260, vy: -380 - Math.random() * 260, life: 1.4, kind: 'gift', c: GIFTS[(Math.random() * GIFTS.length) | 0], rot: 0, vr: (Math.random() - .5) * 10, w: 12 + Math.random() * 8 });
    }
  }
  const GIFTS = [['#e0303f', '#ffcf3f'], ['#2f9e5b', '#ffffff'], ['#ffcf3f', '#e0303f'], ['#4a7fe0', '#ffffff']];
  const CONF = ['#e0303f', '#ffcf3f', '#2f9e5b', '#ffffff', '#4ad9ff'];
  function confetti() {
    if (reduced) return;
    for (let i = 0; i < 130; i++) {
      parts.push({ x: W / 2 + (Math.random() - .5) * 120, y: H * .45, vx: (Math.random() - .5) * 900, vy: -300 - Math.random() * 700, life: 1.6, kind: 'conf', c: CONF[i % CONF.length], rot: Math.random() * 6, vr: (Math.random() - .5) * 14, w: 6 + Math.random() * 6 });
    }
  }
  function stepFx(dt, now) {
    ctx.clearRect(0, 0, W, H);
    const wind = Math.sin(now / 4000) * 14;
    // all snö i två omgångar (stora/små) = bara två ritanrop
    for (const big of [false, true]) {
      ctx.globalAlpha = big ? .9 : .55;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      for (const fl of flakes) {
        if (fl.big !== big) continue;
        fl.y += fl.vy * dt; fl.x += (wind + Math.sin(now / 900 + fl.ph) * 10) * dt;
        if (fl.y > H + 5) Object.assign(fl, newFlake(false), { big });
        if (fl.x > W + 5) fl.x = -5; else if (fl.x < -5) fl.x = W + 5;
        ctx.moveTo(fl.x + fl.r, fl.y);
        ctx.arc(fl.x, fl.y, fl.r, 0, 6.283);
      }
      ctx.fill();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const heavy = p.kind === 'conf' ? 900 : p.kind === 'gift' ? 1100 : 500;
      p.vy += heavy * dt;
      if (p.kind === 'conf') { p.vx *= Math.pow(.2, dt); p.vy = Math.min(p.vy, 260); }
      if (p.vr) p.rot += p.vr * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= dt * (p.kind === 'conf' ? .45 : p.kind === 'gift' ? .7 : 1.1);
      if (p.life <= 0 || p.y > H + 30) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life);
      if (p.kind === 'conf' || p.kind === 'gift') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.kind === 'conf') { ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); }
        else {
          const w = p.w;
          ctx.fillStyle = p.c[0]; ctx.fillRect(-w / 2, -w / 2, w, w);
          ctx.fillStyle = p.c[1]; ctx.fillRect(-w / 10, -w / 2, w / 5, w); ctx.fillRect(-w / 2, -w / 10, w, w / 5);
          ctx.fillRect(-w / 4, -w / 2 - w / 6, w / 5, w / 6); ctx.fillRect(w / 20, -w / 2 - w / 6, w / 5, w / 6);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = p.kind === 'spark' ? '#ffe27a' : '#fff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  addEventListener('resize', () => { resize(); measureHome(); });
  resize();
  measureHome();
  if (document.fonts) document.fonts.ready.then(measureHome);
  requestAnimationFrame(frame);
})();
