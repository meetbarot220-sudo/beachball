/* Main Game Controller: 1P vs CPU, auto-start 3-2-1 countdown, fixed-dt loop, keyboard + multi-touch */
(function () {
  const WIN_SCORE = 5;
  const FIXED_DT = 1 / 120; // crisp deterministic physics step

  const canvas = document.getElementById('gameCanvas');
  const stage = document.getElementById('stage');
  const scoreP1El = document.getElementById('scoreP1');
  const scoreP2El = document.getElementById('scoreP2');
  const pillP1 = document.getElementById('scorePillP1');
  const pillP2 = document.getElementById('scorePillP2');
  const winOverlay = document.getElementById('winOverlay');
  const winTitle = document.getElementById('winTitle');
  const winBadge = document.getElementById('winBadge');
  const finalScore = document.getElementById('finalScore');
  const countdownOverlay = document.getElementById('countdownOverlay');
  const countdownText = document.getElementById('countdownText');
  const muteBtn = document.getElementById('muteBtn');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');

  const sound = new window.SoundEngine();
  const world = window.GamePhysics.createGameWorld(WIN_SCORE);
  const renderer = new window.GameRenderer(canvas, world.constants);

  let state = 'countdown'; // 'countdown' | 'playing' | 'scored' | 'gameover'
  let countdownTimer = 0;
  let lastCountdownLabel = '';
  let scoredTimer = 0;
  let nextServer = 1;

  // Input state (human Player 1 only; CPU controls Player 2)
  const keys = new Set();
  const jumpQueue = { 1: false };
  const hitQueue = { 1: false };

  // Multi-touch pointer tracking per button so simultaneous Left/Right + Jump + Hit work effortlessly
  const activePointers = {
    left: new Set(),
    right: new Set(),
    jump: new Set(),
    hit: new Set(),
  };

  function updateTouchVisibility() {
    const isCoarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const isNarrow = window.innerWidth <= 560 && window.innerHeight >= 600;
    const show = isCoarse || isNarrow || ('ontouchstart' in window && window.innerWidth <= 760);
    document.body.classList.toggle('show-touch', show);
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

  // ---------- Desktop Controls (A/Left, D/Right, Space=Jump, J=Hit) ----------
  const preventKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  window.addEventListener('keydown', (e) => {
    sound.unlock();
    if (preventKeys.has(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === 'Space') jumpQueue[1] = true;
      if (e.code === 'KeyJ') hitQueue[1] = true;
    }
    keys.add(e.code);
  }, { passive: false });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  function clearAllTouch() {
    Object.keys(activePointers).forEach((action) => {
      activePointers[action].clear();
    });
    document.querySelectorAll('.circle-btn').forEach((btn) => btn.classList.remove('pressed'));
  }

  window.addEventListener('blur', () => {
    keys.clear();
    clearAllTouch();
  });

  // ---------- Multi-Touch Circular Buttons (Left, Right, Jump, Hit) ----------
  function setupTouchControls() {
    document.querySelectorAll('.circle-btn').forEach((btn) => {
      const action = btn.dataset.action;

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        activePointers[action].add(e.pointerId);
        btn.classList.add('pressed');
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}

        if (action === 'jump') jumpQueue[1] = true;
        if (action === 'hit') hitQueue[1] = true;
      });

      const release = (e) => {
        activePointers[action].delete(e.pointerId);
        if (activePointers[action].size === 0) {
          btn.classList.remove('pressed');
        }
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });
  }

  function readInputP1() {
    let mx = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft') || activePointers.left.size > 0) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || activePointers.right.size > 0) mx += 1;

    const jumpPressed = jumpQueue[1];
    const hitPressed = hitQueue[1];
    jumpQueue[1] = false;
    hitQueue[1] = false;

    return { mx, my: 0, jumpPressed, hitPressed };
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
    jumpQueue[1] = false;
    hitQueue[1] = false;
    syncHud();
  }

  function finishMatch(winnerId) {
    state = 'gameover';
    countdownOverlay.classList.add('hidden');
    winTitle.textContent = winnerId === 1 ? 'YOU WIN!' : 'CPU WINS!';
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

  // ---------- Sound Toggle ----------
  muteBtn.addEventListener('click', () => {
    const muted = sound.toggleMute();
    soundOnIcon.style.display = muted ? 'none' : 'block';
    soundOffIcon.style.display = muted ? 'block' : 'none';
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
      if (state === 'countdown') {
        countdownTimer -= FIXED_DT;
        window.GamePhysics.updateVisualEffects(world, FIXED_DT);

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
          world.ball.vz = 120;
        }
      } else if (state === 'playing') {
        const inp1 = readInputP1();
        const inp2 = window.GamePhysics.updateAI(world, FIXED_DT);
        const scorer = window.GamePhysics.stepPlaying(world, inp1, inp2, FIXED_DT);
        if (scorer) {
          nextServer = scorer;
          syncHud(scorer);
          state = 'scored';
          scoredTimer = world.scores[scorer] >= world.winScore ? 1.1 : 1.15;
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

  // Auto-start immediately with 3-2-1 countdown (no main menu!)
  setupTouchControls();
  resizeLayout();
  beginCountdown(nextServer);
  requestAnimationFrame(frame);
})();
