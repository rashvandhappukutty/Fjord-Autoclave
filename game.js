(() => {
  "use strict";

  const GAME_META = {
    title: "G1491 – Fjord Autoclave",
    id: "G1491",
    logicalWidth: 1280,
    logicalHeight: 720,
    totalCores: 5,
  };

  const canvas = document.getElementById("game-canvas");
  const stage = document.getElementById("canvas-stage");
  const ctx = canvas.getContext("2d");

  const hudLevel = document.getElementById("hud-level");
  const hudScore = document.getElementById("hud-score");
  const hudCores = document.getElementById("hud-cores");
  const hudIntegrity = document.getElementById("hud-integrity");
  const hudState = document.getElementById("hud-state");

  const menuOverlay = document.getElementById("menu-overlay");
  const instructionsOverlay = document.getElementById("instructions-overlay");
  const btnStart = document.getElementById("btn-start");
  const btnInstructions = document.getElementById("btn-instructions");
  const btnBackMenu = document.getElementById("btn-back-menu");

  const keys = new Set();
  const pointer = { active: false, x: 0, y: 0 };

  const state = {
    mode: "title", // "title" | "instructions" | "playing" | "paused" | "levelComplete" | "won" | "lost"
    level: 1,
    score: 0,
    lastTime: 0,
    elapsed: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    player: null,
    cores: [],
    hazards: [],
    particles: [],
    popups: [],
    autoclave: { x: 1145, y: 360, radius: 42 },
    snowflakes: [],
  };

  function createPlayer() {
    return {
      x: 96,
      y: GAME_META.logicalHeight / 2,
      radius: 14,
      speed: 235,
      vx: 0,
      vy: 0,
      integrity: 100,
      coresCollected: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      facingX: 1,
      facingY: 0,
    };
  }

  function createCores(level = 1) {
    const positions =
      level === 1
        ? [
            { x: 320, y: 160 },
            { x: 520, y: 545 },
            { x: 695, y: 220 },
            { x: 880, y: 520 },
            { x: 985, y: 175 },
          ]
        : [
            { x: 300, y: 560 },
            { x: 470, y: 150 },
            { x: 650, y: 575 },
            { x: 830, y: 160 },
            { x: 1005, y: 540 },
          ];
    return positions.map((pos, idx) => ({
      id: idx + 1,
      x: pos.x,
      y: pos.y,
      radius: 11,
      collected: false,
      pulse: idx * 0.9,
    }));
  }

  function createHazards(level = 1) {
    if (level === 1) {
      return [
        { x: 385, y: 360, vx: 0, vy: 160, radius: 22, minY: 100, maxY: 620 },
        { x: 605, y: 240, vx: 0, vy: -195, radius: 24, minY: 100, maxY: 620 },
        { x: 805, y: 450, vx: 0, vy: 210, radius: 22, minY: 100, maxY: 620 },
        { x: 1015, y: 360, vx: 140, vy: 0, radius: 20, minX: 895, maxX: 1080 },
      ];
    }
    return [
      { x: 360, y: 200, vx: 0, vy: 230, radius: 22, minY: 95, maxY: 625 },
      { x: 545, y: 500, vx: 0, vy: -250, radius: 24, minY: 95, maxY: 625 },
      { x: 730, y: 220, vx: 0, vy: 265, radius: 24, minY: 95, maxY: 625 },
      { x: 915, y: 480, vx: 0, vy: -250, radius: 22, minY: 95, maxY: 625 },
      { x: 1020, y: 360, vx: 185, vy: 0, radius: 20, minX: 880, maxX: 1085 },
    ];
  }

  function createSnowflakes() {
    const flakes = [];
    for (let i = 0; i < 48; i++) {
      flakes.push({
        x: Math.random() * GAME_META.logicalWidth,
        y: Math.random() * GAME_META.logicalHeight,
        r: 1 + Math.random() * 2.2,
        vy: 18 + Math.random() * 28,
        vx: -10 + Math.random() * 20,
        alpha: 0.25 + Math.random() * 0.55,
      });
    }
    return flakes;
  }

  function resetWorld(level = 1) {
    state.level = level;
    if (level === 1) state.score = 0;
    state.player = createPlayer();
    state.cores = createCores(level);
    state.hazards = createHazards(level);
    state.particles = [];
    state.popups = [];
    state.snowflakes = createSnowflakes();
    state.elapsed = 0;
    syncHud();
  }

  function syncHud() {
    const p = state.player;
    if (hudLevel) hudLevel.textContent = `Level: ${state.level}/2`;
    if (hudScore) hudScore.textContent = `Score: ${state.score}`;
    hudCores.textContent = `Cores: ${p.coresCollected}/${GAME_META.totalCores}`;
    hudIntegrity.textContent = `Integrity: ${Math.max(0, Math.round(p.integrity))}%`;
    hudState.textContent = state.mode.toUpperCase();
  }

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    const scaleX = canvas.width / GAME_META.logicalWidth;
    const scaleY = canvas.height / GAME_META.logicalHeight;
    state.scale = Math.min(scaleX, scaleY);
    state.offsetX = (canvas.width - GAME_META.logicalWidth * state.scale) / 2;
    state.offsetY = (canvas.height - GAME_META.logicalHeight * state.scale) / 2;
  }

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function syncOverlays() {
    if (!menuOverlay || !instructionsOverlay) return;
    menuOverlay.classList.toggle("hidden", state.mode !== "title");
    instructionsOverlay.classList.toggle("hidden", state.mode !== "instructions");
  }

  function startOrRestart() {
    resetWorld();
    state.mode = "playing";
    syncHud();
    syncOverlays();
  }

  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);

    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      keys.add(code);

      if (code === "KeyR") {
        startOrRestart();
        return;
      }

      if ((code === "KeyP" || code === "Escape") && (state.mode === "playing" || state.mode === "paused")) {
        state.mode = state.mode === "playing" ? "paused" : "playing";
        syncHud();
        return;
      }

      if (state.mode === "levelComplete" && (code === "Enter" || code === "Space")) {
        resetWorld(2);
        state.mode = "playing";
        syncHud();
        return;
      }

      if ((state.mode === "won" || state.mode === "lost") && (code === "Enter" || code === "Space")) {
        startOrRestart();
        return;
      }

      if (state.mode === "playing" && code === "Space") {
        const p = state.player;
        if (p.dashCooldown <= 0 && p.dashTimer <= 0) {
          p.dashTimer = 0.16;
          p.dashCooldown = 0.75;
          spawnParticles(p.x, p.y, "#38bdf8", 10);
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      keys.delete(e.code);
    });

    canvas.addEventListener("pointerdown", (e) => {
      if (state.mode === "levelComplete") {
        resetWorld(2);
        state.mode = "playing";
        syncHud();
        return;
      }
      if (state.mode === "won" || state.mode === "lost") {
        startOrRestart();
        return;
      }
      if (state.mode !== "playing") return;
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / rect.width;
      pointer.active = true;
      pointer.x = (e.clientX * dpr - rect.left * dpr - state.offsetX) / state.scale;
      pointer.y = (e.clientY * dpr - rect.top * dpr - state.offsetY) / state.scale;
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!pointer.active || state.mode !== "playing") return;
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / rect.width;
      pointer.x = (e.clientX * dpr - rect.left * dpr - state.offsetX) / state.scale;
      pointer.y = (e.clientY * dpr - rect.top * dpr - state.offsetY) / state.scale;
    });

    window.addEventListener("pointerup", () => {
      pointer.active = false;
    });

    if (btnStart) {
      btnStart.addEventListener("click", startOrRestart);
    }
    if (btnInstructions) {
      btnInstructions.addEventListener("click", () => {
        state.mode = "instructions";
        syncHud();
        syncOverlays();
      });
    }
    if (btnBackMenu) {
      btnBackMenu.addEventListener("click", () => {
        state.mode = "title";
        syncHud();
        syncOverlays();
      });
    }
  }

  function updatePlayer(dt) {
    const p = state.player;
    let dx = 0;
    let dy = 0;

    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;

    if (dx === 0 && dy === 0 && pointer.active) {
      const pdx = pointer.x - p.x;
      const pdy = pointer.y - p.y;
      if (Math.hypot(pdx, pdy) > 8) {
        dx = pdx;
        dy = pdy;
      }
    }

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      p.facingX = dx;
      p.facingY = dy;
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.facingX * p.speed * 2.6;
      p.vy = p.facingY * p.speed * 2.6;
    } else {
      p.vx = dx * p.speed;
      p.vy = dy * p.speed;
    }

    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Subtle Arctic current drift in the central fjord channel
    if (p.x > 240 && p.x < 1030 && p.dashTimer <= 0) {
      p.y += Math.sin(state.elapsed * 1.6) * 26 * dt;
    }

    const pad = 36;
    p.x = Math.max(pad, Math.min(GAME_META.logicalWidth - pad, p.x));
    p.y = Math.max(pad, Math.min(GAME_META.logicalHeight - pad, p.y));
  }

  function updateWorld(dt) {
    const p = state.player;

    for (const core of state.cores) {
      core.pulse += dt * 3;
      if (!core.collected) {
        const dist = Math.hypot(p.x - core.x, p.y - core.y);
        if (dist < p.radius + core.radius + 4) {
          core.collected = true;
          p.coresCollected += 1;
          state.score += 100 * state.level;
          spawnParticles(core.x, core.y, "#f59e0b", 16);
          state.popups.push({ x: core.x, y: core.y - 10, text: "+1 CORE", life: 0.9, color: "#fde68a" });
          syncHud();
        }
      }
    }

    for (const h of state.hazards) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;

      if (h.minY !== undefined && (h.y < h.minY || h.y > h.maxY)) {
        h.vy *= -1;
        h.y = Math.max(h.minY, Math.min(h.maxY, h.y));
      }
      if (h.minX !== undefined && (h.x < h.minX || h.x > h.maxX)) {
        h.vx *= -1;
        h.x = Math.max(h.minX, Math.min(h.maxX, h.x));
      }

      if (p.invulnTimer <= 0 && p.dashTimer <= 0) {
        const dist = Math.hypot(p.x - h.x, p.y - h.y);
        if (dist < p.radius + h.radius) {
          p.integrity -= 25;
          p.invulnTimer = 0.9;
          const kx = dist > 0 ? (p.x - h.x) / dist : -1;
          const ky = dist > 0 ? (p.y - h.y) / dist : 0;
          p.x += kx * 26;
          p.y += ky * 26;
          spawnParticles(p.x, p.y, "#ef4444", 18);
          state.popups.push({ x: p.x, y: p.y - 12, text: "-25% SUIT", life: 0.9, color: "#fca5a5" });
          syncHud();
          if (p.integrity <= 0) {
            state.mode = "lost";
            syncHud();
          }
        }
      }
    }

    if (p.coresCollected >= GAME_META.totalCores) {
      const ac = state.autoclave;
      const dist = Math.hypot(p.x - ac.x, p.y - ac.y);
      if (dist < p.radius + ac.radius) {
        state.score += Math.round(p.integrity * 2);
        if (state.level === 1) {
          state.mode = "levelComplete";
        } else {
          state.mode = "won";
        }
        spawnParticles(ac.x, ac.y, "#38bdf8", 28);
        syncHud();
      }
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y -= 28 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    for (const s of state.snowflakes) {
      s.x += (s.vx + Math.sin(state.elapsed + s.y * 0.02) * 8) * dt;
      s.y += s.vy * dt;
      if (s.y > GAME_META.logicalHeight) {
        s.y = -4;
        s.x = Math.random() * GAME_META.logicalWidth;
      }
      if (s.x < 0) s.x += GAME_META.logicalWidth;
      if (s.x > GAME_META.logicalWidth) s.x -= GAME_META.logicalWidth;
    }
  }

  function update(dt) {
    state.elapsed += dt;
    updateParticles(dt);

    if (state.mode !== "playing") return;
    updatePlayer(dt);
    updateWorld(dt);
  }

  function drawMountainRange(peaks, baseColor, snowColor, ridgeColor) {
    const h = GAME_META.logicalHeight;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (const [px, py] of peaks) {
      ctx.lineTo(px, py);
    }
    ctx.lineTo(GAME_META.logicalWidth, h);
    ctx.closePath();
    ctx.fillStyle = baseColor;
    ctx.fill();

    // Snow caps & sunlit ridges
    for (let i = 1; i < peaks.length - 1; i += 2) {
      const [x, y] = peaks[i];
      const [lx, ly] = peaks[i - 1];
      const [rx, ry] = peaks[i + 1];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (lx - x) * 0.35, y + (ly - y) * 0.35);
      ctx.lineTo(x + 6, y + 18);
      ctx.lineTo(x + (rx - x) * 0.32, y + (ry - y) * 0.32);
      ctx.closePath();
      ctx.fillStyle = snowColor;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rx - x) * 0.45, y + (ry - y) * 0.45);
      ctx.strokeStyle = ridgeColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawGlacierPlatform(x, y, w, h, bobOffset) {
    const bob = Math.sin(state.elapsed * 1.4 + bobOffset) * 2.2;
    const py = y + bob;

    // Submerged ice shadow
    ctx.fillStyle = "rgba(14, 116, 144, 0.32)";
    ctx.beginPath();
    ctx.roundRect(x + 4, py + h - 4, w - 4, 10, 4);
    ctx.fill();

    // Ice slab body
    const slabGrad = ctx.createLinearGradient(x, py, x, py + h);
    slabGrad.addColorStop(0, "#f0f9ff");
    slabGrad.addColorStop(0.65, "#bae6fd");
    slabGrad.addColorStop(1, "#7dd3fc");
    ctx.fillStyle = slabGrad;
    ctx.beginPath();
    ctx.roundRect(x, py, w, h, 8);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle ice fracture lines
    ctx.strokeStyle = "rgba(14, 116, 144, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 14, py + 12);
    ctx.lineTo(x + w * 0.42, py + h * 0.38);
    ctx.lineTo(x + w * 0.35, py + h * 0.65);
    ctx.stroke();
  }

  function drawIndustrialStation(x, y, label) {
    ctx.save();
    // Base pad
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 28, y - 20, 56, 40, 6);
    ctx.fill();
    ctx.stroke();

    // Pipes
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 22, y - 20);
    ctx.lineTo(x - 22, y - 34);
    ctx.lineTo(x + 12, y - 34);
    ctx.stroke();

    // Pressure gauge
    ctx.beginPath();
    ctx.arc(x, y - 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x, y + 15);
    ctx.restore();
  }

  function drawBackground() {
    const w = GAME_META.logicalWidth;
    const h = GAME_META.logicalHeight;

    // Arctic sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, "#0b253c");
    skyGrad.addColorStop(0.45, "#164e63");
    skyGrad.addColorStop(1, "#082f49");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Atmospheric aurora / polar glow
    const aurora = ctx.createRadialGradient(w * 0.65, 60, 20, w * 0.65, 60, 380);
    aurora.addColorStop(0, "rgba(125, 211, 252, 0.24)");
    aurora.addColorStop(0.5, "rgba(56, 189, 248, 0.10)");
    aurora.addColorStop(1, "rgba(8, 47, 73, 0)");
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, w, h * 0.65);

    // Distant snow-covered fjord mountains
    drawMountainRange(
      [
        [0, 280], [125, 155], [260, 235], [415, 122], [575, 224],
        [725, 136], [885, 215], [1050, 118], [1200, 205], [1280, 175],
      ],
      "#1e3a5f",
      "#e0f2fe",
      "rgba(255, 255, 255, 0.35)"
    );

    // Mid-ground fjord cliffs
    drawMountainRange(
      [
        [0, 340], [95, 240], [220, 305], [360, 210], [505, 300],
        [655, 220], [815, 310], [975, 202], [1135, 285], [1280, 245],
      ],
      "#16324f",
      "#bae6fd",
      "rgba(186, 230, 253, 0.3)"
    );

    // Narrow icy water channels
    const waterGrad = ctx.createLinearGradient(0, 110, 0, h);
    waterGrad.addColorStop(0, "#0c4a6e");
    waterGrad.addColorStop(0.5, "#075985");
    waterGrad.addColorStop(1, "#082f49");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 115, w, h - 115);

    // Animated water shimmer lines
    ctx.strokeStyle = "rgba(186, 230, 253, 0.16)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      const ry = 140 + i * 32;
      const rx = ((i * 157 + state.elapsed * 26) % (w + 140)) - 70;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 58, ry);
      ctx.stroke();
    }

    // Frozen shore / ice shelves (left & right)
    const iceShelfGrad = ctx.createLinearGradient(0, 88, 0, h);
    iceShelfGrad.addColorStop(0, "#f0f9ff");
    iceShelfGrad.addColorStop(1, "#bae6fd");
    ctx.fillStyle = iceShelfGrad;
    ctx.beginPath();
    ctx.roundRect(18, 88, 195, h - 124, 14);
    ctx.roundRect(1055, 88, 207, h - 124, 14);
    ctx.fill();

    // Floating glacier platforms across the narrow channels
    drawGlacierPlatform(255, 118, 155, 112, 0.2);
    drawGlacierPlatform(285, 300, 150, 120, 1.4);
    drawGlacierPlatform(455, 480, 165, 125, 2.1);
    drawGlacierPlatform(605, 155, 165, 120, 0.8);
    drawGlacierPlatform(725, 340, 160, 125, 2.9);
    drawGlacierPlatform(820, 460, 155, 120, 1.7);
    drawGlacierPlatform(900, 120, 145, 115, 3.4);

    // Secondary industrial autoclave relay stations
    drawIndustrialStation(115, 168, "RELAY A-1");
    drawIndustrialStation(115, 552, "RELAY B-2");

    // Subtle atmospheric mist over the fjord
    const mist = ctx.createLinearGradient(0, h - 90, 0, h);
    mist.addColorStop(0, "rgba(224, 242, 254, 0)");
    mist.addColorStop(1, "rgba(224, 242, 254, 0.14)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, h - 90, w, 90);

    // Chamber border
    ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 36);
  }

  function drawAutoclave() {
    const ac = state.autoclave;
    const unlocked = state.player.coresCollected >= GAME_META.totalCores;

    ctx.save();
    if (unlocked) {
      const pulseR = ac.radius + 8 + Math.sin(state.elapsed * 5) * 5;
      ctx.beginPath();
      ctx.arc(ac.x, ac.y, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(ac.x, ac.y, ac.radius, 0, Math.PI * 2);
    ctx.fillStyle = unlocked ? "rgba(56, 189, 248, 0.22)" : "rgba(100, 116, 139, 0.18)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = unlocked ? "#38bdf8" : "#475569";
    ctx.stroke();

    ctx.fillStyle = unlocked ? "#e0f2fe" : "#94a3b8";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(unlocked ? "AUTOCLAVE READY" : "AUTOCLAVE", ac.x, ac.y + 4);
    ctx.restore();
  }

  function drawCores() {
    for (const core of state.cores) {
      if (core.collected) continue;
      const glow = 3 + Math.sin(core.pulse) * 2;
      ctx.beginPath();
      ctx.arc(core.x, core.y, core.radius + glow, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245, 158, 11, 0.18)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(core.x, core.y, core.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#f59e0b";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fef3c7";
      ctx.stroke();
    }
  }

  function drawHazards() {
    for (const h of state.hazards) {
      const warnR = h.radius + 5 + Math.sin(state.elapsed * 6) * 2;
      ctx.beginPath();
      ctx.arc(h.x, h.y, warnR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#ef4444";
      ctx.stroke();
    }
  }

  function drawPlayer() {
    const p = state.player;
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) return;

    ctx.save();
    ctx.translate(p.x, p.y);
    const angle = Math.atan2(p.facingY, p.facingX);
    ctx.rotate(angle);

    // Dash aura
    if (p.dashTimer > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(125, 211, 252, 0.3)";
      ctx.fill();
    }

    // Suit chassis
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.dashTimer > 0 ? "#7dd3fc" : "#0284c7";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#f0f9ff";
    ctx.stroke();

    // Directional visor
    ctx.beginPath();
    ctx.arc(4, 0, 6, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fillStyle = "#fde68a";
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y -= 28 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    for (const s of state.snowflakes) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = "#f0f9ff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawOverlay() {
    if (state.mode === "playing" || state.mode === "title" || state.mode === "instructions") return;

    const w = GAME_META.logicalWidth;
    const h = GAME_META.logicalHeight;

    ctx.fillStyle = "rgba(7, 17, 26, 0.76)";
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.fillStyle = "#e2eef7";
    ctx.font = "700 36px system-ui, sans-serif";

    let heading = "EXPEDITION PAUSED";
    let sub = "Press P or ESC to resume.";
    let prompt = "Press R to Restart";

    if (state.mode === "levelComplete") {
      heading = "LEVEL 1 COMPLETE";
      sub = `Outer Fjord crossed! Current Score: ${state.score}`;
      prompt = "Press SPACE, ENTER, or Click for Level 2";
    } else if (state.mode === "won") {
      heading = "AUTOCLAVE STABILIZED";
      sub = `All thermal cores delivered! Final Score: ${state.score}`;
      prompt = "Press SPACE, ENTER, or Click to Play Again";
    } else if (state.mode === "lost") {
      heading = "SUIT INTEGRITY LOST";
      sub = `Thermal vents breached your suit. Final Score: ${state.score}`;
      prompt = "Press SPACE, ENTER, or Click to Retry";
    }

    ctx.fillText(heading, w / 2, h / 2 - 26);
    ctx.fillStyle = "#8aa4ba";
    ctx.font = "400 18px system-ui, sans-serif";
    ctx.fillText(sub, w / 2, h / 2 + 12);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText(prompt, w / 2, h / 2 + 54);
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#040a10";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(state.scale, 0, 0, state.scale, state.offsetX, state.offsetY);

    drawBackground();
    drawAutoclave();
    drawCores();
    drawHazards();
    drawPlayer();
    drawParticles();
    drawOverlay();
  }

  function gameLoop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.05);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  function initGame() {
    resetWorld();
    resizeCanvas();
    bindEvents();
    requestAnimationFrame(gameLoop);
  }

  initGame();
})();
