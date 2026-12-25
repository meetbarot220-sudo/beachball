/* Main Game Controller: fixed-dt loop, simultaneous keyboard + multi-touch, UI state */
(function () {
  const WIN_SCORE = 5;
  const FIXED_DT = 1 / 120; // crisp deterministic physics step

  const canvas = document.getElementById('gameCanvas');
  const stage = document.getElementById('stage');
  const scoreP1El = document.getElementById('scoreP1');
  const scoreP2El = document.getElementById('scoreP2');
  const pillP1 = document.getElementById('scorePillP1');
  const pillP2 = document.getElementById('scorePillP2');
  const startOverlay = document.getElementById('startOverlay');
  const winOverlay = document.getElementById('winOverlay');
  const winTitle = document.getElementById('winTitle');
  const winBadge = document.getElementById('winBadge');
  const finalScore = document.getElementById('finalScore');
  const countdownOverlay = document.getElementById('countdownOverlay');
  const countdownText = document.getElementById('countdownText');
  const playBtn = document.getElementById('playBtn');
  const rematchBtn = document.getElementById('rematchBtn');
  const restartHudBtn = document.getElementById('restartHudBtn');
  const muteBtn = document.getElementById('muteBtn');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');
  const mode2pBtn = document.getElementById('mode2pBtn');
  const modeCpuBtn = document.getElementById('modeCpuBtn');
  const touchTop = document.getElementById('touchTop');

  const sound = new window.SoundEngine();
  const world = window.GamePhysics.createGameWorld(WIN_SCORE);
  const renderer = new window.GameRenderer(canvas, world.constants);

  let mode = '2p'; // '2p' | 'cpu'
  let state = 'menu'; // 'menu' | 'countdown' | 'playing' | 'scored' | 'gameover'
  let countdownTimer = 0;
  let lastCountdownLabel = '';
  let scoredTimer = 0;
  let nextServer = 1;

  // Input state
  const keys = new Set();
  const actionPressedQueue = { 1: false, 2: false };

  const touchState = {
    1: { mx: 0, my: 0, padId: null, padOriginX: 0, padOriginY: 0, btnId: null },
    2: { mx: 0, my: 0, padId: null, padOriginX: 0, padOriginY: 0, btnId: null },
  };

  // Detect touch device or narrow portrait phone layout
  function updateTouchVisibility() {
    const isCoarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const isNarrow = window.innerWidth <= 560 && window.innerHeight >= 600;
    const show = isCoarse || isNarrow || 'ontouchstart' in window && window.innerWidth <= 760;
    document.body.classList.toggle('show-touch', show);
    document.body.classList.toggle('mode-cpu', mode === 'cpu');
    touchTop.classList.toggle('hidden-for-cpu', mode === 'cpu');
  }

  function resizeLayout() {
    updateTouchVisibility();
    const rect = stage.getBoundingClientRect();
    const padX = 8;
    const padY = 6;
    renderer.resize(Math.max(200, rect.width - padX), Math.max(280, rect.height - padY));
  }

  window.addEventListener('resize', resizeLayout);
  window.addEventListener('orientationchange', () => setTimeout(resizeLayout, 120));

  // ---------- Keyboard Controls ----------
  const preventKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  window.addEventListener('keydown', (e) => {
    sound.unlock();
    if (preventKeys.has(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === 'Space') actionPressedQueue[1] = true;
      if (e.code === 'Enter') {
        if (state === 'menu') {
          startMatch();
          return;
        }
        if (state === 'gameover') {
          startMatch();
          return;
        }
        if (mode === '2p') actionPressedQueue[2] = true;
      }
      if (e.code === 'KeyR' && (state === 'gameover' || state === 'playing' || state === 'scored')) {
        startMatch();
      }
    }
    keys.add(e.code);
  }, { passive: false });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    resetTouchPlayer(1);
    resetTouchPlayer(2);
  });

  // ---------- Multi-Touch Virtual Pads & Buttons ----------
  function resetTouchPlayer(pid) {
    const t = touchState[pid];
    t.mx = 0;
    t.my = 0;
    t.padId = null;
    t.btnId = null;
    const knob = document.getElementById(pid === 1 ? 'knobP1' : 'knobP2');
    if (knob) knob.style.transform = 'translate(0px, 0px)';
    const btn = document.querySelector(`.action-btn[data-player="${pid}"]`);
    if (btn) btn.classList.remove('pressed');
  }

  function setupTouchControls() {
    document.querySelectorAll('.touch-pad').forEach((pad) => {
      const pid = Number(pad.dataset.player);
      const knob = document.getElementById(pid === 1 ? 'knobP1' : 'knobP2');
      const maxDist = 28;

      const updateKnob = (clientX, clientY) => {
        const t = touchState[pid];
        let dx = clientX - t.padOriginX;
        let dy = clientY - t.padOriginY;
        const dist = Math.hypot(dx, dy);
        if (dist > maxDist) {
          dx = (dx / dist) * maxDist;
          dy = (dy / dist) * maxDist;
        }
        t.mx = dx / maxDist;
        t.my = dy / maxDist;
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
      };

      pad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        if (mode === 'cpu' && pid === 2) return;
        const t = touchState[pid];
        if (t.padId !== null) return;
        t.padId = e.pointerId;
        const rect = pad.getBoundingClientRect();
        t.padOriginX = rect.left + rect.width / 2;
        t.padOriginY = rect.top + rect.height / 2;
        pad.setPointerCapture(e.pointerId);
        updateKnob(e.clientX, e.clientY);
      });

      pad.addEventListener('pointermove', (e) => {
        const t = touchState[pid];
        if (t.padId !== e.pointerId) return;
        e.preventDefault();
        updateKnob(e.clientX, e.clientY);
      });

      const release = (e) => {
        const t = touchState[pid];
        if (t.padId !== e.pointerId) return;
        t.padId = null;
        t.mx = 0;
        t.my = 0;
        knob.style.transform = 'translate(0px, 0px)';
      };

      pad.addEventListener('pointerup', release);
      pad.addEventListener('pointercancel', release);
    });

    document.querySelectorAll('.action-btn').forEach((btn) => {
      const pid = Number(btn.dataset.player);

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        if (mode === 'cpu' && pid === 2) return;
        const t = touchState[pid];
        t.btnId = e.pointerId;
        btn.classList.add('pressed');
        btn.setPointerCapture(e.pointerId);
        actionPressedQueue[pid] = true;
      });

      const release = (e) => {
        const t = touchState[pid];
        if (t.btnId !== e.pointerId) return;
        t.btnId = null;
        btn.classList.remove('pressed');
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    });
  }

  function readInputP1() {
    let mx = touchState[1].mx;
    let my = touchState[1].my;
    if (keys.has('KeyA')) mx -= 1;
    if (keys.has('KeyD')) mx += 1;
    if (keys.has('KeyW')) my -= 1;
    if (keys.has('KeyS')) my += 1;
    const actionPressed = actionPressedQueue[1];
    actionPressedQueue[1] = false;
    return { mx, my, actionPressed };
  }

  function readInputP2() {
    if (mode === 'cpu') {
      actionPressedQueue[2] = false;
      return window.GamePhysics.updateAI(world, FIXED_DT);
    }
    let mx = touchState[2].mx;
    let my = touchState[2].my;
    if (keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('ArrowRight')) mx += 1;
    if (keys.has('ArrowUp')) my -= 1;
    if (keys.has('ArrowDown')) my += 1;
    const actionPressed = actionPressedQueue[2];
    actionPressedQueue[2] = false;
    return { mx, my, actionPressed };
  }

  // ---------- UI Helpers ----------
  function syncHud(bumpedPlayer = 0) {
    scoreP1El.textContent = world.scores[1];
    scoreP2El.textContent = world.scores[2];
    pillP1.classList.toggle('serving', world.serving === 1 && state !== 'gameover');
    pillP2.classList.toggle('serving', world.serving === 2 && state !== 'gameover');

    if (bumpedPlayer === 1) {
      pillP1.classList.remove('bump');
      void pillP1.offsetWidth;
      pillP1.classList.add('bump');
    } else if (bumpedPlayer === 2) {
      pillP2.classList.remove('bump');
      void pillP2.offsetWidth;
      pillP2.classList.add('bump');
    }
  }

  function showCountdownStep(label, isGo = false) {
    if (label === lastCountdownLabel) return;
    lastCountdownLabel = label;
    countdownOverlay.classList.remove('hidden');
    countdownText.textContent = label;
    countdownText.classList.remove('pop', 'go');
    if (isGo) countdownText.classList.add('go');
    void countdownText.offsetWidth;
    countdownText.classList.add('pop');
    sound.playCountdown(isGo);
  }

  function beginCountdown(serverId) {
    state = 'countdown';
    window.GamePhysics.resetPositionsForRound(world, serverId);
    countdownTimer = 2.6; // 3 -> 2 -> 1 -> GO!
    lastCountdownLabel = '';
    actionPressedQueue[1] = false;
    actionPressedQueue[2] = false;
    syncHud();
  }

  function startMatch() {
    sound.unlock();
    world.scores[1] = 0;
    world.scores[2] = 0;
    world.ripples = [];
    world.particles = [];
    world.stars = [];
    world.popups = [];
    nextServer = 1;
    startOverlay.classList.add('hidden');
    winOverlay.classList.add('hidden');
    updateTouchVisibility();
    resizeLayout();
    beginCountdown(nextServer);
  }

  function finishMatch(winnerId) {
    state = 'gameover';
    countdownOverlay.classList.add('hidden');
    winTitle.textContent = winnerId === 1
      ? 'PLAYER 1 WINS!'
      : (mode === 'cpu' ? 'CPU WINS!' : 'PLAYER 2 WINS!');
    winBadge.className = `trophy-icon ${winnerId === 1 ? 'p1' : 'p2'}`;
    finalScore.textContent = `${world.scores[1]} – ${world.scores[2]}`;
    winOverlay.classList.remove('hidden');
    sound.playWin();
  }

  function drainAudioEvents() {
    while (world.events.length > 0) {
      const ev = world.events.shift();
      if (ev.type === 'bounce') sound.playBounce(ev.intensity);
      else if (ev.type === 'wall') sound.playWall(ev.intensity);
      else if (ev.type === 'hit') sound.playHit(ev.spike);
      else if (ev.type === 'jump') sound.playJump();
      else if (ev.type === 'orb') sound.playOrb();
      else if (ev.type === 'orbHit') sound.playOrbHit();
      else if (ev.type === 'score') sound.playScore();
    }
  }

  // ---------- Buttons ----------
  playBtn.addEventListener('click', startMatch);
  rematchBtn.addEventListener('click', startMatch);
  restartHudBtn.addEventListener('click', () => {
    sound.unlock();
    startMatch();
  });

  muteBtn.addEventListener('click', () => {
    const muted = sound.toggleMute();
    soundOnIcon.style.display = muted ? 'none' : 'block';
    soundOffIcon.style.display = muted ? 'block' : 'none';
  });

  mode2pBtn.addEventListener('click', () => {
    mode = '2p';
    mode2pBtn.classList.add('active');
    modeCpuBtn.classList.remove('active');
    updateTouchVisibility();
    resizeLayout();
  });

  modeCpuBtn.addEventListener('click', () => {
    mode = 'cpu';
    modeCpuBtn.classList.add('active');
    mode2pBtn.classList.remove('active');
    updateTouchVisibility();
    resizeLayout();
  });

  // ---------- Fixed-Timestep Game Loop ----------
  let lastTs = performance.now();
  let accumulator = 0;

  function frame(ts) {
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const frameDt = Math.min(rawDt, 0.05); // clamp huge tab-switch gaps
    accumulator += frameDt;

    while (accumulator >= FIXED_DT) {
      if (state === 'menu') {
        window.GamePhysics.stepIdleDemo(world, FIXED_DT);
      } else if (state === 'countdown') {
        countdownTimer -= FIXED_DT;
        window.GamePhysics.updateVisualEffects(world, FIXED_DT);

        // Allow light pre-round floating ball drop feeling
        world.ball.angle += FIXED_DT * 1.2;

        if (countdownTimer > 1.95) {
          showCountdownStep('3', false);
        } else if (countdownTimer > 1.3) {
          showCountdownStep('2', false);
        } else if (countdownTimer > 0.65) {
          showCountdownStep('1', false);
        } else if (countdownTimer > 0) {
          showCountdownStep('GO!', true);
        } else {
          countdownOverlay.classList.add('hidden');
          state = 'playing';
          // Small gentle drop pop on GO!
          world.ball.vz = 120;
        }
      } else if (state === 'playing') {
        const inp1 = readInputP1();
        const inp2 = readInputP2();
        const scorer = window.GamePhysics.stepPlaying(world, inp1, inp2, FIXED_DT);
        if (scorer) {
          nextServer = scorer;
          syncHud(scorer);
          if (world.scores[scorer] >= world.winScore) {
            state = 'scored';
            scoredTimer = 1.1;
          } else {
            state = 'scored';
            scoredTimer = 1.15;
          }
        }
      } else if (state === 'scored') {
        scoredTimer -= FIXED_DT;
        window.GamePhysics.stepScoredAnimation(world, FIXED_DT);
        if (scoredTimer <= 0) {
          if (world.scores[1] >= world.winScore) {
            finishMatch(1);
          } else if (world.scores[2] >= world.winScore) {
            finishMatch(2);
          } else {
            beginCountdown(nextServer);
          }
        }
      } else if (state === 'gameover') {
        window.GamePhysics.updateVisualEffects(world, FIXED_DT);
      }

      drainAudioEvents();
      accumulator -= FIXED_DT;
    }

    renderer.render(world);
    requestAnimationFrame(frame);
  }

  // Init
  setupTouchControls();
  syncHud();
  resizeLayout();
  requestAnimationFrame(frame);
})();
