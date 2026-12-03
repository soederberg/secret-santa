/* Spellogik: inloggning, skaka tomten, avslöjande, snö och ljud. */
(function () {
  const $ = id => document.getElementById(id);
  const tomte = $('tomte'), hatTip = $('hatTip'), dizzy = $('dizzy'), bubble = $('bubble');
  const meter = $('meter'), meterFill = $('meterFill');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  /* ---------------- data från länken ---------------- */
  const tok = location.hash.replace(/^#/, '');
  const data = tok ? SS.decode(tok) : null;
  const doneKey = data ? 'ss-done-' + data.id + '-' + data.g : '';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  let phases = [];      // vad som ska avslöjas, i ordning
  let phaseIdx = 0;
  let active = false;   // räknas skakningen?
  let finished = false;

  if (!data) {
    $('nolink').hidden = false;
  } else {
    phases = data.t ? ['__ted__', data.r] : [data.r];
    $('login').hidden = false;
    setTimeout(() => $('nameInput').focus({ preventScroll: true }), 300);
  }

  $('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('nameInput').value;
    if (SS.norm(v) !== SS.norm(data.g)) {
      $('loginErr').textContent = 'Hmm, den här länken verkar tillhöra någon annan. Kolla att du öppnat din egen länk!';
      $('nameInput').select();
      return;
    }
    $('login').hidden = true;
    unlockAudio();
    if (store.get(doneKey)) {
      finished = true;
      phaseIdx = phases.length - 1;
      showReveal(phases[phaseIdx], true);
    } else {
      startShaking();
    }
  });

  function startShaking() {
    active = true;
    progress = 0;
    meter.hidden = false;
    bubble.classList.remove('hide');
    bubble.textContent = phaseIdx === 0 ? (TOUCH ? 'Håll tummen på mig & skaka!' : 'Ta tag i mig & skaka!') : 'Skaka igen!';
  }

  /* ---------------- regler-modal ---------------- */
  const rules = $('rules');
  document.querySelectorAll('[data-open-rules]').forEach(b => b.addEventListener('click', () => (rules.hidden = false)));
  $('rulesBtn').addEventListener('click', () => (rules.hidden = false));
  rules.addEventListener('click', e => { if (e.target === rules || e.target.closest('[data-close]')) rules.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') rules.hidden = true; });

  /* ---------------- ljud ---------------- */
  let ac = null, soundOn = store.get('ss-sound') !== 'off';
  const soundBtn = $('soundBtn');
  const syncSoundBtn = () => soundBtn.classList.toggle('off', !soundOn);
  syncSoundBtn();
  soundBtn.addEventListener('click', () => { soundOn = !soundOn; store.set('ss-sound', soundOn ? 'on' : 'off'); syncSoundBtn(); if (soundOn) { unlockAudio(); bell(1046, 0, .12); } });
  function unlockAudio() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        // iOS: spela en tyst buffert i samma tryck för att låsa upp ljudet
        const src = ac.createBufferSource();
        src.buffer = ac.createBuffer(1, 1, 22050);
        src.connect(ac.destination); src.start(0);
      }
      if (ac.state !== 'running') ac.resume();
    } catch (e) { ac = null; }
  }
  function bell(freq, delay = 0, vol = .1) {
    if (!soundOn || !ac) return;
    const t = ac.currentTime + delay;
    [1, 2.76, 5.4].forEach((m, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol / (i + 1), t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + 1.1 / (i + 1));
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + 1.2);
    });
  }
  const SCALE = [784, 880, 988, 1175, 1319, 1568];
  function fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => bell(f, i * .11 + (i > 3 ? .1 : 0), .13));
  }

  /* ---------------- fysik för tomten ---------------- */
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  let prevVel = { x: 0, y: 0 };
  let rot = 0, hat = 0, hatVel = 0, energy = 0, progress = 0;
  let dragging = false, grab = { x: 0, y: 0 }, lastPtr = null, kbUntil = 0, lastBell = 0, kbDir = 1;
  // ungefär 3–4 sekunders rejält skakande. Tummen gör kortare rörelser än musen,
  // så på pekskärm räcker det med lite mindre.
  const SHAKE_TOTAL = TOUCH ? 45000 : 95000;

  const limits = () => ({ x: Math.min(innerWidth * .32, 200), up: Math.min(innerHeight * .25, 180), down: 24 });

  // iOS: hindra att sidan studsar/scrollar eller zoomar medan man skakar med tummen
  document.addEventListener('touchmove', e => { if (dragging) e.preventDefault(); }, { passive: false });
  tomte.addEventListener('touchstart', e => { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
  tomte.addEventListener('contextmenu', e => e.preventDefault());

  tomte.addEventListener('pointerdown', e => {
    e.preventDefault();
    unlockAudio();
    dragging = true;
    tomte.setPointerCapture(e.pointerId);
    tomte.classList.add('grabbing');
    grab.x = e.clientX - pos.x; grab.y = e.clientY - pos.y;
    target.x = pos.x; target.y = pos.y;
    if (active) bubble.classList.add('hide');
  });
  tomte.addEventListener('pointermove', e => {
    if (!dragging) return;
    const L = limits();
    target.x = Math.max(-L.x, Math.min(L.x, e.clientX - grab.x));
    target.y = Math.max(-L.up, Math.min(L.down, e.clientY - grab.y));
  });
  const release = () => { if (dragging) unlockAudio(); dragging = false; tomte.classList.remove('grabbing'); };
  tomte.addEventListener('pointerup', release);
  tomte.addEventListener('pointercancel', release);
  tomte.addEventListener('lostpointercapture', release);

  // Tangentbord: mellanslag/enter ger tomten en knuff åt varannat håll
  tomte.addEventListener('keydown', e => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    unlockAudio();
    kbDir *= -1;
    vel.x += kbDir * 1400; vel.y -= 300;
    kbUntil = performance.now() + 350;
    if (active) bubble.classList.add('hide');
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(48, now - last) / 1000; last = now;
    const f = dt * 60; // 1 vid 60 fps

    if (dragging) {
      const k = 1 - Math.pow(1 - .55, f);
      const nx = pos.x + (target.x - pos.x) * k;
      const ny = pos.y + (target.y - pos.y) * k;
      vel.x = (nx - pos.x) / dt; vel.y = (ny - pos.y) / dt;
      pos.x = nx; pos.y = ny;
    } else {
      // dämpad fjäder tillbaka till ursprungsläget
      const K = 160, C = 9;
      vel.x += (-K * pos.x - C * vel.x) * dt;
      vel.y += (-K * pos.y - C * vel.y) * dt;
      pos.x += vel.x * dt; pos.y += vel.y * dt;
    }

    const dvx = vel.x - prevVel.x, dvy = vel.y - prevVel.y;
    const dv = Math.min(3500, Math.hypot(dvx, dvy * .8));
    prevVel = { x: vel.x, y: vel.y };

    const counting = active && (dragging || now < kbUntil);
    if (counting) {
      progress += dv / SHAKE_TOTAL;
      if (dv > 900 && now - lastBell > 130) {
        lastBell = now;
        bell(SCALE[(Math.random() * SCALE.length) | 0], 0, .06);
        burst(3);
      }
    } else if (active) {
      progress = Math.max(0, progress - .12 * dt);
    }
    energy = energy * Math.pow(.95, f) + Math.min(dv, 2500) / 2500 * (1 - Math.pow(.95, f));

    // rotation + luvans svängning
    const rotTarget = Math.max(-35, Math.min(35, vel.x * .03));
    rot += (rotTarget - rot) * (1 - Math.pow(.8, f));
    hatVel += ((-vel.x * .045 - hat) * 120 - hatVel * 8) * dt;
    hat += hatVel * dt;
    hat = Math.max(-50, Math.min(50, hat));

    const sq = 1 + Math.max(-.08, Math.min(.08, -vel.y * .00006));
    tomte.style.transform = `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${(2 - sq).toFixed(3)}, ${sq.toFixed(3)})`;
    hatTip.style.transform = `rotate(${hat.toFixed(2)}deg)`;
    dizzy.setAttribute('opacity', Math.min(1, Math.max(0, (energy - .12) * 3)).toFixed(2));
    tomte.classList.toggle('idle', !dragging && Math.abs(vel.x) + Math.abs(vel.y) < 20);
    const shadow = $('tshadow');
    shadow.style.transform = `translateX(${pos.x.toFixed(1)}px) scale(${(1 + pos.y / 400).toFixed(3)})`;

    if (active) {
      meterFill.style.width = Math.min(100, progress * 100).toFixed(1) + '%';
      if (progress >= 1) {
        active = false;
        release();
        meter.hidden = true;
        bubble.textContent = 'Ho ho ho!';
        bubble.classList.remove('hide');
        vel.y -= 900;
        burst(40);
        setTimeout(() => { bubble.classList.add('hide'); showReveal(phases[phaseIdx]); }, 650);
      }
    }

    stepFx(dt, now);
    requestAnimationFrame(frame);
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
    c.querySelector('#revealActions').innerHTML = '';
    if (who === '__ted__') {
      c.querySelector('#revealPre').textContent = 'Wow, du fick…';
      c.querySelector('#revealTitle').textContent = 'Ted 🐶';
      c.querySelector('#revealText').innerHTML = 'Ted är en hund och ska också få en julklapp – av dig! Men eftersom Ted är en hund får du <b>även en person</b> att köpa till.';
      c.querySelector('#revealActions').appendChild(btn('Skaka fram nästa namn!', 'green', () => { reveal.hidden = true; phaseIdx++; startShaking(); }));
    } else {
      c.querySelector('#revealPre').textContent = 'Du ska köpa julklapp till';
      c.querySelector('#revealTitle').textContent = who;
      c.querySelector('#revealText').innerHTML =
        (data.t ? '…och till <b>Ted 🐶</b>!<br>' : '') +
        '<span class="secret">Psst! Håll det hemligt 🤫</span>' + budget;
      const a = c.querySelector('#revealActions');
      a.appendChild(btn('Läs reglerna', 'ghost', () => (rules.hidden = false)));
      a.appendChild(btn('Klart! 🎄', '', () => { reveal.hidden = true; $('againBtn').hidden = false; }));
      store.set(doneKey, '1');
      finished = true;
    }
    reveal.hidden = false;
    if (!quiet) { fanfare(); confetti(); }
  }
  $('againBtn').addEventListener('click', () => { $('againBtn').hidden = true; showReveal(phases[phases.length - 1], true); });
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* ---------------- snö, gnistor och konfetti ---------------- */
  const cv = $('fx'), ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  const flakes = [], parts = [];
  function resize() {
    DPR = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = reduced ? 30 : Math.round(W * H / 7000);
    while (flakes.length < n) flakes.push(newFlake(true));
    flakes.length = n;
  }
  function newFlake(anywhere) {
    const z = Math.random();
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : -10, r: .8 + z * 2.6, vy: 18 + z * 50, ph: Math.random() * 6.28, a: .4 + z * .6 };
  }
  function hatPoint() {
    const r = tomte.getBoundingClientRect();
    return { x: r.left + r.width * .55, y: r.top + r.height * .25 };
  }
  function burst(n) {
    if (reduced) return;
    const p = hatPoint();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 260;
      parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 1, kind: Math.random() < .3 ? 'spark' : 'snow', r: 1.5 + Math.random() * 2.5 });
    }
  }
  const CONF = ['#e0303f', '#ffcf3f', '#2f9e5b', '#ffffff', '#4ad9ff'];
  function confetti() {
    if (reduced) return;
    for (let i = 0; i < 160; i++) {
      parts.push({ x: W / 2 + (Math.random() - .5) * 120, y: H * .45, vx: (Math.random() - .5) * 900, vy: -300 - Math.random() * 700, life: 1.6, kind: 'conf', c: CONF[i % CONF.length], rot: Math.random() * 6, vr: (Math.random() - .5) * 14, w: 6 + Math.random() * 6 });
    }
  }
  function stepFx(dt, now) {
    ctx.clearRect(0, 0, W, H);
    const wind = Math.sin(now / 4000) * 14;
    ctx.fillStyle = '#fff';
    for (const fl of flakes) {
      fl.y += fl.vy * dt; fl.x += (wind + Math.sin(now / 900 + fl.ph) * 10) * dt;
      if (fl.y > H + 5) Object.assign(fl, newFlake(false));
      if (fl.x > W + 5) fl.x = -5; else if (fl.x < -5) fl.x = W + 5;
      ctx.globalAlpha = fl.a;
      ctx.beginPath(); ctx.arc(fl.x, fl.y, fl.r, 0, 6.283); ctx.fill();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += (p.kind === 'conf' ? 900 : 500) * dt;
      if (p.kind === 'conf') { p.vx *= Math.pow(.2, dt); p.vy = Math.min(p.vy, 260); p.rot += p.vr * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= dt * (p.kind === 'conf' ? .45 : 1.1);
      if (p.life <= 0 || p.y > H + 20) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life);
      if (p.kind === 'conf') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2);
        ctx.restore();
      } else {
        ctx.fillStyle = p.kind === 'spark' ? '#ffe27a' : '#fff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
