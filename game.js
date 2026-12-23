(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreVal");
  const timerEl = document.getElementById("timerVal");
  const distEl = document.getElementById("distVal");
  const leadEl = document.getElementById("leadVal");
  const roundBadgeEl = document.getElementById("roundBadge");
  const lvl1Btn = document.getElementById("lvl1Btn");
  const lvl2Btn = document.getElementById("lvl2Btn");
  const lvl3Btn = document.getElementById("lvl3Btn");
  const lvl4Btn = document.getElementById("lvl4Btn");
  const lvl5Btn = document.getElementById("lvl5Btn");
  const j1Btn = document.getElementById("j1Btn");
  const j2Btn = document.getElementById("j2Btn");
  const j3Btn = document.getElementById("j3Btn");
  const j4Btn = document.getElementById("j4Btn");
  const boostBtn = document.getElementById("boostBtn");
  const continueBtn = document.getElementById("continueBtn");
  const retryBtn = document.getElementById("retryBtn");
  const restartBtn = document.getElementById("restartBtn");

  const W = canvas.width;
  const H = canvas.height;
  const FINISH_X = 875;

  // Game state
  let score = 0;
  let level = 1;
  let unlockedLevel = 1;
  let timer = 0;
  let raceState = "running"; // "running" | "decision" | "finished"
  let activeDecisionIndex = null;
  let winner = null; // "blue" | "red" | "tie"
  let lastTime = performance.now();

  const stars = Array.from({ length: 45 }, (_, i) => ({
    x: (i * 97 + 23) % W,
    y: (i * 53 + 17) % 140,
    r: (i % 2) + 1
  }));

  const levelJunctionConfigs = {
    1: [
      { id: 1, x: 205, y: 185, mergeX: 435, shortPts: [{ x: 270, y: 130 }, { x: 370, y: 130 }], longPts: [{ x: 245, y: 275 }, { x: 395, y: 275 }] },
      { id: 2, x: 525, y: 185, mergeX: 755, shortPts: [{ x: 590, y: 130 }, { x: 690, y: 130 }], longPts: [{ x: 565, y: 275 }, { x: 715, y: 275 }] }
    ],
    2: [
      { id: 1, x: 140, y: 185, mergeX: 310, shortPts: [{ x: 185, y: 135 }, { x: 265, y: 135 }], longPts: [{ x: 170, y: 265 }, { x: 280, y: 265 }] },
      { id: 2, x: 375, y: 185, mergeX: 545, shortPts: [{ x: 420, y: 135 }, { x: 500, y: 135 }], longPts: [{ x: 405, y: 265 }, { x: 515, y: 265 }] },
      { id: 3, x: 610, y: 185, mergeX: 780, shortPts: [{ x: 655, y: 135 }, { x: 735, y: 135 }], longPts: [{ x: 640, y: 265 }, { x: 750, y: 265 }] }
    ],
    3: [
      { id: 1, x: 140, y: 185, mergeX: 310, shortPts: [{ x: 185, y: 135 }, { x: 265, y: 135 }], longPts: [{ x: 170, y: 265 }, { x: 280, y: 265 }] },
      { id: 2, x: 375, y: 185, mergeX: 545, shortPts: [{ x: 420, y: 135 }, { x: 500, y: 135 }], longPts: [{ x: 405, y: 265 }, { x: 515, y: 265 }] },
      { id: 3, x: 610, y: 185, mergeX: 780, shortPts: [{ x: 655, y: 135 }, { x: 735, y: 135 }], longPts: [{ x: 640, y: 265 }, { x: 750, y: 265 }] }
    ],
    4: [
      { id: 1, x: 115, y: 185, mergeX: 255, shortPts: [{ x: 150, y: 135 }, { x: 220, y: 135 }], longPts: [{ x: 140, y: 260 }, { x: 230, y: 260 }] },
      { id: 2, x: 295, y: 185, mergeX: 435, shortPts: [{ x: 330, y: 135 }, { x: 400, y: 135 }], longPts: [{ x: 320, y: 260 }, { x: 410, y: 260 }] },
      { id: 3, x: 475, y: 185, mergeX: 615, shortPts: [{ x: 510, y: 135 }, { x: 580, y: 135 }], longPts: [{ x: 500, y: 260 }, { x: 590, y: 260 }] },
      { id: 4, x: 655, y: 185, mergeX: 795, shortPts: [{ x: 690, y: 135 }, { x: 760, y: 135 }], longPts: [{ x: 680, y: 260 }, { x: 770, y: 260 }] }
    ],
    5: [
      { id: 1, x: 115, y: 185, mergeX: 255, shortPts: [{ x: 150, y: 135 }, { x: 220, y: 135 }], longPts: [{ x: 140, y: 260 }, { x: 230, y: 260 }] },
      { id: 2, x: 295, y: 185, mergeX: 435, shortPts: [{ x: 330, y: 135 }, { x: 400, y: 135 }], longPts: [{ x: 320, y: 260 }, { x: 410, y: 260 }] },
      { id: 3, x: 475, y: 185, mergeX: 615, shortPts: [{ x: 510, y: 135 }, { x: 580, y: 135 }], longPts: [{ x: 500, y: 260 }, { x: 590, y: 260 }] },
      { id: 4, x: 655, y: 185, mergeX: 795, shortPts: [{ x: 690, y: 135 }, { x: 760, y: 135 }], longPts: [{ x: 680, y: 260 }, { x: 770, y: 260 }] }
    ]
  };

  let junctions = [];
  let maintenanceCarts = [];

  function initJunctionsForLevel(lvl) {
    junctions = levelJunctionConfigs[lvl].map((cfg, idx) => {
      const initialState = lvl >= 4 && idx === 1 ? "short" : "long";
      return {
        ...cfg,
        state: initialState,
        activeBranch: initialState,
        entered: false,
        locked: false,
        decided: false,
        rewarded: false
      };
    });

    if (lvl >= 3) {
      maintenanceCarts = [
        { junctionIndex: 0, phase: 0.0, speed: 0.85, x: junctions[0].shortPts[0].x, y: 135 },
        { junctionIndex: 2, phase: Math.PI, speed: 0.85, x: junctions[2].shortPts[0].x, y: 135 }
      ];
    } else {
      maintenanceCarts = [];
    }
  }

  const particles = [];

  const redTrackPoints = [
    { x: 60, y: 390 },
    { x: 240, y: 390 },
    { x: 380, y: 350 },
    { x: 560, y: 395 },
    { x: 730, y: 355 },
    { x: 875, y: 315 },
    { x: 915, y: 315 }
  ];

  function buildBluePath() {
    const pts = [{ x: 60, y: 185 }];
    for (const j of junctions) {
      pts.push({ x: j.x, y: j.y });
      const branch = j.activeBranch === "short" ? j.shortPts : j.longPts;
      pts.push(...branch, { x: j.mergeX, y: j.y });
    }
    pts.push({ x: 875, y: 255 }, { x: 915, y: 255 });
    return pts;
  }

  function computePathLengths(pts) {
    const segLengths = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dy = pts[i + 1].y - pts[i].y;
      const len = Math.hypot(dx, dy);
      segLengths.push(len);
      total += len;
    }
    return { segLengths, total };
  }

  function samplePath(pts, dist) {
    const { segLengths } = computePathLengths(pts);
    let remaining = Math.max(0, dist);
    for (let i = 0; i < segLengths.length; i++) {
      const len = segLengths[i];
      if (remaining <= len || i === segLengths.length - 1) {
        const t = len > 0 ? Math.min(1, remaining / len) : 0;
        const p1 = pts[i];
        const p2 = pts[i + 1];
        return {
          x: p1.x + (p2.x - p1.x) * t,
          y: p1.y + (p2.y - p1.y) * t,
          angle: Math.atan2(p2.y - p1.y, p2.x - p1.x)
        };
      }
      remaining -= len;
    }
    const last = pts[pts.length - 1];
    return { x: last.x, y: last.y, angle: 0 };
  }

  const blueTrain = {
    dist: 0,
    speed: 145,
    x: 60,
    y: 185,
    angle: 0,
    blocked: false,
    wasBlocked: false,
    boostAvailable: true,
    boostRemaining: 0,
    finished: false,
    finishTime: 0
  };

  const redTrain = {
    dist: 0,
    speed: 127,
    x: 60,
    y: 390,
    angle: 0,
    finished: false,
    finishTime: 0
  };

  function getNoseX(train) {
    return train.x + Math.cos(train.angle) * 20;
  }

  function getCartClearanceSeconds(cart) {
    const angle = (timer * cart.speed + cart.phase) % (Math.PI * 2);
    const remainingAngle = (Math.PI * 2 - angle) % (Math.PI * 2);
    return Math.max(0.1, remainingAngle / cart.speed);
  }

  function updateTelemetry() {
    const bluePts = buildBluePath();
    const blueTotal = computePathLengths(bluePts).total - 40;
    const redTotal = computePathLengths(redTrackPoints).total - 40;

    const blueRem = Math.max(0, blueTotal - blueTrain.dist);
    const redRem = Math.max(0, redTotal - redTrain.dist);

    distEl.textContent = `${Math.round(blueRem)}m`;

    const blueProj = blueRem / blueTrain.speed;
    const redProj = redRem / redTrain.speed;
    const lead = redProj - blueProj;
    leadEl.textContent = `${lead >= 0 ? "+" : ""}${lead.toFixed(2)}s`;
    leadEl.style.color = lead >= 0 ? "#4ade80" : "#f87171";
  }

  function updateUI() {
    j1Btn.textContent = `J1: ${junctions[0].state.toUpperCase()}`;
    j1Btn.style.background = junctions[0].state === "short" ? "#0284c7" : "#475569";

    j2Btn.textContent = `J2: ${junctions[1].state.toUpperCase()}`;
    j2Btn.style.background = junctions[1].state === "short" ? "#0284c7" : "#475569";

    if (junctions[2]) {
      j3Btn.style.display = "inline-block";
      j3Btn.textContent = `J3: ${junctions[2].state.toUpperCase()}`;
      j3Btn.style.background = junctions[2].state === "short" ? "#0284c7" : "#475569";
    } else {
      j3Btn.style.display = "none";
    }

    if (junctions[3]) {
      j4Btn.style.display = "inline-block";
      j4Btn.textContent = `J4: ${junctions[3].state.toUpperCase()}`;
      j4Btn.style.background = junctions[3].state === "short" ? "#0284c7" : "#475569";
    } else {
      j4Btn.style.display = "none";
    }

    const isDecision = raceState === "decision";
    continueBtn.style.display = level === 1 ? "inline-block" : "none";
    continueBtn.disabled = !isDecision;

    boostBtn.disabled = raceState !== "running" || !blueTrain.boostAvailable;
    boostBtn.textContent =
      blueTrain.boostRemaining > 0
        ? `BOOST ${blueTrain.boostRemaining.toFixed(1)}s`
        : blueTrain.boostAvailable
        ? "Boost: READY"
        : "Boost: USED";
    boostBtn.style.background =
      blueTrain.boostRemaining > 0 ? "#f59e0b" : blueTrain.boostAvailable ? "#3b82f6" : "#475569";

    lvl1Btn.style.background = level === 1 ? "#0284c7" : "#475569";
    lvl2Btn.disabled = unlockedLevel < 2;
    lvl2Btn.textContent = unlockedLevel >= 2 ? "L2" : "L2 🔒";
    lvl2Btn.style.background = level === 2 ? "#0284c7" : "#475569";
    lvl3Btn.disabled = unlockedLevel < 3;
    lvl3Btn.textContent = unlockedLevel >= 3 ? "L3" : "L3 🔒";
    lvl3Btn.style.background = level === 3 ? "#0284c7" : "#475569";
    lvl4Btn.disabled = unlockedLevel < 4;
    lvl4Btn.textContent = unlockedLevel >= 4 ? "L4" : "L4 🔒";
    lvl4Btn.style.background = level === 4 ? "#0284c7" : "#475569";
    lvl5Btn.disabled = unlockedLevel < 5;
    lvl5Btn.textContent = unlockedLevel >= 5 ? "L5" : "L5 🔒";
    lvl5Btn.style.background = level === 5 ? "#0284c7" : "#475569";

    roundBadgeEl.textContent = level === 5 ? "Level 5 (Night)" : `Level ${level}`;
  }

  function applyToggle(j) {
    j.state = j.state === "short" ? "long" : "short";
    if (!j.entered) {
      j.activeBranch = j.state;
    }
  }

  function toggleJunction(index) {
    if (raceState === "finished") return;
    const j = junctions[index];
    if (!j) return;
    applyToggle(j);

    if (level >= 4) {
      if (index === 1 && junctions[3]) applyToggle(junctions[3]);
      else if (index === 3 && junctions[1]) applyToggle(junctions[1]);
    }
    updateUI();
  }

  function activateBoost() {
    if (raceState !== "running" || !blueTrain.boostAvailable) return;
    blueTrain.boostAvailable = false;
    blueTrain.boostRemaining = 3.0;
    updateUI();
  }

  function continueFromDecision() {
    if (raceState !== "decision" || activeDecisionIndex === null) return;
    junctions[activeDecisionIndex].locked = true;
    junctions[activeDecisionIndex].decided = true;
    activeDecisionIndex = null;
    raceState = "running";
    updateUI();
  }

  function startLevel(targetLevel, fullReset = false) {
    if (fullReset) {
      score = 0;
      unlockedLevel = 1;
      level = 1;
    } else {
      level = targetLevel;
    }

    timer = 0;
    raceState = "running";
    activeDecisionIndex = null;
    winner = null;
    particles.length = 0;

    initJunctionsForLevel(level);

    blueTrain.dist = 0;
    blueTrain.x = 60;
    blueTrain.y = 185;
    blueTrain.angle = 0;
    blueTrain.blocked = false;
    blueTrain.wasBlocked = false;
    blueTrain.boostAvailable = true;
    blueTrain.boostRemaining = 0;
    blueTrain.finished = false;
    blueTrain.finishTime = 0;

    redTrain.dist = 0;
    redTrain.x = 60;
    redTrain.y = 390;
    redTrain.angle = 0;
    redTrain.finished = false;
    redTrain.finishTime = 0;
    redTrain.speed =
      level === 1 ? 127 : level === 2 ? 129 : level === 3 ? 131 : level === 4 ? 132 : 134;

    scoreEl.textContent = score;
    timerEl.textContent = "0.00s";
    updateTelemetry();
    updateUI();
  }

  function resetRace(fullReset = false) {
    if (fullReset) {
      startLevel(1, true);
    } else if (winner === "blue") {
      const nextLevel = Math.min(5, level + 1);
      if (unlockedLevel < nextLevel) unlockedLevel = nextLevel;
      startLevel(nextLevel, false);
    } else {
      startLevel(level, false);
    }
  }

  j1Btn.addEventListener("click", () => toggleJunction(0));
  j2Btn.addEventListener("click", () => toggleJunction(1));
  j3Btn.addEventListener("click", () => toggleJunction(2));
  j4Btn.addEventListener("click", () => toggleJunction(3));
  boostBtn.addEventListener("click", activateBoost);
  continueBtn.addEventListener("click", continueFromDecision);
  retryBtn.addEventListener("click", () => startLevel(level, false));
  restartBtn.addEventListener("click", () => resetRace(true));
  lvl1Btn.addEventListener("click", () => startLevel(1, false));
  lvl2Btn.addEventListener("click", () => {
    if (unlockedLevel >= 2) startLevel(2, false);
  });
  lvl3Btn.addEventListener("click", () => {
    if (unlockedLevel >= 3) startLevel(3, false);
  });
  lvl4Btn.addEventListener("click", () => {
    if (unlockedLevel >= 4) startLevel(4, false);
  });
  lvl5Btn.addEventListener("click", () => {
    if (unlockedLevel >= 5) startLevel(5, false);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "1") toggleJunction(0);
    else if (e.key === "2") toggleJunction(1);
    else if (e.key === "3" && junctions[2]) toggleJunction(2);
    else if (e.key === "4" && junctions[3]) toggleJunction(3);
    else if (e.key === "r" || e.key === "R") resetRace(true);
    else if ((e.key === " " || e.key === "Enter") && raceState === "decision") {
      e.preventDefault();
      continueFromDecision();
    } else if (e.key === " " && raceState === "running") {
      e.preventDefault();
      activateBoost();
    } else if ((e.key === " " || e.key === "Enter") && raceState === "finished") {
      e.preventDefault();
      resetRace(false);
    }
  });

  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    if (raceState === "finished") {
      resetRace(false);
      return;
    }

    for (let i = 0; i < junctions.length; i++) {
      const j = junctions[i];
      if (Math.hypot(mx - j.x, my - j.y) <= 34) {
        toggleJunction(i);
        return;
      }
    }

    if (raceState === "running") {
      activateBoost();
    }
  });

  function spawnSteam(x, y, color) {
    if (Math.random() > 0.35) return;
    particles.push({
      x: x + (Math.random() - 0.5) * 6,
      y: y - 8,
      vx: (Math.random() - 0.5) * 18 - 10,
      vy: -18 - Math.random() * 18,
      r: 3 + Math.random() * 4,
      alpha: 0.75,
      color
    });
  }

  function update(dt) {
    if (raceState === "running") {
      timer += dt;
      timerEl.textContent = `${timer.toFixed(2)}s`;

      for (const cart of maintenanceCarts) {
        const j = junctions[cart.junctionIndex];
        const t = 0.5 + 0.5 * Math.sin(timer * cart.speed + cart.phase);
        const pStart = j.shortPts[0];
        const pEnd = j.shortPts[1];
        cart.x = pStart.x + (pEnd.x - pStart.x) * t;
        cart.y = pStart.y + (pEnd.y - pStart.y) * t;
      }

      const bluePts = buildBluePath();

      if (!blueTrain.finished) {
        if (blueTrain.boostRemaining > 0) {
          blueTrain.boostRemaining = Math.max(0, blueTrain.boostRemaining - dt);
          updateUI();
        }
        const effectiveSpeed =
          blueTrain.boostRemaining > 0 ? blueTrain.speed * 1.4 : blueTrain.speed;
        const nextDist = blueTrain.dist + effectiveSpeed * dt;
        const nextPos = samplePath(bluePts, nextDist);
        const blockedByCart = maintenanceCarts.some(
          (cart) => Math.abs(nextPos.x - cart.x) < 28 && Math.abs(nextPos.y - cart.y) < 18
        );

        blueTrain.blocked = blockedByCart;
        if (blockedByCart) {
          blueTrain.wasBlocked = true;
        } else {
          blueTrain.dist = nextDist;
          blueTrain.x = nextPos.x;
          blueTrain.y = nextPos.y;
          blueTrain.angle = nextPos.angle;
          spawnSteam(blueTrain.x, blueTrain.y, "rgba(186, 230, 253, 0.8)");
        }

        for (let i = 0; i < junctions.length; i++) {
          const j = junctions[i];
          if (!j.entered && getNoseX(blueTrain) >= j.x) {
            j.entered = true;
            j.locked = true;
          }
          if (!j.rewarded && blueTrain.x >= j.mergeX) {
            j.rewarded = true;
            if (j.activeBranch === "short") {
              score += 100;
              scoreEl.textContent = score;
            }
          }
          if (level === 1 && !j.decided && blueTrain.x >= j.x - 4) {
            blueTrain.x = j.x - 4;
            raceState = "decision";
            activeDecisionIndex = i;
            updateUI();
            return;
          }
        }

        if (getNoseX(blueTrain) >= FINISH_X) {
          blueTrain.finished = true;
          blueTrain.finishTime = timer;
        }
      }

      if (!redTrain.finished) {
        redTrain.dist += redTrain.speed * dt;
        const pos = samplePath(redTrackPoints, redTrain.dist);
        redTrain.x = pos.x;
        redTrain.y = pos.y;
        redTrain.angle = pos.angle;
        spawnSteam(redTrain.x, redTrain.y, "rgba(254, 202, 202, 0.8)");

        if (getNoseX(redTrain) >= FINISH_X) {
          redTrain.finished = true;
          redTrain.finishTime = timer;
        }
      }

      updateTelemetry();

      if (blueTrain.finished || redTrain.finished) {
        raceState = "finished";
        if (blueTrain.finished && redTrain.finished) {
          if (Math.abs(blueTrain.finishTime - redTrain.finishTime) < 0.03) {
            winner = "tie";
          } else {
            winner = blueTrain.finishTime < redTrain.finishTime ? "blue" : "red";
          }
        } else if (blueTrain.finished) {
          winner = "blue";
        } else {
          winner = "red";
        }

        if (winner === "blue") {
          const nextLevel = Math.min(5, level + 1);
          if (unlockedLevel < nextLevel) unlockedLevel = nextLevel;
          const finishBonus = Math.max(50, Math.round(200 - timer * 15));
          const noDelayBonus = blueTrain.wasBlocked ? 0 : 150;
          score += finishBonus + noDelayBonus;
          scoreEl.textContent = score;
          updateUI();
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 4;
      p.alpha -= dt * 0.9;
      if (p.alpha <= 0) particles.splice(i, 1);
    }
  }

  function drawNightBackdrop() {
    if (level !== 5) return;
    ctx.save();
    ctx.fillStyle = "#060b18";
    ctx.fillRect(0, 0, W, H);

    for (const s of stars) {
      ctx.fillStyle = "rgba(226, 232, 240, 0.65)";
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    for (const j of junctions) {
      const grad = ctx.createRadialGradient(j.x, j.y, 4, j.x, j.y, 64);
      grad.addColorStop(0, "rgba(251, 191, 36, 0.16)");
      grad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(j.x, j.y, 64, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTrackPolyline(pts, color, width = 8, dashed = false) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (dashed) ctx.setLineDash([10, 10]);
    ctx.stroke();
    ctx.restore();
  }

  function drawSleepers(pts, color = "rgba(148, 163, 184, 0.25)") {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    const { total } = computePathLengths(pts);
    for (let d = 0; d < total; d += 18) {
      const p = samplePath(pts, d);
      const nx = -Math.sin(p.angle) * 8;
      const ny = Math.cos(p.angle) * 8;
      ctx.beginPath();
      ctx.moveTo(p.x - nx, p.y - ny);
      ctx.lineTo(p.x + nx, p.y + ny);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRailArrow(x, y, angle, color = "#e0f2fe") {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTracks() {
    for (const j of junctions) {
      const shortBranch = [{ x: j.x, y: j.y }, ...j.shortPts, { x: j.mergeX, y: j.y }];
      const longBranch = [{ x: j.x, y: j.y }, ...j.longPts, { x: j.mergeX, y: j.y }];
      drawTrackPolyline(shortBranch, "rgba(56, 189, 248, 0.2)", 6, true);
      drawTrackPolyline(longBranch, "rgba(56, 189, 248, 0.2)", 6, true);
    }

    const activeBlue = buildBluePath();
    drawSleepers(activeBlue);
    ctx.save();
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 16;
    drawTrackPolyline(activeBlue, "#0284c7", 11);
    ctx.restore();
    drawTrackPolyline(activeBlue, "#7dd3fc", 4);

    for (const j of junctions) {
      const branch = j.state === "short" ? j.shortPts : j.longPts;
      const midX = (branch[0].x + branch[1].x) / 2;
      const midY = (branch[0].y + branch[1].y) / 2;
      drawRailArrow(midX, midY, 0, "#e0f2fe");
    }

    drawSleepers(redTrackPoints);
    drawTrackPolyline(redTrackPoints, "#b91c1c", 10);
    drawTrackPolyline(redTrackPoints, "#f87171", 4);

    ctx.save();
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const j of junctions) {
      const midX = (j.x + j.mergeX) / 2;
      const topY = j.shortPts[0].y - 14;
      const botY = j.longPts[0].y + 20;
      ctx.fillStyle = j.state === "short" ? "#38bdf8" : "#64748b";
      ctx.fillText("SHORT", midX, topY);
      ctx.fillStyle = j.state === "long" ? "#38bdf8" : "#64748b";
      ctx.fillText("LONG", midX, botY);
    }
    ctx.restore();
  }

  function drawLinkedCable() {
    if (level < 4 || junctions.length < 4) return;
    const j2 = junctions[1];
    const j4 = junctions[3];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(j2.x, j2.y + 18);
    ctx.bezierCurveTo(j2.x, j2.y + 115, j4.x, j4.y + 115, j4.x, j4.y + 18);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.stroke();

    ctx.font = "700 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fbbf24";
    ctx.fillText("LINKED CABLE (J2 ↔ J4)", (j2.x + j4.x) / 2, j2.y + 102);
    ctx.restore();
  }

  function drawMaintenanceCarts() {
    const flashOn = Math.floor(performance.now() / 220) % 2 === 0;
    for (const cart of maintenanceCarts) {
      const j = junctions[cart.junctionIndex];
      const clearance = getCartClearanceSeconds(cart);
      const isPlannedDelay = !j.entered && j.state === "short";

      ctx.save();
      ctx.beginPath();
      ctx.arc(j.x, j.y - 26, 6, 0, Math.PI * 2);
      ctx.fillStyle = flashOn ? "#fbbf24" : "#78350f";
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isPlannedDelay ? "#f87171" : "#fbbf24";
      ctx.fillText(
        isPlannedDelay ? `DELAY RISK (${clearance.toFixed(1)}s)` : `CLEAR ${clearance.toFixed(1)}s`,
        j.x,
        j.y - 36
      );
      ctx.restore();

      ctx.save();
      ctx.translate(cart.x, cart.y);
      ctx.fillStyle = isPlannedDelay ? "#ef4444" : "#f59e0b";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -8, 24, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#78350f";
      ctx.fillRect(-6, -4, 12, 8);
      ctx.restore();

      ctx.save();
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isPlannedDelay ? "#fca5a5" : "#fbbf24";
      ctx.fillText(isPlannedDelay ? "DELAY!" : "CART", cart.x, cart.y - 13);
      ctx.restore();
    }
  }

  function drawFinishStripe() {
    const topY = 225;
    const height = 120;
    const sq = 10;
    ctx.save();
    for (let y = topY; y < topY + height; y += sq) {
      for (let c = 0; c < 2; c++) {
        const isWhite = ((Math.floor((y - topY) / sq) + c) % 2) === 0;
        ctx.fillStyle = isWhite ? "#f8fafc" : "#0f172a";
        ctx.fillRect(FINISH_X - sq + c * sq, y, sq, sq);
      }
    }
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.strokeRect(FINISH_X - sq, topY, sq * 2, height);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FINISH", FINISH_X, topY - 10);
    ctx.restore();
  }

  function drawJunctions() {
    const nextUnlocked = junctions.find((j) => !j.locked);

    junctions.forEach((j) => {
      if (nextUnlocked && nextUnlocked.id === j.id && raceState !== "finished") {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
        ctx.save();
        ctx.beginPath();
        ctx.arc(j.x, j.y, 24 + pulse * 4, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.45 + pulse * 0.45})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(j.x, j.y, 17, 0, Math.PI * 2);
      ctx.fillStyle = j.locked ? "#334155" : "#0f172a";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = j.locked ? "#64748b" : "#38bdf8";
      ctx.stroke();

      ctx.fillStyle = j.locked ? "#94a3b8" : "#f8fafc";
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`J${j.id}`, j.x, j.y);

      if (j.locked) {
        ctx.font = "12px system-ui, sans-serif";
        ctx.fillText("🔒", j.x + 16, j.y - 16);
      }

      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillStyle = j.state === "short" ? "#38bdf8" : "#fbbf24";
      ctx.fillText(j.state.toUpperCase(), j.x, j.y + 26);
      ctx.restore();
    });
  }

  function drawTrain(train, primaryColor, accentColor, label) {
    ctx.save();
    ctx.translate(train.x, train.y);
    ctx.rotate(train.angle);

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(-20, -9, 42, 22);

    ctx.fillStyle = primaryColor;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-22, -12, 42, 24, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.fillRect(-18, -9, 14, 18);

    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(10, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fef08a";
    ctx.fillRect(19, -4, 4, 8);

    ctx.restore();

    ctx.save();
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = accentColor;
    ctx.fillText(label, train.x, train.y - 20);
    ctx.restore();
  }

  function drawParticles() {
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawDecisionBanner() {
    if (raceState !== "decision" || activeDecisionIndex === null) return;
    const j = junctions[activeDecisionIndex];
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 230, 20, 460, 56, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#fbbf24";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(
      `DECISION AT J${j.id}: ${j.state.toUpperCase()} TRACK SELECTED (NO PENALTY)`,
      W / 2,
      43
    );

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 12px system-ui, sans-serif";
    ctx.fillText(
      `Press ${j.id} or click J${j.id} lever to switch • Press Continue (Space) to resume`,
      W / 2,
      63
    );
    ctx.restore();
  }

  function drawFinishOverlay() {
    if (raceState !== "finished") return;
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.fillStyle =
      winner === "blue" ? "#38bdf8" : winner === "tie" ? "#fbbf24" : "#f87171";
    ctx.font = "800 38px system-ui, sans-serif";
    ctx.fillText(
      winner === "blue"
        ? "BLUE TRAIN WINS!"
        : winner === "tie"
        ? "PHOTO-FINISH TIE!"
        : "RED RIVAL WINS!",
      W / 2,
      H / 2 - 24
    );

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "500 18px system-ui, sans-serif";
    const cleanRunText = winner === "blue" && !blueTrain.wasBlocked ? "  |  Clean Run +150!" : "";
    ctx.fillText(
      `Time: ${timer.toFixed(2)}s  |  Score: ${score}${cleanRunText}`,
      W / 2,
      H / 2 + 16
    );

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 15px system-ui, sans-serif";
    ctx.fillText(
      winner === "blue"
        ? level < 5
          ? `Click anywhere or press Space for Level ${level + 1} (R to Restart)`
          : "All 5 Levels Complete! Click or press Space to Replay Level 5 (R to Restart)"
        : winner === "tie"
        ? "Click anywhere or press Space to Replay Tie (R to Restart)"
        : "Click anywhere or press Space to Retry (R to Restart)",
      W / 2,
      H / 2 + 52
    );
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);

    drawNightBackdrop();

    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();

    drawTracks();
    drawLinkedCable();
    drawMaintenanceCarts();
    drawFinishStripe();
    drawJunctions();
    drawParticles();
    drawTrain(redTrain, "#dc2626", "#fca5a5", "RIVAL");
    drawTrain(
      blueTrain,
      "#0284c7",
      "#7dd3fc",
      blueTrain.blocked ? "WAITING..." : blueTrain.boostRemaining > 0 ? "BOOST!" : "YOU"
    );
    drawDecisionBanner();
    drawFinishOverlay();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  startLevel(1, true);
  requestAnimationFrame(loop);
})();
