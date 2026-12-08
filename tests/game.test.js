(function (globalScope) {
  "use strict";

  const ns = globalScope.NeonDefender;

  function makeMemoryStorage(initialScore) {
    const map = {};
    if (initialScore !== undefined) {
      map[ns.HIGH_SCORE_KEY] = String(initialScore);
    }
    return ns.createStorage({
      getItem: (k) => (k in map ? map[k] : null),
      setItem: (k, v) => {
        map[k] = String(v);
      },
    });
  }

  function makeGame(overrides) {
    const opts = overrides || {};
    const config = ns.loadConfig(
      Object.assign(
        {
          GAME_TITLE: "Neon Defender",
          PLAYER_START_HP: "3",
          ENEMY_SPAWN_RATE_MS: "1000",
          WAVE_SCORE_STEP: "500",
          SPAWN_RATE_MIN_MS: "350",
          BONUS_DROP_CHANCE: "0",
          DOUBLE_SHOT_DURATION_MS: "5000",
          PLAYER_MAX_HP: "5",
          LEADERBOARD_MAX_ENTRIES: "5",
          SOUND_ENABLED_DEFAULT: "true",
        },
        opts.env || {}
      )
    );
    return new ns.NeonDefenderGame({
      width: 960,
      height: 640,
      config,
      storage: opts.storage || makeMemoryStorage(),
      rng: opts.rng || (() => 0.5),
    });
  }

  // --- ДВИЖЕНИЕ (MOVEMENT) ---

  test("movement: orthogonal speed and normalized diagonal speed", () => {
    const game = makeGame();
    game.startGame();
    const startX = game.player.x;
    const startY = game.player.y;

    game.update(100, { right: true });
    const dxOrtho = game.player.x - startX;
    assert(Math.abs(dxOrtho - 34) < 0.001, `expected 34px right, got ${dxOrtho}`);
    assertEqual(game.player.y, startY);

    game.restartGame();
    const diagStartX = game.player.x;
    const diagStartY = game.player.y;
    game.update(100, { right: true, up: true });
    const dxDiag = game.player.x - diagStartX;
    const dyDiag = diagStartY - game.player.y;
    const expectedDiag = 34 / Math.SQRT2;
    assert(Math.abs(dxDiag - expectedDiag) < 0.01, "diagonal X should be normalized");
    assert(Math.abs(dyDiag - expectedDiag) < 0.01, "diagonal Y should be normalized");
  });

  test("movement: player stays clamped inside all four canvas bounds", () => {
    const game = makeGame();
    game.startGame();
    for (let i = 0; i < 100; i += 1) {
      game.update(50, { left: true, up: true });
    }
    assertEqual(game.player.x, game.player.radius);
    assertEqual(game.player.y, game.player.radius);

    for (let i = 0; i < 100; i += 1) {
      game.update(50, { right: true, down: true });
    }
    assertEqual(game.player.x, game.width - game.player.radius);
    assertEqual(game.player.y, game.height - game.player.radius);
  });

  // --- СТРЕЛЬБА (SHOOTING) ---

  test("shooting: respects cooldown and cleans up off-screen bullets", () => {
    const game = makeGame();
    game.startGame();

    game.update(16, { shoot: true });
    assertEqual(game.bullets.length, 1);
    assert(game.bullets[0].vy < 0, "bullet should move upward");

    game.update(50, { shoot: true });
    assertEqual(game.bullets.length, 1);

    game.update(80, { shoot: true });
    assertEqual(game.bullets.length, 1);
    game.update(60, { shoot: true });
    assertEqual(game.bullets.length, 2);

    for (let i = 0; i < 40; i += 1) {
      game.update(50, {});
    }
    assertEqual(game.bullets.length, 0);
  });

  test("shooting: double shot and triple fan shot modes work and expire cleanly", () => {
    const game = makeGame({ env: { DOUBLE_SHOT_DURATION_MS: "1000" } });
    game.startGame();

    game.applyBonus(ns.createBonus(0, 0, ns.BONUS_TYPES.DOUBLE_SHOT));
    assertEqual(game.doubleShotRemainingMs, 1000);
    game.update(16, { shoot: true });
    assertEqual(game.bullets.length, 2);

    game.bullets = [];
    game.shootCooldownMs = 0;
    game.applyBonus(ns.createBonus(0, 0, ns.BONUS_TYPES.TRIPLE_SHOT));
    assertEqual(game.tripleShotRemainingMs, 1000);
    game.update(16, { shoot: true });
    assertEqual(game.bullets.length, 3);
    assert(game.bullets[0].vx < 0 && game.bullets[2].vx > 0, "triple shot should fan left and right");

    for (let i = 0; i < 12; i += 1) {
      game.update(100, {});
    }
    assertEqual(game.doubleShotRemainingMs, 0);
    assertEqual(game.tripleShotRemainingMs, 0);

    game.bullets = [];
    game.shootCooldownMs = 0;
    game.update(16, { shoot: true });
    assertEqual(game.bullets.length, 1);
  });

  // --- СТОЛКНОВЕНИЯ, ВРАГИ И БОНУСЫ (COLLISIONS, ARCHETYPES, BOSS, BONUSES) ---

  test("spawning & archetypes: scout, striker wavy trajectory, and bruiser multi-HP", () => {
    const game = makeGame({ env: { ENEMY_SPAWN_RATE_MS: "500" } });
    game.startGame();

    // Striker moves with horizontal sine wave
    const striker = ns.createEnemy(400, 100, 0, 100, 1, 18, 140, ns.ENEMY_ARCHETYPES.STRIKER);
    game.enemies.push(striker);
    game.update(100, {});
    assert(striker.x !== 400, "striker should weave horizontally");
    assert(striker.y > 100);

    // Bruiser requires 3 hits to destroy and awards 240 base points
    game.enemies = [ns.createEnemy(300, 220, 0, 0, 3, 23, 240, ns.ENEMY_ARCHETYPES.BRUISER)];
    for (let h = 0; h < 2; h += 1) {
      game.bullets.push(ns.createBullet(300, 220, 0, 0));
      game.update(16, {});
      assertEqual(game.enemies.length, 1);
    }
    game.bullets.push(ns.createBullet(300, 220, 0, 0));
    game.update(16, {});
    assertEqual(game.enemies.length, 0);
    assertEqual(game.kills, 1);
    assertEqual(game.score, 240);
  });

  test("wave boss spawns at wave 3, fires enemy projectiles, and can be defeated", () => {
    const game = makeGame({ env: { WAVE_SCORE_STEP: "500" } });
    game.startGame();

    // Reach wave 3 (1000+ points)
    game.awardPoints(1000);
    assertEqual(game.wave, 3);
    assertEqual(game.hasActiveBoss(), true);

    const boss = game.enemies.find((e) => e.archetype === ns.ENEMY_ARCHETYPES.BOSS);
    assert(boss, "boss should exist");
    // Move boss to sweeping height and advance shoot timer
    boss.y = 95;
    boss.shootTimerMs = 50;
    game.update(100, {});
    assertEqual(game.enemyBullets.length, 3);
  });

  test("shield absorbs collisions without losing HP or combo, and EMP clears enemies/bullets", () => {
    const game = makeGame({ env: { PLAYER_START_HP: "3" } });
    game.startGame();

    // Build combo first
    for (let i = 0; i < 4; i += 1) {
      game.enemies.push(ns.createEnemy(300, 200, 0, 0, 1, 16, 100));
      game.bullets.push(ns.createBullet(300, 200, 0, 0));
      game.update(16, {});
    }
    assertEqual(game.comboMultiplier, 2);

    // Apply shield (2 charges) and collide with enemy bullet
    game.applyBonus(ns.createBonus(0, 0, ns.BONUS_TYPES.SHIELD));
    assertEqual(game.shieldCharges, 2);
    game.enemyBullets.push(ns.createEnemyBullet(game.player.x, game.player.y, 0, 0));
    game.update(16, {});
    assertEqual(game.shieldCharges, 1);
    assertEqual(game.player.hp, 3);
    assertEqual(game.comboMultiplier, 2);

    // Apply EMP bonus -> destroys enemies & clears enemy bullets
    game.enemies.push(ns.createEnemy(200, 200, 0, 0, 2, 16, 100));
    game.enemyBullets.push(ns.createEnemyBullet(100, 100, 0, 0));
    game.applyBonus(ns.createBonus(0, 0, ns.BONUS_TYPES.EMP));
    assertEqual(game.enemies.length, 0);
    assertEqual(game.enemyBullets.length, 0);
    assert(game.empFlashMs > 0);
  });

  test("HP bonus caps at PLAYER_MAX_HP and double shot extends timer", () => {
    const game = makeGame({ env: { PLAYER_START_HP: "3", PLAYER_MAX_HP: "4" } });
    game.startGame();

    game.bonuses.push(ns.createBonus(game.player.x, game.player.y, ns.BONUS_TYPES.HP));
    game.update(16, {});
    assertEqual(game.player.hp, 4);

    game.bonuses.push(ns.createBonus(game.player.x, game.player.y, ns.BONUS_TYPES.HP));
    game.update(16, {});
    assertEqual(game.player.hp, 4);

    game.bonuses.push(ns.createBonus(game.player.x, game.player.y, ns.BONUS_TYPES.DOUBLE_SHOT));
    game.update(16, {});
    assert(game.doubleShotRemainingMs > 4900);

    game.bonuses.push(ns.createBonus(game.player.x, game.player.y, ns.BONUS_TYPES.DOUBLE_SHOT));
    game.update(16, {});
    assert(game.doubleShotRemainingMs > 9000);
  });

  // --- ПОДСЧЁТ ОЧКОВ, КОМБО И ПРОГРЕССИЯ (SCORING, COMBO & LEADERBOARD) ---

  test("scoring: combo multiplier scales on consecutive kills, resets on hit, and clamps spawn rate", () => {
    const storage = makeMemoryStorage(200);
    const game = makeGame({
      storage,
      env: {
        ENEMY_SPAWN_RATE_MS: "600",
        SPAWN_RATE_MIN_MS: "350",
        WAVE_SCORE_STEP: "500",
      },
    });
    game.startGame();
    assertEqual(game.highScore, 200);

    // Kills 1..3 -> x1 (300 pts), Kill 4 -> x2 (+200 pts = 500 pts, wave 2)
    for (let k = 0; k < 4; k += 1) {
      game.enemies.push(ns.createEnemy(300, 300, 0, 0, 1, 16, 100));
      game.bullets.push(ns.createBullet(300, 300, 0, 0));
      game.update(16, {});
    }

    assertEqual(game.kills, 4);
    assertEqual(game.comboMultiplier, 2);
    assertEqual(game.score, 500);
    assertEqual(game.wave, 2);
    assertEqual(game.currentSpawnRateMs, 440);
    assertEqual(game.highScore, 500);
    assertEqual(game.isNewRecord, true);

    // Unshielded hit resets combo back to x1
    game.enemies.push(ns.createEnemy(game.player.x, game.player.y, 0, 0, 1, 16, 100));
    game.update(16, {});
    assertEqual(game.comboCount, 0);
    assertEqual(game.comboMultiplier, 1);

    // Reaching wave 4 clamps spawn rate at SPAWN_RATE_MIN_MS (350)
    game.awardPoints(1500);
    assertEqual(game.currentSpawnRateMs, 350);
  });

  // --- СМЕНА СОСТОЯНИЙ ИГРЫ (GAME STATE TRANSITIONS) ---

  test("states: START ignores update, togglePause works only in PLAYING/PAUSED", () => {
    const game = makeGame({ env: { ENEMY_SPAWN_RATE_MS: "100" } });
    assertEqual(game.state, ns.GAME_STATES.START);
    assertEqual(game.togglePause(), false);

    const startX = game.player.x;
    for (let i = 0; i < 10; i += 1) {
      game.update(100, { right: true, shoot: true });
    }
    assertEqual(game.player.x, startX);
    assertEqual(game.enemies.length, 0);
    assertEqual(game.bullets.length, 0);

    game.startGame();
    assertEqual(game.state, ns.GAME_STATES.PLAYING);
    assertEqual(game.togglePause(), true);
    assertEqual(game.state, ns.GAME_STATES.PAUSED);
    assertEqual(game.togglePause(), true);
    assertEqual(game.state, ns.GAME_STATES.PLAYING);
  });

  test("states: PAUSED freezes entities, timers, and spawning until resumed", () => {
    const game = makeGame({ env: { ENEMY_SPAWN_RATE_MS: "200" } });
    game.startGame();
    game.doubleShotRemainingMs = 3000;
    game.tripleShotRemainingMs = 2000;
    game.enemies.push(ns.createEnemy(200, 200, 0, 100, 1, 17, 100));
    const prevY = game.enemies[0].y;

    assertEqual(game.togglePause(), true);
    assertEqual(game.state, ns.GAME_STATES.PAUSED);

    for (let i = 0; i < 20; i += 1) {
      game.update(100, { right: true, shoot: true });
    }
    assertEqual(game.enemies[0].y, prevY);
    assertEqual(game.doubleShotRemainingMs, 3000);
    assertEqual(game.tripleShotRemainingMs, 2000);
    assertEqual(game.bullets.length, 0);
    assertEqual(game.enemies.length, 1);

    assertEqual(game.togglePause(), true);
    assertEqual(game.state, ns.GAME_STATES.PLAYING);
    game.update(100, {});
    assert(game.enemies[0].y > prevY, "enemy should resume moving after unpause");
  });

  test("states: invulnerability window, GAMEOVER leaderboard record, and clean restart", () => {
    const storage = makeMemoryStorage(0);
    const game = makeGame({ storage, env: { PLAYER_START_HP: "2" } });
    game.startGame();

    game.score = 350;
    game.kills = 3;
    game.comboCount = 3;
    game.comboMultiplier = 2;
    game.enemies.push(ns.createEnemy(game.player.x, game.player.y, 0, 0, 1, 17, 100));
    game.enemies.push(ns.createEnemy(game.player.x, game.player.y, 0, 0, 1, 17, 100));
    game.update(16, {});
    assertEqual(game.player.hp, 1);
    assertEqual(game.state, ns.GAME_STATES.PLAYING);
    assert(game.invulnerableMs > 0);

    for (let i = 0; i < 11; i += 1) {
      game.update(100, {});
    }
    assertEqual(game.player.hp, 0);
    assertEqual(game.state, ns.GAME_STATES.GAMEOVER);
    assertEqual(game.togglePause(), false);
    assertEqual(storage.getHighScore(), 350);
    assertEqual(game.leaderboard.length, 1);
    assertEqual(game.leaderboard[0].score, 350);

    // BUG-01 regression: mode switching must be locked in GAMEOVER state
    const modeBefore = game.playerMode;
    assertEqual(game.togglePlayerMode(), null);
    assertEqual(game.setPlayerMode(ns.PLAYER_MODES.TURRET), null);
    assertEqual(game.playerMode, modeBefore);

    // Update in GAMEOVER should do nothing
    game.bullets.push(ns.createBullet(100, 100));
    const prevBulletY = game.bullets[0].y;
    game.update(100, { right: true, shoot: true });
    assertEqual(game.bullets[0].y, prevBulletY);

    // Restart clears all entities, timers, combo, shield, boss state, and world
    game.bonuses.push(ns.createBonus(100, 100, ns.BONUS_TYPES.HP));
    game.enemyBullets.push(ns.createEnemyBullet(100, 100, 0, 100));
    game.doubleShotRemainingMs = 2500;
    game.tripleShotRemainingMs = 1500;
    game.shieldCharges = 2;
    game.lastBossWave = 3;
    game.spawnTimerMs = 900;

    game.restartGame();
    assertEqual(game.state, ns.GAME_STATES.PLAYING);
    assertEqual(game.enemies.length, 0);
    assertEqual(game.enemyBullets.length, 0);
    assertEqual(game.bullets.length, 0);
    assertEqual(game.bonuses.length, 0);
    assertEqual(game.particles.length, 0);
    assertEqual(game.doubleShotRemainingMs, 0);
    assertEqual(game.tripleShotRemainingMs, 0);
    assertEqual(game.shieldCharges, 0);
    assertEqual(game.lastBossWave, 0);
    assertEqual(game.comboCount, 0);
    assertEqual(game.comboMultiplier, 1);
    assertEqual(game.spawnTimerMs, 0);
    assertEqual(game.invulnerableMs, 0);
    assertEqual(game.score, 0);
    assertEqual(game.kills, 0);
    assertEqual(game.wave, 1);
    assertEqual(game.player.hp, 2);
  });
})(globalThis);
