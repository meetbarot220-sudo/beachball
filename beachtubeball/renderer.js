/* High-DPI Cartoon Canvas Renderer matching the bright arcade beach-ball reference */
(function () {
  const INK = '#141414';

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBush(ctx, lobes, color = '#45c746', hiColor = '#66db5e') {
    // Shadow
    ctx.save();
    ctx.translate(6, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    lobes.forEach(([x, y, r]) => {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    });
    ctx.fill();
    ctx.restore();

    // Thick outer ink pass
    ctx.fillStyle = INK;
    ctx.beginPath();
    lobes.forEach(([x, y, r]) => {
      ctx.moveTo(x + r + 4.5, y);
      ctx.arc(x, y, r + 4.5, 0, Math.PI * 2);
    });
    ctx.fill();

    // Base green fill
    ctx.fillStyle = color;
    ctx.beginPath();
    lobes.forEach(([x, y, r]) => {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    });
    ctx.fill();

    // Sunny top-left highlight blob
    ctx.fillStyle = hiColor;
    ctx.beginPath();
    lobes.slice(0, Math.ceil(lobes.length / 2)).forEach(([x, y, r]) => {
      ctx.moveTo(x - r * 0.15 + r * 0.52, y - r * 0.22);
      ctx.arc(x - r * 0.15, y - r * 0.22, r * 0.52, 0, Math.PI * 2);
    });
    ctx.fill();
  }

  function drawTrunk(ctx, x, y, w, h, side = 'left') {
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    drawRoundedRect(ctx, x + 5, y + 6, w, h, h * 0.45);
    ctx.fill();

    ctx.fillStyle = '#6f4a33';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    drawRoundedRect(ctx, x, y, w, h, h * 0.45);
    ctx.fill();
    ctx.stroke();

    // Highlight stripe
    ctx.fillStyle = '#8b6044';
    const hx = side === 'left' ? x + 4 : x + 8;
    drawRoundedRect(ctx, hx, y + 4, Math.max(8, w - 16), h * 0.3, h * 0.15);
    ctx.fill();
  }

  function drawGrassTuft(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#269446';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.quadraticCurveTo(-8, -4, -11, -7);
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(0, -6, 1, -10);
    ctx.moveTo(6, 4);
    ctx.quadraticCurveTo(8, -4, 11, -6);
    ctx.stroke();
    ctx.restore();
  }

  function drawTinyFlower(ctx, x, y, petalColor = '#fff6c2') {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = petalColor;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 3.5, Math.sin(a) * 3.5, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffbe33';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBeachUmbrella(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(5, 6, r, 0, Math.PI * 2);
    ctx.fill();

    const colors = ['#ff605c', '#ffffff', '#ffcb3d', '#ffffff', '#39abff', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3 - 0.3;
      const a1 = a0 + Math.PI / 3;
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Seams
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - 0.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    // Top cap
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawFourPointStar(ctx, x, y, r, color = '#ffffff') {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.34;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  class GameRenderer {
    constructor(canvas, worldConstants) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.c = worldConstants;
      this.bgCanvas = document.createElement('canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');
      this.dpr = 1;
      this.viewScale = 1;
      this.buildStaticBackground();
    }

    resize(maxW, maxH) {
      const { WORLD_W, WORLD_H } = this.c;
      const aspect = WORLD_W / WORLD_H;
      let cssW = maxW;
      let cssH = cssW / aspect;
      if (cssH > maxH) {
        cssH = maxH;
        cssW = cssH * aspect;
      }
      cssW = Math.max(200, Math.floor(cssW));
      cssH = Math.max(300, Math.floor(cssH));

      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
      this.canvas.width = Math.round(cssW * this.dpr);
      this.canvas.height = Math.round(cssH * this.dpr);
      this.viewScale = (cssW * this.dpr) / WORLD_W;
    }

    buildStaticBackground() {
      const { WORLD_W, WORLD_H } = this.c;
      this.bgCanvas.width = WORLD_W * 2;
      this.bgCanvas.height = WORLD_H * 2;
      const ctx = this.bgCtx;
      ctx.save();
      ctx.scale(2, 2);

      // Bright lush grass base (matches outer backdrop seamlessly)
      ctx.fillStyle = '#34b259';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Subtle mown lawn sheen confined neatly around the pool court (no harsh canvas edge seam)
      ctx.save();
      drawRoundedRect(ctx, 26, 56, WORLD_W - 52, WORLD_H - 112, 34);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      for (let y = 0; y < WORLD_H; y += 72) {
        ctx.fillRect(0, y, WORLD_W, 36);
      }
      ctx.restore();

      // Grass blade details around the court
      const tufts = [
        [24, 165, 1.0], [34, 240, 0.85], [22, 415, 0.95], [44, 520, 0.8],
        [432, 130, 0.95], [418, 290, 0.85], [430, 440, 1.0], [418, 608, 0.9],
        [118, 36, 0.9], [340, 38, 0.9], [108, 686, 0.95], [352, 684, 0.9],
        [226, 26, 0.8], [234, 694, 0.8],
      ];
      tufts.forEach(([x, y, s]) => drawGrassTuft(ctx, x, y, s));

      // Tiny flowers & pebbles
      drawTinyFlower(ctx, 48, 330, '#fff7cc');
      drawTinyFlower(ctx, 424, 200, '#ffe3ee');
      drawTinyFlower(ctx, 434, 525, '#fff7cc');
      drawTinyFlower(ctx, 32, 610, '#e3f4ff');
      drawTinyFlower(ctx, 180, 46, '#fff7cc');
      drawTinyFlower(ctx, 294, 678, '#ffe3ee');

      // Decorative rounded pebbles
      ctx.fillStyle = '#c5cfc6';
      ctx.strokeStyle = 'rgba(20,20,20,0.35)';
      ctx.lineWidth = 2;
      [[42, 476, 5, 3.5], [414, 348, 6, 4], [156, 672, 4.5, 3]].forEach(([px, py, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Tree trunks poking in from left/right sides (just like reference video!)
      drawTrunk(ctx, -12, 34, 48, 18, 'left');
      drawTrunk(ctx, -14, 272, 40, 17, 'left');
      drawTrunk(ctx, -10, 560, 42, 18, 'left');
      drawTrunk(ctx, WORLD_W - 28, 312, 44, 17, 'right');
      drawTrunk(ctx, WORLD_W - 34, 608, 48, 18, 'right');

      // Cartoon bushes with thick black outlines (inspired directly by reference video)
      drawBush(ctx, [
        [14, 22, 24], [46, 16, 20], [32, 46, 18], [4, 52, 18],
      ]);
      drawBush(ctx, [
        [438, 148, 22], [456, 178, 24], [428, 186, 17],
      ]);
      drawBush(ctx, [
        [436, 482, 20], [454, 504, 22], [422, 514, 16],
      ]);
      drawBush(ctx, [
        [8, 650, 22], [38, 672, 20], [12, 694, 20],
      ]);

      // Small colorful beach umbrella tucked cleanly in top-right corner
      drawBeachUmbrella(ctx, 426, 46, 25);

      ctx.restore();
    }

    drawCourt(ctx, world) {
      const { COURT_L, COURT_R, COURT_T, COURT_B, COURT_W, COURT_H, MID_Y, BAND_H, RAIL_W } = this.c;
      const outerL = COURT_L - RAIL_W;
      const outerT = COURT_T - BAND_H;
      const outerW = COURT_W + RAIL_W * 2;
      const outerH = COURT_H + BAND_H * 2;

      // Soft ground drop shadow under whole pool structure
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      drawRoundedRect(ctx, outerL + 6, outerT + 8, outerW, outerH, 10);
      ctx.fill();

      // Solid black outer base frame
      ctx.fillStyle = INK;
      drawRoundedRect(ctx, outerL - 4, outerT - 4, outerW + 8, outerH + 8, 12);
      ctx.fill();

      // Warm peach/wood side rails
      ctx.fillStyle = '#e7c6b0';
      ctx.fillRect(COURT_L - RAIL_W, COURT_T, RAIL_W, COURT_H);
      ctx.fillRect(COURT_R, COURT_T, RAIL_W, COURT_H);
      // Rail bevel highlights
      ctx.fillStyle = '#f4decf';
      ctx.fillRect(COURT_L - RAIL_W + 2, COURT_T, 4, COURT_H);
      ctx.fillRect(COURT_R + 2, COURT_T, 4, COURT_H);
      // Inner ink lines separating rails from water
      ctx.fillStyle = INK;
      ctx.fillRect(COURT_L - 4, COURT_T, 4, COURT_H);
      ctx.fillRect(COURT_R, COURT_T, 4, COURT_H);

      // Bright blue pool surface
      ctx.save();
      ctx.beginPath();
      ctx.rect(COURT_L, COURT_T, COURT_W, COURT_H);
      ctx.clip();

      const grad = ctx.createLinearGradient(0, COURT_T, 0, COURT_B);
      grad.addColorStop(0, '#2278ca');
      grad.addColorStop(0.5, '#1d6ec0');
      grad.addColorStop(1, '#1962ad');
      ctx.fillStyle = grad;
      ctx.fillRect(COURT_L, COURT_T, COURT_W, COURT_H);

      // Subtle diagonal pool reflections (signature look of the reference video!)
      const drift = Math.sin(world.time * 0.55) * 14;
      ctx.fillStyle = 'rgba(130, 200, 255, 0.16)';
      ctx.save();
      ctx.translate(COURT_L + COURT_W / 2 + drift, MID_Y);
      ctx.rotate(-Math.PI / 4.2);
      ctx.fillRect(-380, -34, 760, 26);
      ctx.fillStyle = 'rgba(165, 220, 255, 0.12)';
      ctx.fillRect(-380, 14, 760, 48);
      ctx.fillStyle = 'rgba(195, 234, 255, 0.08)';
      ctx.fillRect(-380, -96, 760, 16);
      ctx.restore();

      // Subtle court edge inner shading
      ctx.strokeStyle = 'rgba(0, 35, 80, 0.25)';
      ctx.lineWidth = 10;
      ctx.strokeRect(COURT_L, COURT_T, COURT_W, COURT_H);

      // Subtle dashed mid-court line (net/half divider) so halves are clear
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(COURT_L + 6, MID_Y);
      ctx.lineTo(COURT_R - 6, MID_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny center circle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(COURT_L + COURT_W / 2, MID_Y, 34, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle court-side bounce indicator tint
      if (world.ball.rallyActive && world.ball.bounceCount > 0) {
        const halfY = world.ball.bounceHalf === 1 ? MID_Y : COURT_T;
        const alpha = 0.05 + world.ball.bounceCount * 0.05;
        ctx.fillStyle = world.ball.bounceHalf === 1
          ? `rgba(255, 110, 110, ${alpha})`
          : `rgba(80, 185, 255, ${alpha})`;
        ctx.fillRect(COURT_L, halfY, COURT_W, COURT_H / 2);
      }

      // Draw expanding water ripples on the court surface
      world.ripples.forEach((rp) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = rp.lineWidth;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();

      // Draw Top & Bottom Black-and-White Checkered Goal / Net Bands
      this.drawCheckeredBand(ctx, COURT_L - RAIL_W, COURT_T - BAND_H, COURT_W + RAIL_W * 2, BAND_H, 2, world.flashBand);
      this.drawCheckeredBand(ctx, COURT_L - RAIL_W, COURT_B, COURT_W + RAIL_W * 2, BAND_H, 1, world.flashBand);

      // Score flash stars over the scored-on band
      world.stars.forEach((st) => {
        const progress = 1 - st.life / st.maxLife;
        const scale = Math.sin(progress * Math.PI);
        if (scale > 0.05) {
          drawFourPointStar(ctx, st.x, st.y, st.size * (0.4 + scale * 0.85), '#ffffff');
        }
      });
    }

    drawCheckeredBand(ctx, x, y, w, h, side, flashBand) {
      const cols = 14;
      const rows = 2;
      const cw = w / cols;
      const ch = h / rows;

      ctx.save();
      const radius = 5;
      drawRoundedRect(ctx, x, y, w, h, radius);
      ctx.clip();

      const isFlashing = flashBand.side === side && flashBand.timer > 0;
      const blink = isFlashing && Math.floor(flashBand.timer * 12) % 2 === 0;

      if (blink) {
        ctx.fillStyle = side === 2 ? '#ff6464' : '#4ab5ff';
        ctx.fillRect(x, y, w, h);
      } else {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const isLight = (r + c) % 2 === 0;
            ctx.fillStyle = isLight ? '#f7f9fc' : INK;
            ctx.fillRect(x + c * cw, y + r * ch, cw + 0.6, ch + 0.6);
          }
        }
      }

      // Crisp subtle inner team-colored accent stripe so each player's goal side is unmistakable
      const stripeH = 4;
      if (side === 2) {
        // Top band (P2 defends / P1 scores here)
        ctx.fillStyle = '#ff5454';
        ctx.fillRect(x, y + h - stripeH, w, stripeH);
      } else {
        // Bottom band (P1 defends / P2 scores here)
        ctx.fillStyle = '#289eff';
        ctx.fillRect(x, y, w, stripeH);
      }

      ctx.restore();

      // Thick black border around band
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, x, y, w, h, 5);
      ctx.stroke();
    }

    drawPlayer(ctx, p, time) {
      const isP1 = p.id === 1;
      const ringColor = isP1 ? '#289eff' : '#ff5454';
      const ringHi = isP1 ? '#6dc2ff' : '#ff8c8c';
      const innerReady = p.orbCooldown <= 0;
      const innerColor = innerReady
        ? (isP1 ? '#36b5ff' : '#ff6b6b')
        : '#3c3e48';
      const bodyR = this.c.PLAYER_R;

      // Grounded shadow (stays on water, scales down slightly as player jumps)
      const shadowScale = Math.max(0.62, 1 - p.z * 0.0045);
      ctx.save();
      ctx.translate(p.x + 5 + p.z * 0.08, p.y + 7 + p.z * 0.06);
      ctx.scale(shadowScale, shadowScale);
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.arc(0, 0, bodyR + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Elevated character body (jumps vertically along screen Y)
      const renderY = p.y - p.z * 0.56;
      const speed = Math.hypot(p.vx, p.vy);
      const bob = speed > 18 && p.z <= 1 ? Math.sin(p.walkPhase * 2) * 1.8 : Math.sin(time * 3 + p.id) * 1.0;

      ctx.save();
      ctx.translate(p.x, renderY + bob);
      ctx.rotate(p.facing + Math.PI / 2); // local -Y faces ball
      ctx.scale(p.squashX, p.squashY);

      // Cute side flippers / hands that swing forward during Jump/Hit
      const swingReach = p.swingTimer > 0 ? Math.sin((p.swingTimer / 0.22) * Math.PI) * 14 : 0;
      const armWobble = speed > 20 ? Math.sin(p.walkPhase * 1.6) * 4 : 0;

      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * (bodyR - 2), -6 - swingReach + side * armWobble * 0.4);
        ctx.fillStyle = '#ffd23f';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.5, 11.5, side * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      // Outer rounded cartoon swim-ring body
      ctx.fillStyle = ringColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(0, 2, bodyR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White arcade float stripes on the sides
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 2, bodyR - 2.3, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillRect(-bodyR, -4, bodyR * 2, 10);
      // Glossy top arc highlight
      ctx.fillStyle = ringHi;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(-8, -10, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner hollow ring (glows with team color when orb/hit is ready, like video!)
      ctx.fillStyle = innerColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 4, bodyR * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (innerReady) {
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.arc(-3.5, 0.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Clearly visible round cartoon head leaning slightly toward the ball
      const headY = -bodyR * 0.68 - swingReach * 0.35;
      const headR = 17.5;

      // Little orange beak / bill facing forward (-Y)
      ctx.fillStyle = '#ff8c2b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-7, headY - headR + 5);
      ctx.lineTo(0, headY - headR - 10);
      ctx.lineTo(7, headY - headR + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Head circle
      ctx.fillStyle = '#ffd63f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.arc(0, headY, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Team-colored mini cap/headband stripe for extra distinct identity
      ctx.fillStyle = isP1 ? '#1e88e5' : '#e53935';
      ctx.beginPath();
      ctx.arc(0, headY + 2, headR - 3, 0.35 * Math.PI, 0.65 * Math.PI);
      ctx.fill();

      // Glossy head highlight
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.ellipse(-6, headY - 6, 4.5, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Crisp cute eyes
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-8.5, headY - 7.5, 3.3, 0, Math.PI * 2);
      ctx.arc(8.5, headY - 7.5, 3.3, 0, Math.PI * 2);
      ctx.fill();

      // Eye sparkles
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-9.3, headY - 8.6, 1.15, 0, Math.PI * 2);
      ctx.arc(7.7, headY - 8.6, 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawOrbs(ctx, orbs) {
      orbs.forEach((o) => {
        const color = o.owner === 1 ? '#29a6ff' : '#ff5252';
        const hi = o.owner === 1 ? '#a3dcff' : '#ffb0b0';
        const r = this.c.ORB_R;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.arc(o.x + 2, o.y + 4, r, 0, Math.PI * 2);
        ctx.fill();

        // Main orb
        ctx.fillStyle = color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Shine
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.arc(o.x - 2.6, o.y - 2.6, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    drawBall(ctx, world) {
      const b = world.ball;
      const r = b.r * b.scale;

      // Grounded shadow directly on the pool surface
      const shadowScale = Math.max(0.54, b.scale * (1 - b.z * 0.0038));
      const shadowAlpha = Math.max(0.14, 0.32 - b.z * 0.0014);
      ctx.save();
      ctx.translate(b.x + 5 + b.z * 0.14, b.y + 7 + b.z * 0.10);
      ctx.scale(shadowScale, shadowScale * 0.88);
      ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Clear bounce-warning pips under ball shadow during active rally
      if (b.rallyActive && b.bounceCount > 0 && b.bounceCount < this.c.MAX_BOUNCES_BEFORE_POINT) {
        const count = b.bounceCount;
        const pipY = b.y + 30;
        for (let i = 0; i < count; i++) {
          const px = b.x + (i - (count - 1) / 2) * 12;
          ctx.fillStyle = count >= 2 ? '#ff5454' : '#ffe047';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, pipY, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Fast motion trail
      b.trail.forEach((tr, i) => {
        const frac = (i + 1) / b.trail.length;
        const ty = tr.y - tr.z * 0.56;
        ctx.save();
        ctx.globalAlpha = frac * 0.28;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tr.x, ty, tr.r * (0.45 + frac * 0.48), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Elevated beach ball render position & depth scale
      const renderY = b.y - b.z * 0.56;
      const depthScale = 1 + b.z * 0.0028;
      const drawR = r * depthScale;

      ctx.save();
      ctx.translate(b.x, renderY);
      ctx.rotate(b.angle);

      // Clip to circle for crisp curved beach ball panels
      ctx.beginPath();
      ctx.arc(0, 0, drawR, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();

      const panels = ['#ffffff', '#ff5b57', '#ffd636', '#ffffff', '#3ab5ff', '#ff9d3b'];
      for (let i = 0; i < 6; i++) {
        const a0 = (i * Math.PI) / 3;
        const a1 = a0 + Math.PI / 3;
        ctx.fillStyle = panels[i];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, drawR + 2, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      // Curved seam lines matching classic cartoon beach ball
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 2.8 * b.scale);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * drawR, Math.sin(a) * drawR);
        ctx.stroke();
      }

      // Subtle inner crescent shading for spherical volume
      const shadeGrad = ctx.createRadialGradient(-drawR * 0.3, -drawR * 0.35, drawR * 0.1, 0, 0, drawR);
      shadeGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
      shadeGrad.addColorStop(0.65, 'rgba(255,255,255,0)');
      shadeGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(-drawR, -drawR, drawR * 2, drawR * 2);

      // Center white button cap
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 2.8 * b.scale);
      ctx.beginPath();
      ctx.arc(0, 0, drawR * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Thick outer cartoon outline
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2.6, 4.4 * b.scale);
      ctx.beginPath();
      ctx.arc(0, 0, drawR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      // Non-rotating glossy highlight dot on top-left
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(b.x - drawR * 0.32, renderY - drawR * 0.34, drawR * 0.2, drawR * 0.11, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawParticles(ctx, particles) {
      particles.forEach((pt) => {
        const alpha = Math.max(0, Math.min(1, pt.life / 0.3));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        if (pt.outline && pt.size >= 3.2) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    drawPopups(ctx, popups) {
      popups.forEach((pop) => {
        const alpha = Math.max(0, Math.min(1, pop.life / 0.45));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '900 30px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = INK;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      });
    }

    render(world) {
      const ctx = this.ctx;
      const { WORLD_W, WORLD_H } = this.c;

      ctx.save();
      ctx.scale(this.viewScale, this.viewScale);

      // Micro screen shake on big spikes & scores
      if (world.shakeTimer > 0) {
        const mag = world.shakeMag * (world.shakeTimer / 0.15);
        const sx = (Math.random() - 0.5) * 2 * mag;
        const sy = (Math.random() - 0.5) * 2 * mag;
        ctx.translate(sx, sy);
      }

      // Draw cached lush grass environment + bushes + trunks
      ctx.drawImage(this.bgCanvas, 0, 0, WORLD_W, WORLD_H);

      // Draw pool court, reflections, ripples, and checkered goal bands
      this.drawCourt(ctx, world);

      // Draw splash orbs
      this.drawOrbs(ctx, world.orbs);

      // Depth-sort players and ball slightly by visual height so jumping feels natural
      const p1 = world.players[1];
      const p2 = world.players[2];

      this.drawPlayer(ctx, p2, world.time);
      this.drawBall(ctx, world);
      this.drawPlayer(ctx, p1, world.time);

      // Hit sparks & score popups on top
      this.drawParticles(ctx, world.particles);
      this.drawPopups(ctx, world.popups);

      ctx.restore();
    }
  }

  window.GameRenderer = GameRenderer;
})();
