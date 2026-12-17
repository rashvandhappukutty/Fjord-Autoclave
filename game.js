(() => {
  "use strict";

  const GAME_META = {
    title: "Fjord Autoclave",
    id: "G1491",
    logicalWidth: 960,
    logicalHeight: 540,
    totalCores: 5,
  };

  const canvas = document.getElementById("game-canvas");
  const stage = document.getElementById("canvas-stage");
  const ctx = canvas.getContext("2d");

  const hudCores = document.getElementById("hud-cores");
  const hudIntegrity = document.getElementById("hud-integrity");
  const hudState = document.getElementById("hud-state");

  const keys = new Set();

  const state = {
    mode: "title", // "title" | "playing" | "won" | "lost"
    lastTime: 0,
    elapsed: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    player: null,
    cores: [],
    hazards: [],
    particles: [],
    autoclave: { x: 860, y: 270, radius: 34 },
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

  function createCores() {
    const positions = [
      { x: 240, y: 120 },
      { x: 390, y: 410 },
      { x: 520, y: 165 },
      { x: 660, y: 390 },
      { x: 740, y: 130 },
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

  function createHazards() {
    return [
      { x: 290, y: 270, vx: 0, vy: 130, radius: 18, minY: 75, maxY: 465 },
      { x: 455, y: 180, vx: 0, vy: -155, radius: 20, minY: 75, maxY: 465 },
      { x: 605, y: 340, vx: 0, vy: 170, radius: 18, minY: 75, maxY: 465 },
      { x: 760, y: 270, vx: 110, vy: 0, radius: 16, minX: 670, maxX: 810 },
    ];
  }

  function resetWorld() {
    state.player = createPlayer();
    state.cores = createCores();
    state.hazards = createHazards();
    state.particles = [];
    state.elapsed = 0;
    syncHud();
  }

  function syncHud() {
    const p = state.player;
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

  function startOrRestart() {
    resetWorld();
    state.mode = "playing";
    syncHud();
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

      if (state.mode !== "playing" && (code === "Enter" || code === "Space")) {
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

    canvas.addEventListener("click", () => {
      if (state.mode !== "playing") {
        startOrRestart();
      }
    });
  }

  function updatePlayer(dt) {
    const p = state.player;
    let dx = 0;
    let dy = 0;

    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;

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

    const pad = 32;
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
          spawnParticles(core.x, core.y, "#f59e0b", 16);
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
          spawnParticles(p.x, p.y, "#ef4444", 18);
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
        state.mode = "won";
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
  }

  function update(dt) {
    state.elapsed += dt;
    updateParticles(dt);

    if (state.mode !== "playing") return;
    updatePlayer(dt);
    updateWorld(dt);
  }

  function drawBackground() {
    const w = GAME_META.logicalWidth;
    const h = GAME_META.logicalHeight;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0b1c2c");
    grad.addColorStop(1, "#07111a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle fjord grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Chamber border
    ctx.strokeStyle = "#24415c";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
  }

  function drawAutoclave() {
    const ac = state.autoclave;
    const unlocked = state.player.coresCollected >= GAME_META.totalCores;

    ctx.save();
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
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#ef4444";
      ctx.stroke();
    }
  }

  function drawPlayer() {
    const p = state.player;
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) return;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.dashTimer > 0 ? "#7dd3fc" : "#38bdf8";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#f0f9ff";
    ctx.stroke();
  }

  function drawParticles() {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawOverlay() {
    if (state.mode === "playing") return;

    const w = GAME_META.logicalWidth;
    const h = GAME_META.logicalHeight;

    ctx.fillStyle = "rgba(7, 17, 26, 0.72)";
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.fillStyle = "#e2eef7";
    ctx.font = "700 34px system-ui, sans-serif";

    let heading = "FJORD AUTOCLAVE";
    let sub = "Collect all 5 Thermal Cores and reach the Autoclave.";
    if (state.mode === "won") {
      heading = "AUTOCLAVE STABILIZED";
      sub = "All thermal cores delivered. Facility pressure nominal.";
    } else if (state.mode === "lost") {
      heading = "SUIT INTEGRITY LOST";
      sub = "Thermal vents breached your suit.";
    }

    ctx.fillText(heading, w / 2, h / 2 - 22);
    ctx.fillStyle = "#8aa4ba";
    ctx.font = "400 16px system-ui, sans-serif";
    ctx.fillText(sub, w / 2, h / 2 + 12);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText("Press SPACE, ENTER, or Click to Start", w / 2, h / 2 + 52);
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
