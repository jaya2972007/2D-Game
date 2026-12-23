(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreVal");
  const timerEl = document.getElementById("timerVal");
  const roundBadgeEl = document.getElementById("roundBadge");
  const j1Btn = document.getElementById("j1Btn");
  const j2Btn = document.getElementById("j2Btn");
  const continueBtn = document.getElementById("continueBtn");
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

  // Junction states: "short" or "long"
  const junctions = [
    { id: 1, x: 205, y: 185, state: "long", locked: false, decided: false },
    { id: 2, x: 525, y: 185, state: "long", locked: false, decided: false }
  ];

  // Steam particles
  const particles = [];

  // Red track (rival): ~836.1 px to FINISH_X
  const redTrackPoints = [
    { x: 60, y: 390 },
    { x: 240, y: 390 },
    { x: 380, y: 350 },
    { x: 560, y: 395 },
    { x: 730, y: 355 },
    { x: 875, y: 315 },
    { x: 915, y: 315 }
  ];

  function buildBluePath(j1State, j2State) {
    const pts = [
      { x: 60, y: 185 },
      { x: 205, y: 185 }
    ];

    if (j1State === "short") {
      pts.push({ x: 270, y: 130 }, { x: 370, y: 130 }, { x: 435, y: 185 });
    } else {
      pts.push({ x: 245, y: 275 }, { x: 395, y: 275 }, { x: 435, y: 185 });
    }

    pts.push({ x: 525, y: 185 });

    if (j2State === "short") {
      pts.push({ x: 590, y: 130 }, { x: 690, y: 130 }, { x: 755, y: 185 });
    } else {
      pts.push({ x: 565, y: 275 }, { x: 715, y: 275 }, { x: 755, y: 185 });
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

  // Trains
  const blueTrain = {
    dist: 0,
    speed: 145, // two shortcuts ~6.31s, one detour ~6.84s, two detours ~7.37s
    x: 60,
    y: 185,
    angle: 0,
    finished: false,
    finishTime: 0
  };

  const redTrain = {
    dist: 0,
    speed: 127, // Level 1: ~6.58s (between two shortcuts and any detour)
    x: 60,
    y: 390,
    angle: 0,
    finished: false,
    finishTime: 0
  };

  function getNoseX(train) {
    return train.x + Math.cos(train.angle) * 20;
  }

  function updateJunctionButtons() {
    j1Btn.textContent = `J1: ${junctions[0].state.toUpperCase()}`;
    j1Btn.style.background = junctions[0].state === "short" ? "#0284c7" : "#475569";

    j2Btn.textContent = `J2: ${junctions[1].state.toUpperCase()}`;
    j2Btn.style.background = junctions[1].state === "short" ? "#0284c7" : "#475569";

    const isDecision = raceState === "decision";
    continueBtn.disabled = !isDecision;
    continueBtn.style.opacity = isDecision ? "1" : "0.45";
    continueBtn.style.cursor = isDecision ? "pointer" : "not-allowed";
  }

  function toggleJunction(index) {
    if (raceState === "finished") return;
    const j = junctions[index];
    if (j.locked) return;
    j.state = j.state === "short" ? "long" : "short";
    updateJunctionButtons();
  }

  function continueFromDecision() {
    if (raceState !== "decision" || activeDecisionIndex === null) return;
    junctions[activeDecisionIndex].locked = true;
    junctions[activeDecisionIndex].decided = true;
    activeDecisionIndex = null;
    raceState = "running";
    updateJunctionButtons();
  }

  function resetRace(fullReset = false) {
    if (fullReset) {
      score = 0;
      level = 1;
      unlockedLevel = 1;
    } else if (winner === "blue") {
      if (unlockedLevel < 2) unlockedLevel = 2;
      level = Math.min(2, level + 1);
    }

    timer = 0;
    raceState = "running";
    activeDecisionIndex = null;
    winner = null;
    particles.length = 0;

    junctions[0].state = "long";
    junctions[0].locked = false;
    junctions[0].decided = false;
    junctions[1].state = "long";
    junctions[1].locked = false;
    junctions[1].decided = false;

    blueTrain.dist = 0;
    blueTrain.finished = false;
    blueTrain.finishTime = 0;

    redTrain.dist = 0;
    redTrain.finished = false;
    redTrain.finishTime = 0;
    // Level 1: 127 (~6.58s), Level 2: 130 (~6.43s) — both between two shortcuts (~6.31s) and detours (~6.84s+)
    redTrain.speed = level === 1 ? 127 : 130;

    scoreEl.textContent = score;
    timerEl.textContent = "0.00s";
    roundBadgeEl.textContent = `Level ${level}${unlockedLevel >= 2 && level === 1 ? " (L2 Unlocked)" : ""}`;
    updateJunctionButtons();
  }

  // Input listeners
  j1Btn.addEventListener("click", () => toggleJunction(0));
  j2Btn.addEventListener("click", () => toggleJunction(1));
  continueBtn.addEventListener("click", continueFromDecision);
  restartBtn.addEventListener("click", () => resetRace(true));

  window.addEventListener("keydown", (e) => {
    if (e.key === "1") toggleJunction(0);
    else if (e.key === "2") toggleJunction(1);
    else if (e.key === "r" || e.key === "R") resetRace(true);
    else if ((e.key === " " || e.key === "Enter") && raceState === "decision") {
      e.preventDefault();
      continueFromDecision();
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
        break;
      }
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

      const bluePts = buildBluePath(junctions[0].state, junctions[1].state);

      if (!blueTrain.finished) {
        blueTrain.dist += blueTrain.speed * dt;
        const pos = samplePath(bluePts, blueTrain.dist);
        blueTrain.x = pos.x;
        blueTrain.y = pos.y;
        blueTrain.angle = pos.angle;
        spawnSteam(blueTrain.x, blueTrain.y, "rgba(186, 230, 253, 0.8)");

        // Wait at each switch without penalty until Continue
        for (let i = 0; i < junctions.length; i++) {
          const j = junctions[i];
          if (!j.decided && blueTrain.x >= j.x - 4) {
            blueTrain.x = j.x - 4;
            raceState = "decision";
            activeDecisionIndex = i;
            updateJunctionButtons();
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
          if (unlockedLevel < 2) unlockedLevel = 2;
          const timeBonus = Math.max(10, Math.round(150 - timer * 10));
          score += 100 + timeBonus;
          scoreEl.textContent = score;
        }
      }
    }

    // Update steam particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 4;
      p.alpha -= dt * 0.9;
      if (p.alpha <= 0) particles.splice(i, 1);
    }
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

  function drawTracks() {
    const j1Short = [
      { x: 205, y: 185 },
      { x: 270, y: 130 },
      { x: 370, y: 130 },
      { x: 435, y: 185 }
    ];
    const j1Long = [
      { x: 205, y: 185 },
      { x: 245, y: 275 },
      { x: 395, y: 275 },
      { x: 435, y: 185 }
    ];
    const j2Short = [
      { x: 525, y: 185 },
      { x: 590, y: 130 },
      { x: 690, y: 130 },
      { x: 755, y: 185 }
    ];
    const j2Long = [
      { x: 525, y: 185 },
      { x: 565, y: 275 },
      { x: 715, y: 275 },
      { x: 755, y: 185 }
    ];

    drawTrackPolyline(j1Short, "rgba(56, 189, 248, 0.2)", 6, true);
    drawTrackPolyline(j1Long, "rgba(56, 189, 248, 0.2)", 6, true);
    drawTrackPolyline(j2Short, "rgba(56, 189, 248, 0.2)", 6, true);
    drawTrackPolyline(j2Long, "rgba(56, 189, 248, 0.2)", 6, true);

    // Highlight selected blue rail
    const activeBlue = buildBluePath(junctions[0].state, junctions[1].state);
    drawSleepers(activeBlue);
    ctx.save();
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 16;
    drawTrackPolyline(activeBlue, "#0284c7", 11);
    ctx.restore();
    drawTrackPolyline(activeBlue, "#7dd3fc", 4);

    // Red rival track
    drawSleepers(redTrackPoints);
    drawTrackPolyline(redTrackPoints, "#b91c1c", 10);
    drawTrackPolyline(redTrackPoints, "#f87171", 4);

    // Labels
    ctx.save();
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = junctions[0].state === "short" ? "#38bdf8" : "#64748b";
    ctx.fillText("SHORT", 320, 114);
    ctx.fillStyle = junctions[0].state === "long" ? "#38bdf8" : "#64748b";
    ctx.fillText("LONG", 320, 298);

    ctx.fillStyle = junctions[1].state === "short" ? "#38bdf8" : "#64748b";
    ctx.fillText("SHORT", 640, 114);
    ctx.fillStyle = junctions[1].state === "long" ? "#38bdf8" : "#64748b";
    ctx.fillText("LONG", 640, 298);
    ctx.restore();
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
    junctions.forEach((j) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(j.x, j.y, 18, 0, Math.PI * 2);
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

      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillStyle = j.state === "short" ? "#38bdf8" : "#fbbf24";
      ctx.fillText(j.state.toUpperCase(), j.x, j.y + 28);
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
    ctx.fillText(
      `Time: ${timer.toFixed(2)}s  |  Score: ${score}${
        winner === "blue" && level === 1 ? "  |  Level 2 Unlocked!" : ""
      }`,
      W / 2,
      H / 2 + 16
    );

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 15px system-ui, sans-serif";
    ctx.fillText(
      winner === "blue"
        ? "Click anywhere or press Space for Level 2 (R to Restart)"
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
    drawFinishStripe();
    drawJunctions();
    drawParticles();
    drawTrain(redTrain, "#dc2626", "#fca5a5", "RIVAL");
    drawTrain(blueTrain, "#0284c7", "#7dd3fc", "YOU");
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

  roundBadgeEl.textContent = `Level ${level}`;
  updateJunctionButtons();
  requestAnimationFrame(loop);
})();
