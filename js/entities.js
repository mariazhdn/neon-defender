(function (globalScope) {
  "use strict";

  const ns = (globalScope.NeonDefender = globalScope.NeonDefender || {});

  function clamp(value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  function circlesOverlap(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const radiusSum = a.radius + b.radius;
    return dx * dx + dy * dy <= radiusSum * radiusSum;
  }

  function circleRectOverlap(circle, rect) {
    const halfW = rect.width / 2;
    const halfH = rect.height / 2;
    const closestX = clamp(circle.x, rect.x - halfW, rect.x + halfW);
    const closestY = clamp(circle.y, rect.y - halfH, rect.y + halfH);
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    return dx * dx + dy * dy <= circle.radius * circle.radius;
  }

  function createPlayer(width, height, startHp, mode) {
    return {
      x: width / 2,
      y: height - 70,
      radius: 18,
      speed: 340,
      hp: startHp,
      mode: mode === "turret" ? "turret" : "ship",
      aimAngle: -Math.PI / 2,
    };
  }

  function createBullet(x, y, vx, vy) {
    return {
      x,
      y,
      vx: vx || 0,
      vy: vy !== undefined ? vy : -620,
      radius: 5,
      damage: 1,
    };
  }

  function createEnemyBullet(x, y, vx, vy) {
    return {
      x,
      y,
      vx: vx || 0,
      vy: vy !== undefined ? vy : 260,
      radius: 5,
      damage: 1,
    };
  }

  function createEnemy(x, y, vx, vy, hp, radius, points, archetype) {
    const safeHp = hp || 1;
    return {
      x,
      y,
      baseX: x,
      vx,
      vy,
      hp: safeHp,
      maxHp: safeHp,
      radius: radius || 17,
      points: points || 100,
      archetype: archetype || "scout",
      pulsePhase: 0,
      waveAmp: archetype === "striker" ? 65 : 0,
      waveFreq: archetype === "striker" ? 3.2 : 0,
      ageSec: 0,
      shootTimerMs: archetype === "boss" ? 1200 : 0,
      sweepDir: 1,
    };
  }

  function createBonus(x, y, type) {
    return {
      x,
      y,
      vy: 110,
      radius: 14,
      type,
      pulsePhase: 0,
    };
  }

  function createObstacle(x, y, vx, vy, hp, radius, kind, points, boxWidth, boxHeight) {
    const safeHp = hp || 2;
    return {
      x,
      y,
      vx: vx || 0,
      vy: vy || 120,
      hp: safeHp,
      maxHp: safeHp,
      radius: radius || 20,
      kind: kind || "asteroid",
      points: points || 50,
      width: boxWidth || (radius || 20) * 2,
      height: boxHeight || (radius || 20) * 2,
      rotation: 0,
      rotSpeed: kind === "barrier" ? 0 : 1.4,
    };
  }

  function createParticle(x, y, vx, vy, lifeMs, color, radius) {
    return {
      x,
      y,
      vx,
      vy,
      lifeMs,
      maxLifeMs: lifeMs,
      color,
      radius: radius || 3,
    };
  }

  ns.clamp = clamp;
  ns.circlesOverlap = circlesOverlap;
  ns.circleRectOverlap = circleRectOverlap;
  ns.createPlayer = createPlayer;
  ns.createBullet = createBullet;
  ns.createEnemyBullet = createEnemyBullet;
  ns.createEnemy = createEnemy;
  ns.createBonus = createBonus;
  ns.createObstacle = createObstacle;
  ns.createParticle = createParticle;
})(typeof window !== "undefined" ? window : globalThis);
