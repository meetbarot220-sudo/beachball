/* Deterministic 2.5D Volleyball Physics Engine (top-down x/y + height z) */
(function () {
  const WORLD_W = 460;
  const WORLD_H = 720;

  const COURT_W = 316;
  const COURT_H = 516;
  const COURT_L = (WORLD_W - COURT_W) / 2; // 72
  const COURT_R = COURT_L + COURT_W;       // 388
  const COURT_T = 102;
  const COURT_B = COURT_T + COURT_H;       // 618
  const MID_Y = (COURT_T + COURT_B) / 2;   // 360
  const BAND_H = 26;
  const RAIL_W = 12;

  const PLAYER_R = 28;
  const BALL_R = 26;
  const ORB_R = 9.5;

  const GRAVITY = 700;
  const PLAYER_GRAVITY = 1080;
  const PLAYER_JUMP_VZ = 390;
  const PLAYER_MAX_SPEED = 315;
  const CPU_MAX_SPEED = 268; // balanced, slightly slower than player so CPU is beatable
  const PLAYER_ACCEL = 2500;
  const PLAYER_DECEL = 2100;

  const BALL_BOUNCE = 0.78;
  const WALL_BOUNCE = 0.90;
  const MAX_BALL_SPEED = 640;
  const ORB_SPEED = 450;
  const ORB_COOLDOWN = 0.65;
  const MAX_BOUNCES_BEFORE_POINT = 3;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  function createPlayer(id) {
    const isP1 = id === 1;
    const minY = isP1 ? MID_Y + PLAYER_R + 6 : COURT_T + PLAYER_R + 2;
    const maxY = isP1 ? COURT_B - PLAYER_R - 2 : MID_Y - PLAYER_R - 6;
    const startY = isP1 ? COURT_B - 66 : COURT_T + 66;
    return {
      id,
      x: WORLD_W / 2,
      y: startY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      minX: COURT_L + PLAYER_R + 2,
      maxX: COURT_R - PLAYER_R - 2,
      minY,
      maxY,
      facing: isP1 ? -Math.PI / 2 : Math.PI / 2,
      squashX: 1,
      squashY: 1,
      hitCooldown: 0,
      orbCooldown: 0,
      swingTimer: 0,
      swingQueued: 0,
      walkPhase: 0,
      chargeFlash: 0,
    };
  }

  function createBall() {
    return {
      x: WORLD_W / 2,
      y: MID_Y,
      z: 48,
      vx: 0,
      vy: 0,
      vz: 0,
      r: BALL_R,
      angle: 0,
      spin: 0.4,
      rollX: 0,
      rollY: 0,
      scale: 1,
      alpha: 1,
      lastHitter: 0,
      rallyActive: false,
      bounceHalf: 0,    // 1 = bottom half, 2 = top half
      bounceCount: 0,
      trail: [],
      idleTime: 0,
    };
  }

  function createGameWorld(winScore = 5) {
    return {
      constants: {
        WORLD_W, WORLD_H, COURT_L, COURT_R, COURT_T, COURT_B,
        COURT_W, COURT_H, MID_Y, BAND_H, RAIL_W, PLAYER_R, BALL_R, ORB_R,
        MAX_BOUNCES_BEFORE_POINT,
      },
      winScore,
      scores: { 1: 0, 2: 0 },
      serving: 1,
      players: {
        1: createPlayer(1),
        2: createPlayer(2),
      },
      ball: createBall(),
      orbs: [],
      ripples: [],
      particles: [],
      stars: [],
      popups: [],
      flashBand: { side: 0, timer: 0 }, // 1 = bottom band flashed (P2 scored), 2 = top band flashed (P1 scored)
      shakeTimer: 0,
      shakeMag: 0,
      hitstopTimer: 0,
      time: 0,
      ai: {
        targetX: WORLD_W / 2,
        targetY: COURT_T + 66,
        reactTimer: 0,
        errorOffset: 0,
        jumpDelay: 0,
        hitDelay: 0,
        orbDelay: 0,
      },
      events: [],
    };
  }

  function resetPositionsForRound(world, serverId) {
    world.serving = serverId;
    const p1 = world.players[1];
    const p2 = world.players[2];

    p1.x = WORLD_W / 2;
    p1.y = COURT_B - 66;
    p1.z = 0; p1.vx = 0; p1.vy = 0; p1.vz = 0;
    p1.facing = -Math.PI / 2;
    p1.squashX = 1; p1.squashY = 1;
    p1.hitCooldown = 0; p1.orbCooldown = 0; p1.swingTimer = 0; p1.swingQueued = 0;

    p2.x = WORLD_W / 2;
    p2.y = COURT_T + 66;
    p2.z = 0; p2.vx = 0; p2.vy = 0; p2.vz = 0;
    p2.facing = Math.PI / 2;
    p2.squashX = 1; p2.squashY = 1;
    p2.hitCooldown = 0; p2.orbCooldown = 0; p2.swingTimer = 0; p2.swingQueued = 0;

    const b = world.ball;
    b.x = WORLD_W / 2;
    b.y = serverId === 1 ? COURT_B - 122 : COURT_T + 122;
    b.z = 72;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.scale = 1;
    b.alpha = 1;
    b.lastHitter = 0;
    b.rallyActive = false;
    b.bounceHalf = 0;
    b.bounceCount = 0;
    b.trail = [];
    b.idleTime = 0;

    world.orbs = [];
    world.flashBand.side = 0;
    world.flashBand.timer = 0;
    world.hitstopTimer = 0;
  }

  function addRipple(world, x, y, maxR = 46, color = 'rgba(255,255,255,0.55)', lineWidth = 3) {
    if (world.ripples.length > 28) world.ripples.shift();
    world.ripples.push({ x, y, r: 8, maxR, alpha: 0.72, color, lineWidth });
  }

  function addParticles(world, x, y, count, color, speedMin = 60, speedMax = 210, sizeMin = 3, sizeMax = 7) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      world.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color,
        life: 0.28 + Math.random() * 0.26,
        maxLife: 0.54,
        outline: true,
      });
    }
  }

  function addBandStars(world, bandY) {
    const positions = [0.16, 0.38, 0.62, 0.84];
    positions.forEach((p, idx) => {
      world.stars.push({
        x: COURT_L + COURT_W * p,
        y: bandY + BAND_H / 2,
        life: 0.75 + idx * 0.06,
        maxLife: 0.85,
        size: 13 + (idx % 2) * 3,
      });
    });
  }

  function addPopup(world, x, y, text, color) {
    world.popups.push({ x, y, vy: -55, text, color, life: 0.9, maxLife: 0.9 });
  }

  function emit(world, type, data = {}) {
    world.events.push({ type, ...data });
  }

  function clampBallSpeed(ball) {
    const spd = Math.hypot(ball.vx, ball.vy);
    if (spd > MAX_BALL_SPEED) {
      const s = MAX_BALL_SPEED / spd;
      ball.vx *= s;
      ball.vy *= s;
    }
  }

  function triggerPlayerJump(world, p) {
    // Only allow jumping from the ground (prevents infinite jumping!)
    if (p.z > 0.5 || p.vz > 0) return false;
    p.vz = PLAYER_JUMP_VZ;
    p.squashX = 0.76;
    p.squashY = 1.26;
    addRipple(world, p.x, p.y, 42, 'rgba(255,255,255,0.48)', 2.6);
    emit(world, 'jump', { player: p.id });
    return true;
  }

  function triggerPlayerHit(world, p, inputDirX) {
    const isP1 = p.id === 1;
    const b = world.ball;
    p.swingTimer = 0.22;

    // Check melee volleyball strike range (works both grounded and airborne!)
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const dist = Math.hypot(dx, dy);
    const strikeRange = PLAYER_R + BALL_R + 54;
    const canReachHeight = b.z <= p.z + 125;

    if (dist <= strikeRange && canReachHeight && p.hitCooldown <= 0) {
      // Strong directional spike toward opponent's checkered band!
      const isAirborne = p.z > 14;
      const targetBandY = isP1 ? COURT_T - 20 : COURT_B + 20;
      const aimXOffset = (inputDirX * 155) + (b.x - p.x) * 1.45;
      const targetX = clamp(p.x + aimXOffset, COURT_L + 34, COURT_R - 34);
      const aimX = targetX - b.x;
      const aimY = targetBandY - b.y;
      const aimLen = Math.hypot(aimX, aimY) || 1;
      const power = isAirborne ? 590 : 500;

      b.vx = (aimX / aimLen) * power;
      b.vy = (aimY / aimLen) * power;
      b.vz = isAirborne ? 155 : 275;
      b.spin = (b.vx >= 0 ? 1 : -1) * (isAirborne ? 11 : 9.2);
      b.lastHitter = p.id;
      b.rallyActive = true;
      b.bounceCount = 0;
      b.bounceHalf = 0;
      b.idleTime = 0;

      // Push clear so ball never sticks
      const minSep = PLAYER_R + BALL_R + 4;
      if (dist < minSep && dist > 0.001) {
        b.x = p.x + (dx / dist) * minSep;
        b.y = p.y + (dy / dist) * minSep;
      }

      p.hitCooldown = 0.14;
      p.squashX = isAirborne ? 1.32 : 1.26;
      p.squashY = isAirborne ? 0.72 : 0.78;
      world.hitstopTimer = isAirborne ? 0.04 : 0.03;
      world.shakeTimer = isAirborne ? 0.13 : 0.10;
      world.shakeMag = isAirborne ? 5.2 : 4.0;

      const color = isP1 ? '#45b6ff' : '#ff6868';
      addRipple(world, b.x, b.y, isAirborne ? 72 : 62, '#ffffff', 4.5);
      addParticles(world, b.x, b.y, isAirborne ? 13 : 10, color, 110, 280, 4, 8);
      addParticles(world, b.x, b.y, 5, '#ffffff', 90, 220, 3, 6);
      emit(world, 'hit', { spike: true, player: p.id });
      return;
    }

    // Out of spike range -> fire a splash volley orb (preserves reference video mechanic!)
    if (p.orbCooldown <= 0) {
      p.orbCooldown = ORB_COOLDOWN;
      p.chargeFlash = 0.25;
      const aimAngle = isP1
        ? lerpAngle(-Math.PI / 2, Math.atan2(b.y - p.y, b.x - p.x), 0.35)
        : lerpAngle(Math.PI / 2, Math.atan2(b.y - p.y, b.x - p.x), 0.35);

      const dirX = Math.cos(aimAngle);
      const dirY = Math.sin(aimAngle);
      const spawnDist = PLAYER_R + ORB_R + 2;

      world.orbs.push({
        owner: p.id,
        x: clamp(p.x + dirX * spawnDist, COURT_L + ORB_R + 2, COURT_R - ORB_R - 2),
        y: clamp(p.y + dirY * spawnDist, COURT_T + ORB_R, COURT_B - ORB_R),
        vx: dirX * ORB_SPEED,
        vy: dirY * ORB_SPEED,
        bouncesLeft: 1,
        life: 1.5,
      });

      p.squashX = 1.18;
      p.squashY = 0.84;
      addParticles(world, p.x + dirX * (PLAYER_R + 4), p.y + dirY * (PLAYER_R + 4), 5, 'rgba(255,255,255,0.9)', 40, 120, 3, 6);
      emit(world, 'orb', { player: p.id });
    }
  }

  function predictBallLandingX(ball, targetY) {
    // Predict horizontal intercept position with wall bounces when ball heads toward CPU side
    let simX = ball.x;
    let simY = ball.y;
    let simVx = ball.vx;
    let simVy = ball.vy;
    const dt = 0.025;
    const minX = COURT_L + BALL_R;
    const maxX = COURT_R - BALL_R;

    for (let i = 0; i < 42; i++) {
      simX += simVx * dt;
      simY += simVy * dt;
      if (simX < minX) {
        simX = minX + (minX - simX);
        simVx = Math.abs(simVx) * WALL_BOUNCE;
      } else if (simX > maxX) {
        simX = maxX - (simX - maxX);
        simVx = -Math.abs(simVx) * WALL_BOUNCE;
      }
      if (simVy < 0 && simY <= targetY) {
        break;
      }
      if (simVy >= 0 && i >= 12) {
        break;
      }
    }
    return clamp(simX, minX, maxX);
  }

  function updateAI(world, dt) {
    const ai = world.ai;
    const p2 = world.players[2];
    const b = world.ball;

    ai.reactTimer -= dt;
    ai.jumpDelay -= dt;
    ai.hitDelay -= dt;
    ai.orbDelay -= dt;

    // Realistic human-like reaction time (not instantaneous tracking!)
    if (ai.reactTimer <= 0) {
      ai.reactTimer = 0.12 + Math.random() * 0.11;
      const interceptY = COURT_T + 74;

      if (!b.rallyActive && world.serving === 2) {
        ai.targetX = clamp(b.x, p2.minX, p2.maxX);
        ai.targetY = clamp(b.y - 34, p2.minY, p2.maxY);
        ai.errorOffset = 0;
      } else if (b.vy < -25 || b.y < MID_Y + 25) {
        // Predict where the incoming ball will arrive on CPU's half
        const predictedX = predictBallLandingX(b, Math.min(b.y, interceptY + 24));
        // Balanced inaccuracy so CPU misses tight angled spikes sometimes
        ai.errorOffset = (Math.random() - 0.5) * 34;
        ai.targetX = clamp(predictedX + ai.errorOffset, p2.minX, p2.maxX);

        // Step up slightly for slower/shorter lobs, drop back for fast spikes
        const fastIncoming = b.vy < -320;
        const desiredY = fastIncoming
          ? COURT_T + 50
          : clamp(Math.min(b.y - 26, MID_Y - 58), COURT_T + 46, p2.maxY);
        ai.targetY = desiredY;
      } else {
        // Drift back toward center-top defensive stance while ball is on player's side
        const driftX = (WORLD_W / 2) * 0.58 + b.x * 0.42;
        ai.targetX = clamp(driftX + (Math.random() - 0.5) * 20, p2.minX, p2.maxX);
        ai.targetY = COURT_T + 66;
      }
    }

    const dx = ai.targetX - p2.x;
    const dy = ai.targetY - p2.y;
    const len = Math.hypot(dx, dy);
    let moveX = 0;
    let moveY = 0;
    if (len > 12) {
      moveX = clamp(dx / 42, -1, 1);
      moveY = clamp(dy / 42, -1, 1);
    }

    let jumpPressed = false;
    let hitPressed = false;
    const ballDist = Math.hypot(b.x - p2.x, b.y - p2.y);

    // CPU jumps when ball approaches high in the air on its side
    if (ai.jumpDelay <= 0 && p2.z <= 0.5) {
      const incomingHigh = b.y < MID_Y + 10 && b.vy <= 40 && b.z > 54 && ballDist < PLAYER_R + BALL_R + 72;
      if (incomingHigh && Math.random() < 0.72) {
        jumpPressed = true;
        ai.jumpDelay = 0.75 + Math.random() * 0.45;
      }
    }

    // CPU hits when serving or when ball enters strike range
    if (ai.hitDelay <= 0) {
      if (!b.rallyActive && world.serving === 2 && ballDist < PLAYER_R + BALL_R + 48) {
        hitPressed = true;
        ai.hitDelay = 0.5 + Math.random() * 0.25;
      } else if (b.y < MID_Y + 28 && ballDist < PLAYER_R + BALL_R + 46 && b.z <= p2.z + 115 && b.vy <= 140) {
        hitPressed = true;
        ai.hitDelay = 0.36 + Math.random() * 0.22;
      } else if (ai.orbDelay <= 0 && b.y > MID_Y + 20 && Math.abs(b.x - p2.x) < 38 && p2.orbCooldown <= 0 && Math.random() < 0.03) {
        hitPressed = true;
        ai.orbDelay = 1.4 + Math.random() * 0.8;
        ai.hitDelay = 0.45;
      }
    }

    return { mx: moveX, my: moveY, jumpPressed, hitPressed };
  }

  function stepPlayer(world, p, input, dt) {
    if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
    if (p.orbCooldown > 0) p.orbCooldown = Math.max(0, p.orbCooldown - dt);
    if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
    if (p.chargeFlash > 0) p.chargeFlash = Math.max(0, p.chargeFlash - dt);

    // Input buffer for super responsive hitting (support both separate jump/hit and legacy actionPressed)
    if (input.hitPressed || input.actionPressed) {
      p.swingQueued = 0.12;
    } else if (p.swingQueued > 0) {
      p.swingQueued = Math.max(0, p.swingQueued - dt);
    }

    let mx = input.mx;
    let my = input.my;
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }

    // Smooth acceleration & snappy stopping (CPU slightly slower for fair balance)
    const maxSpd = p.id === 2 ? CPU_MAX_SPEED : PLAYER_MAX_SPEED;
    const targetVx = mx * maxSpd;
    const targetVy = my * maxSpd;
    const accel = mag > 0.05 ? PLAYER_ACCEL : PLAYER_DECEL;

    const dvx = targetVx - p.vx;
    const dvy = targetVy - p.vy;
    const dMag = Math.hypot(dvx, dvy);
    const maxStep = accel * dt;
    if (dMag <= maxStep) {
      p.vx = targetVx;
      p.vy = targetVy;
    } else if (dMag > 0) {
      p.vx += (dvx / dMag) * maxStep;
      p.vy += (dvy / dMag) * maxStep;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Strictly keep inside assigned court half
    if (p.x < p.minX) { p.x = p.minX; p.vx = Math.max(0, p.vx); }
    if (p.x > p.maxX) { p.x = p.maxX; p.vx = Math.min(0, p.vx); }
    if (p.y < p.minY) { p.y = p.minY; p.vy = Math.max(0, p.vy); }
    if (p.y > p.maxY) { p.y = p.maxY; p.vy = Math.min(0, p.vy); }

    // Walk animation phase
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 20 && p.z <= 1) {
      p.walkPhase += dt * (speed / 28);
    } else {
      p.walkPhase += dt * 1.4;
    }

    // Dedicated jump input (grounded only — prevents infinite jumping)
    if (input.jumpPressed) {
      triggerPlayerJump(world, p);
    }

    // Jump / Z height physics
    if (p.z > 0 || p.vz > 0) {
      p.vz -= PLAYER_GRAVITY * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
        p.squashX = 1.2;
        p.squashY = 0.82;
        addRipple(world, p.x, p.y, 38, 'rgba(255,255,255,0.4)', 2.5);
      }
    }

    // Smoothly recover squash & stretch toward 1,1
    const recover = Math.min(1, dt * 14);
    p.squashX += (1 - p.squashX) * recover;
    p.squashY += (1 - p.squashY) * recover;

    // Always face the ball smoothly
    const targetFacing = Math.atan2(world.ball.y - p.y, world.ball.x - p.x);
    p.facing = lerpAngle(p.facing, targetFacing, Math.min(1, dt * 14));

    // Consume buffered hit action (works both grounded and airborne!)
    if (p.swingQueued > 0) {
      p.swingQueued = 0;
      triggerPlayerHit(world, p, mx);
    }
  }

  function stepOrbs(world, dt) {
    const b = world.ball;
    for (let i = world.orbs.length - 1; i >= 0; i--) {
      const o = world.orbs[i];
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.life -= dt;

      // Side wall bounce
      if (o.x - ORB_R < COURT_L) {
        o.x = COURT_L + ORB_R;
        o.vx = Math.abs(o.vx);
        o.bouncesLeft--;
        addParticles(world, o.x, o.y, 3, o.owner === 1 ? '#6ec6ff' : '#ff8a8a', 40, 100, 2.5, 4.5);
      } else if (o.x + ORB_R > COURT_R) {
        o.x = COURT_R - ORB_R;
        o.vx = -Math.abs(o.vx);
        o.bouncesLeft--;
        addParticles(world, o.x, o.y, 3, o.owner === 1 ? '#6ec6ff' : '#ff8a8a', 40, 100, 2.5, 4.5);
      }

      // Check hit against beach ball
      const dx = b.x - o.x;
      const dy = b.y - o.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= BALL_R + ORB_R + 2 && b.z < 120) {
        const nx = dist > 0.001 ? dx / dist : 0;
        const ny = dist > 0.001 ? dy / dist : (o.owner === 1 ? -1 : 1);
        const impulse = 255;
        b.vx += nx * impulse + o.vx * 0.14;
        b.vy += ny * impulse + o.vy * 0.14;
        b.vz = Math.max(b.vz, 175);
        b.spin += (nx >= 0 ? 1 : -1) * 4;
        b.lastHitter = o.owner;
        b.rallyActive = true;
        b.idleTime = 0;
        clampBallSpeed(b);

        const col = o.owner === 1 ? '#45b6ff' : '#ff6868';
        addRipple(world, o.x, o.y, 44, col, 3.2);
        addParticles(world, o.x, o.y, 7, col, 60, 180, 3, 6);
        emit(world, 'orbHit', { player: o.owner });
        world.orbs.splice(i, 1);
        continue;
      }

      if (o.life <= 0 || o.bouncesLeft < 0 || o.y < COURT_T - 24 || o.y > COURT_B + 24) {
        world.orbs.splice(i, 1);
      }
    }
  }

  function resolvePlayerBallCollision(world, p) {
    const b = world.ball;
    if (p.hitCooldown > 0) return;

    // Height check: allow hits when ball isn't wildly far above player's jump
    if (b.z > p.z + 96) return;

    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const dist = Math.hypot(dx, dy);
    const minSep = PLAYER_R + BALL_R;

    if (dist < minSep) {
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : (p.id === 1 ? -1 : 1);

      // Push ball cleanly out to prevent sticking/tunneling
      b.x = p.x + nx * (minSep + 2);
      b.y = p.y + ny * (minSep + 2);

      // Also keep ball inside side walls after push-out
      if (b.x - BALL_R < COURT_L) {
        b.x = COURT_L + BALL_R;
        // Nudge away from wall toward center if squeezed
        b.vx = Math.max(Math.abs(b.vx), 160);
      } else if (b.x + BALL_R > COURT_R) {
        b.x = COURT_R - BALL_R;
        b.vx = -Math.max(Math.abs(b.vx), 160);
      }

      // Compute snappy arcade volleyball bump velocity
      const relVx = b.vx - p.vx * 0.55;
      const relVy = b.vy - p.vy * 0.55;
      const dot = relVx * nx + relVy * ny;
      const bounceSpeed = Math.max(300, Math.min(480, Math.abs(dot) * 1.1 + 230));

      b.vx = nx * bounceSpeed + p.vx * 0.48;
      b.vy = ny * bounceSpeed + p.vy * 0.48;

      // Subtle volleyball assist toward the opponent's half on clean hits
      if (p.id === 1 && b.vy > -120) {
        b.vy = Math.min(b.vy, -240);
      } else if (p.id === 2 && b.vy < 120) {
        b.vy = Math.max(b.vy, 240);
      }

      b.vz = Math.max(b.vz * 0.55, 225 + (p.z > 10 ? 50 : 0));
      b.spin = clamp(b.vx * 0.025, -10, 10);
      clampBallSpeed(b);

      b.lastHitter = p.id;
      b.rallyActive = true;
      b.bounceCount = 0;
      b.bounceHalf = 0;
      b.idleTime = 0;

      p.hitCooldown = 0.095;
      p.squashX = 1.18;
      p.squashY = 0.84;
      world.shakeTimer = 0.06;
      world.shakeMag = 2.2;

      const color = p.id === 1 ? '#4db8ff' : '#ff6a6a';
      addRipple(world, (p.x + b.x) / 2, (p.y + b.y) / 2, 46, 'rgba(255,255,255,0.8)', 3.2);
      addParticles(world, (p.x + b.x) / 2, (p.y + b.y) / 2, 6, color, 70, 190, 3, 6.5);
      emit(world, 'hit', { spike: false, player: p.id });
    }
  }

  function scorePoint(world, winnerId, reason) {
    world.scores[winnerId] += 1;
    const bandY = winnerId === 1 ? COURT_T - BAND_H : COURT_B;
    world.flashBand.side = winnerId === 1 ? 2 : 1; // 2 = top flashed, 1 = bottom flashed
    world.flashBand.timer = 1.05;
    addBandStars(world, bandY);

    const b = world.ball;
    const popY = winnerId === 1 ? COURT_T + 56 : COURT_B - 56;
    const color = winnerId === 1 ? '#5bc0ff' : '#ff7171';
    addPopup(world, clamp(b.x, COURT_L + 46, COURT_R - 46), popY, '+1', color);
    addParticles(world, b.x, clamp(b.y, COURT_T, COURT_B), 14, color, 100, 260, 4, 8);
    addParticles(world, b.x, clamp(b.y, COURT_T, COURT_B), 8, '#ffe34f', 90, 220, 3.5, 7);

    world.shakeTimer = 0.2;
    world.shakeMag = 6;
    emit(world, 'score', { winner: winnerId, reason });
  }

  function stepPlaying(world, inputP1, inputP2, dt) {
    world.time += dt;

    // Brief hitstop on big spikes for arcade punch
    if (world.hitstopTimer > 0) {
      world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
      updateVisualEffects(world, dt * 0.45);
      return null;
    }

    stepPlayer(world, world.players[1], inputP1, dt);
    stepPlayer(world, world.players[2], inputP2, dt);

    stepOrbs(world, dt);

    // Ball motion with fixed-dt gravity & drag
    const b = world.ball;
    const drag = Math.pow(b.z <= 1 ? 0.992 : 0.9965, dt * 60);
    b.vx *= drag;
    b.vy *= drag;

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // 2.5D vertical gravity & ground bounce
    b.vz -= GRAVITY * dt;
    b.z += b.vz * dt;

    if (b.z <= 0) {
      b.z = 0;
      const impact = Math.abs(b.vz);
      if (impact > 42) {
        b.vz = impact * BALL_BOUNCE;
        const norm = clamp(impact / 360, 0.2, 1);
        addRipple(world, b.x, b.y, 34 + norm * 32, 'rgba(255,255,255,0.58)', 2.2 + norm * 1.8);
        if (impact > 110) {
          addParticles(world, b.x, b.y, 4, '#d9f4ff', 40, 120, 2.5, 5);
          emit(world, 'bounce', { intensity: norm });
        }

        // Count bounces on active rallies so a dropped ball awards a point cleanly!
        if (b.rallyActive && impact > 72) {
          const half = b.y > MID_Y ? 1 : 2; // 1 = bottom(P1), 2 = top(P2)
          if (b.bounceHalf === half) {
            b.bounceCount += 1;
          } else {
            b.bounceHalf = half;
            b.bounceCount = 1;
          }
          if (b.bounceCount >= MAX_BOUNCES_BEFORE_POINT && b.lastHitter !== half) {
            const winner = half === 1 ? 2 : 1;
            scorePoint(world, winner, 'bounce');
            return winner;
          }
          // If server or hitter let it bounce 3 times in their own half while barely moving
          if (b.bounceCount >= MAX_BOUNCES_BEFORE_POINT + 1) {
            const winner = half === 1 ? 2 : 1;
            scorePoint(world, winner, 'bounce');
            return winner;
          }
        }
      } else {
        b.vz = 0;
      }
    }

    // Update ball rolling angle and subtle tumble
    const spd = Math.hypot(b.vx, b.vy);
    b.angle += (b.spin + b.vx * 0.008) * dt;
    b.rollX += b.vx * dt * 0.018;
    b.rollY += b.vy * dt * 0.018;

    // Motion trail when ball moves briskly
    if (spd > 210 || Math.abs(b.vz) > 190) {
      b.trail.push({ x: b.x, y: b.y, z: b.z, r: BALL_R * (0.84 + b.z * 0.0018), alpha: 0.36 });
      if (b.trail.length > 9) b.trail.shift();
    } else if (b.trail.length > 0) {
      b.trail.shift();
    }

    // Side wall elastic bounce (prevent tunneling or flat sticking)
    if (b.x - BALL_R < COURT_L) {
      b.x = COURT_L + BALL_R;
      b.vx = Math.max(Math.abs(b.vx) * WALL_BOUNCE, 58);
      b.spin = -b.spin * 0.7;
      addRipple(world, COURT_L + 4, b.y, 34, 'rgba(255,255,255,0.65)', 2.5);
      addParticles(world, COURT_L + 2, b.y, 4, '#fff', 50, 140, 2.5, 4.5);
      emit(world, 'wall', { intensity: clamp(spd / 450, 0.25, 1) });
    } else if (b.x + BALL_R > COURT_R) {
      b.x = COURT_R - BALL_R;
      b.vx = -Math.max(Math.abs(b.vx) * WALL_BOUNCE, 58);
      b.spin = -b.spin * 0.7;
      addRipple(world, COURT_R - 4, b.y, 34, 'rgba(255,255,255,0.65)', 2.5);
      addParticles(world, COURT_R - 2, b.y, 4, '#fff', 50, 140, 2.5, 4.5);
      emit(world, 'wall', { intensity: clamp(spd / 450, 0.25, 1) });
    }

    // Subtle anti-stuck nudge on ball if resting near zero during active play
    if (spd < 18 && b.z < 2) {
      b.idleTime += dt;
      if (b.idleTime > 0.75) {
        b.vz = 155;
        b.vy += b.y > MID_Y ? 30 : -30;
        b.idleTime = 0;
      }
    } else {
      b.idleTime = 0;
    }

    // Player-ball collisions
    resolvePlayerBallCollision(world, world.players[1]);
    resolvePlayerBallCollision(world, world.players[2]);

    // Check scoring in checkered top/bottom goal bands
    if (b.y - BALL_R * 0.35 <= COURT_T) {
      b.y = COURT_T - 2;
      b.vx *= 0.15;
      b.vy = Math.min(b.vy * 0.1, -20);
      scorePoint(world, 1, 'goal');
      return 1;
    }
    if (b.y + BALL_R * 0.35 >= COURT_B) {
      b.y = COURT_B + 2;
      b.vx *= 0.15;
      b.vy = Math.max(b.vy * 0.1, 20);
      scorePoint(world, 2, 'goal');
      return 2;
    }

    updateVisualEffects(world, dt);
    return null;
  }

  function stepScoredAnimation(world, dt) {
    world.time += dt;
    // Shrink ball neatly into the goal band (just like reference video!)
    const b = world.ball;
    b.scale = Math.max(0.28, b.scale - dt * 1.15);
    b.angle += dt * 4.5;
    b.z = Math.max(0, b.z - dt * 90);
    if (b.trail.length > 0) b.trail.shift();

    // Gently settle players
    [world.players[1], world.players[2]].forEach((p) => {
      p.vx *= 0.88;
      p.vy *= 0.88;
      p.z = Math.max(0, p.z - dt * 160);
      p.squashX += (1 - p.squashX) * Math.min(1, dt * 10);
      p.squashY += (1 - p.squashY) * Math.min(1, dt * 10);
    });

    updateVisualEffects(world, dt);
  }

  function stepIdleDemo(world, dt) {
    // Lively gentle animation on the start screen
    world.time += dt;
    const b = world.ball;
    b.x = WORLD_W / 2 + Math.sin(world.time * 1.25) * 68;
    b.y = MID_Y + Math.sin(world.time * 2.1) * 58;
    b.z = Math.abs(Math.sin(world.time * 2.9)) * 42;
    b.angle += dt * 1.4;

    if (Math.floor((world.time - dt) * 2.9 / Math.PI) !== Math.floor(world.time * 2.9 / Math.PI)) {
      addRipple(world, b.x, b.y, 44, 'rgba(255,255,255,0.42)', 2.4);
    }

    const p1 = world.players[1];
    const p2 = world.players[2];
    p1.x = WORLD_W / 2 + Math.sin(world.time * 1.25 + 0.35) * 54;
    p1.y = COURT_B - 66;
    p1.facing = Math.atan2(b.y - p1.y, b.x - p1.x);

    p2.x = WORLD_W / 2 + Math.sin(world.time * 1.25 - 0.35) * 54;
    p2.y = COURT_T + 66;
    p2.facing = Math.atan2(b.y - p2.y, b.x - p2.x);

    updateVisualEffects(world, dt);
  }

  function updateVisualEffects(world, dt) {
    if (world.shakeTimer > 0) {
      world.shakeTimer = Math.max(0, world.shakeTimer - dt);
    }
    if (world.flashBand.timer > 0) {
      world.flashBand.timer = Math.max(0, world.flashBand.timer - dt);
    }

    for (let i = world.ripples.length - 1; i >= 0; i--) {
      const r = world.ripples[i];
      r.r += (r.maxR - r.r) * Math.min(1, dt * 6.5) + dt * 28;
      r.alpha -= dt * 1.35;
      if (r.alpha <= 0) world.ripples.splice(i, 1);
    }

    for (let i = world.particles.length - 1; i >= 0; i--) {
      const pt = world.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) world.particles.splice(i, 1);
    }

    for (let i = world.stars.length - 1; i >= 0; i--) {
      const st = world.stars[i];
      st.life -= dt;
      if (st.life <= 0) world.stars.splice(i, 1);
    }

    for (let i = world.popups.length - 1; i >= 0; i--) {
      const pop = world.popups[i];
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
      pop.life -= dt;
      if (pop.life <= 0) world.popups.splice(i, 1);
    }
  }

  window.GamePhysics = {
    createGameWorld,
    resetPositionsForRound,
    stepPlaying,
    stepScoredAnimation,
    stepIdleDemo,
    updateAI,
    updateVisualEffects,
    addRipple,
  };
})();
