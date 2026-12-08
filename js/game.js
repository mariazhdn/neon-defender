(function (globalScope) {
  "use strict";

  const ns = (globalScope.NeonDefender = globalScope.NeonDefender || {});

  const GAME_STATES = Object.freeze({
    START: "START",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAMEOVER: "GAMEOVER",
  });

  const BONUS_TYPES = Object.freeze({
    HP: "hp",
    DOUBLE_SHOT: "double_shot",
    TRIPLE_SHOT: "triple_shot",
    SHIELD: "shield",
    EMP: "emp",
  });

  const ENEMY_ARCHETYPES = Object.freeze({
    SCOUT: "scout",
    STRIKER: "striker",
    BRUISER: "bruiser",
    BOSS: "boss",
  });

  const PLAYER_MODES = Object.freeze({
    SHIP: "ship",
    TURRET: "turret",
  });

  const SHOOT_COOLDOWN_MS = 175;
  const INVULNERABILITY_MS = 1000;
  const MAX_PARTICLES = 120;
  const TURRET_ROTATE_SPEED = 2.6;
  const BOSS_WAVE_INTERVAL = 3;
  const BOSS_SHOOT_INTERVAL_MS = 1400;

  class NeonDefenderGame {
    constructor(options) {
      const opts = options || {};
      this.width = opts.width || 960;
      this.height = opts.height || 640;
      this.config = opts.config || ns.loadConfig();
      this.storage = opts.storage || ns.createStorage();
      this.rng = typeof opts.rng === "function" ? opts.rng : Math.random;

      const profile = this.storage.getProfile();
      const initialSound =
        profile.soundEnabled !== null ? profile.soundEnabled : this.config.SOUND_ENABLED_DEFAULT;
      this.sound =
        opts.sound ||
        (typeof ns.createSoundEngine === "function"
          ? ns.createSoundEngine({ enabled: initialSound })
          : {
              isEnabled: () => initialSound,
              setEnabled: () => {},
              toggle: () => initialSound,
              playShoot: () => {},
              playHit: () => {},
              playExplosion: () => {},
              playBonus: () => {},
              playEmp: () => {},
              playDamage: () => {},
              playBoss: () => {},
              playGameOver: () => {},
            });

      this.world = new ns.WorldGenerator(this.config);
      this.state = GAME_STATES.START;
      this.highScore = this.storage.getHighScore();
      this.leaderboard = this.storage.getLeaderboard(this.config.LEADERBOARD_MAX_ENTRIES);

      this.bestSector = profile.bestSector;
      this.unlockedSkins = ns.computeUnlockedSkins(
        this.highScore,
        this.bestSector,
        profile.unlockedSkins
      );
      this.selectedSkin = this.unlockedSkins.includes(profile.selectedSkin)
        ? profile.selectedSkin
        : "cyan";
      this.playerMode = profile.playerMode || this.config.DEFAULT_PLAYER_MODE;

      this.resetGameState();
    }

    resetGameState() {
      this.bullets = [];
      this.enemyBullets = [];
      this.enemies = [];
      this.bonuses = [];
      this.particles = [];

      this.world.reset();

      this.spawnTimerMs = 0;
      this.shootCooldownMs = 0;
      this.doubleShotRemainingMs = 0;
      this.tripleShotRemainingMs = 0;
      this.shieldCharges = 0;
      this.empFlashMs = 0;
      this.invulnerableMs = 0;
      this.lastBossWave = 0;

      this.score = 0;
      this.kills = 0;
      this.comboCount = 0;
      this.comboMultiplier = 1;
      this.wave = 1;
      this.isNewRecord = false;
      this.currentSpawnRateMs = this.config.ENEMY_SPAWN_RATE_MS;
      this.player = ns.createPlayer(
        this.width,
        this.height,
        this.config.PLAYER_START_HP,
        this.playerMode
      );
    }

    toggleSound() {
      const next = this.sound.toggle();
      this.storage.saveProfile({ soundEnabled: next });
      return next;
    }

    setPlayerMode(mode) {
      if (this.state === GAME_STATES.GAMEOVER) {
        return null;
      }
      const normalized = mode === PLAYER_MODES.TURRET ? PLAYER_MODES.TURRET : PLAYER_MODES.SHIP;
      this.playerMode = normalized;
      this.player.mode = normalized;
      if (normalized === PLAYER_MODES.TURRET) {
        this.player.x = this.width / 2;
        this.player.y = this.height - 70;
      } else {
        this.player.aimAngle = -Math.PI / 2;
      }
      this.storage.saveProfile({ playerMode: normalized });
      return normalized;
    }

    togglePlayerMode() {
      if (this.state === GAME_STATES.GAMEOVER) {
        return null;
      }
      const next =
        this.playerMode === PLAYER_MODES.SHIP ? PLAYER_MODES.TURRET : PLAYER_MODES.SHIP;
      return this.setPlayerMode(next);
    }

    selectSkin(skinId) {
      if (!this.unlockedSkins.includes(skinId)) {
        return false;
      }
      this.selectedSkin = skinId;
      this.storage.saveProfile({ selectedSkin: skinId });
      return true;
    }

    syncUnlocks() {
      const prevSector = this.bestSector;
      const prevCount = this.unlockedSkins.length;
      if (this.world.sectorIndex > this.bestSector) {
        this.bestSector = this.world.sectorIndex;
      }
      const nextUnlocked = ns.computeUnlockedSkins(
        Math.max(this.highScore, this.score),
        this.bestSector,
        this.unlockedSkins
      );
      this.unlockedSkins = nextUnlocked;
      if (this.bestSector > prevSector || nextUnlocked.length > prevCount) {
        this.storage.saveProfile({
          bestSector: this.bestSector,
          unlockedSkins: this.unlockedSkins,
        });
      }
    }

    startGame() {
      this.resetGameState();
      this.state = GAME_STATES.PLAYING;
    }

    restartGame() {
      this.startGame();
    }

    togglePause() {
      if (this.state === GAME_STATES.PLAYING) {
        this.state = GAME_STATES.PAUSED;
        return true;
      }
      if (this.state === GAME_STATES.PAUSED) {
        this.state = GAME_STATES.PLAYING;
        return true;
      }
      return false;
    }

    computeWaveAndSpawnRate(score) {
      const wave = 1 + Math.floor(score / this.config.WAVE_SCORE_STEP);
      const reduced = this.config.ENEMY_SPAWN_RATE_MS - (wave - 1) * 160;
      const spawnRateMs = Math.max(this.config.SPAWN_RATE_MIN_MS, reduced);
      return { wave, spawnRateMs };
    }

    spawnParticles(x, y, color, count) {
      const targetCount = Math.min(count, MAX_PARTICLES - this.particles.length);
      for (let i = 0; i < targetCount; i += 1) {
        const angle = this.rng() * Math.PI * 2;
        const speed = 70 + this.rng() * 190;
        const lifeMs = 240 + this.rng() * 260;
        const radius = 2 + this.rng() * 2.5;
        this.particles.push(
          ns.createParticle(
            x,
            y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            lifeMs,
            color,
            radius
          )
        );
      }
    }

    hasActiveBoss() {
      for (let i = 0; i < this.enemies.length; i += 1) {
        if (this.enemies[i].archetype === ENEMY_ARCHETYPES.BOSS) {
          return true;
        }
      }
      return false;
    }

    spawnBoss() {
      const hp = 10 + this.wave * 2;
      const boss = ns.createEnemy(
        this.width / 2,
        -38,
        95,
        55,
        hp,
        34,
        600,
        ENEMY_ARCHETYPES.BOSS
      );
      this.enemies.push(boss);
      this.sound.playBoss();
    }

    spawnEnemy() {
      const roll = this.rng();
      let archetype = ENEMY_ARCHETYPES.SCOUT;
      if (this.wave >= 2 && roll >= 0.78) {
        archetype = ENEMY_ARCHETYPES.BRUISER;
      } else if (roll >= 0.48) {
        archetype = ENEMY_ARCHETYPES.STRIKER;
      }

      let radius = 16;
      let hp = 1;
      let points = 100;
      let baseSpeed = 145;

      if (archetype === ENEMY_ARCHETYPES.STRIKER) {
        radius = 18;
        hp = this.wave >= 3 ? 2 : 1;
        points = 140;
        baseSpeed = 125;
      } else if (archetype === ENEMY_ARCHETYPES.BRUISER) {
        radius = 23;
        hp = this.wave >= 4 ? 4 : 3;
        points = 240;
        baseSpeed = 95;
      }

      const edgeRoll = this.rng();
      const margin = radius + 24;
      let x;
      let y;

      if (archetype === ENEMY_ARCHETYPES.STRIKER || edgeRoll < 0.65) {
        x = margin + this.rng() * Math.max(20, this.width - margin * 2);
        y = -radius;
      } else if (edgeRoll < 0.825) {
        x = -radius;
        y = margin + this.rng() * (this.height * 0.42);
      } else {
        x = this.width + radius;
        y = margin + this.rng() * (this.height * 0.42);
      }

      const dx = this.player.x - x;
      const dy = this.player.y - y;
      const baseAngle =
        archetype === ENEMY_ARCHETYPES.STRIKER ? Math.PI / 2 : Math.atan2(dy, dx);
      const jitter = archetype === ENEMY_ARCHETYPES.STRIKER ? 0 : (this.rng() - 0.5) * 0.32;
      const angle = baseAngle + jitter;
      const speed = baseSpeed + Math.min(130, (this.wave - 1) * 16);

      const enemy = ns.createEnemy(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        hp,
        radius,
        points,
        archetype
      );
      this.enemies.push(enemy);
    }

    maybeSpawnBonus(x, y) {
      if (this.rng() >= this.config.BONUS_DROP_CHANCE) {
        return;
      }
      const r = this.rng();
      let type;
      if (r < 0.25) {
        type = BONUS_TYPES.HP;
      } else if (r < 0.5) {
        type = BONUS_TYPES.DOUBLE_SHOT;
      } else if (r < 0.72) {
        type = BONUS_TYPES.TRIPLE_SHOT;
      } else if (r < 0.88) {
        type = BONUS_TYPES.SHIELD;
      } else {
        type = BONUS_TYPES.EMP;
      }
      this.bonuses.push(ns.createBonus(x, y, type));
    }

    tryShoot() {
      if (this.shootCooldownMs > 0) {
        return;
      }

      const bulletSpeed = 620;
      const isTurret = this.player.mode === PLAYER_MODES.TURRET;
      const baseAngle = isTurret ? this.player.aimAngle : -Math.PI / 2;
      const dirX = isTurret ? Math.cos(baseAngle) : 0;
      const dirY = isTurret ? Math.sin(baseAngle) : -1;
      const perpX = -dirY;
      const perpY = dirX;

      if (this.tripleShotRemainingMs > 0) {
        const angles = [baseAngle - 0.22, baseAngle, baseAngle + 0.22];
        for (let i = 0; i < angles.length; i += 1) {
          const a = angles[i];
          const ax = Math.cos(a);
          const ay = Math.sin(a);
          this.bullets.push(
            ns.createBullet(
              this.player.x + ax * (this.player.radius + 4),
              this.player.y + ay * (this.player.radius + 4),
              ax * bulletSpeed,
              ay * bulletSpeed
            )
          );
        }
      } else if (this.doubleShotRemainingMs > 0) {
        const vx = isTurret ? dirX * bulletSpeed : 0;
        const vy = isTurret ? dirY * bulletSpeed : -bulletSpeed;
        const forward = this.player.radius;
        this.bullets.push(
          ns.createBullet(
            this.player.x + dirX * forward - perpX * 11,
            this.player.y + dirY * forward - perpY * 11,
            vx,
            vy
          )
        );
        this.bullets.push(
          ns.createBullet(
            this.player.x + dirX * forward + perpX * 11,
            this.player.y + dirY * forward + perpY * 11,
            vx,
            vy
          )
        );
      } else {
        const vx = isTurret ? dirX * bulletSpeed : 0;
        const vy = isTurret ? dirY * bulletSpeed : -bulletSpeed;
        const forward = this.player.radius + 4;
        this.bullets.push(
          ns.createBullet(
            this.player.x + dirX * forward,
            this.player.y + dirY * forward,
            vx,
            vy
          )
        );
      }
      this.shootCooldownMs = SHOOT_COOLDOWN_MS;
      this.sound.playShoot();
    }

    triggerEmpShockwave() {
      this.empFlashMs = 450;
      this.enemyBullets = [];
      this.sound.playEmp();

      for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = this.enemies[i];
        enemy.hp -= 4;
        this.spawnParticles(enemy.x, enemy.y, "#67e8f9", 8);
        if (enemy.hp <= 0) {
          this.enemies.splice(i, 1);
          this.registerEnemyKill(enemy.points);
        }
      }

      const obstacles = this.world.obstacles;
      for (let i = obstacles.length - 1; i >= 0; i -= 1) {
        const obs = obstacles[i];
        obs.hp -= 4;
        if (obs.hp <= 0) {
          obstacles.splice(i, 1);
          this.awardPoints(obs.points);
        }
      }
    }

    applyBonus(bonus) {
      if (bonus.type === BONUS_TYPES.HP) {
        this.player.hp = Math.min(this.config.PLAYER_MAX_HP, this.player.hp + 1);
        this.spawnParticles(this.player.x, this.player.y, "#34d399", 10);
        this.sound.playBonus();
      } else if (bonus.type === BONUS_TYPES.DOUBLE_SHOT) {
        const cap = this.config.DOUBLE_SHOT_DURATION_MS * 3;
        this.doubleShotRemainingMs = Math.min(
          cap,
          this.doubleShotRemainingMs + this.config.DOUBLE_SHOT_DURATION_MS
        );
        this.spawnParticles(this.player.x, this.player.y, "#38bdf8", 10);
        this.sound.playBonus();
      } else if (bonus.type === BONUS_TYPES.TRIPLE_SHOT) {
        const cap = this.config.DOUBLE_SHOT_DURATION_MS * 3;
        this.tripleShotRemainingMs = Math.min(
          cap,
          this.tripleShotRemainingMs + this.config.DOUBLE_SHOT_DURATION_MS
        );
        this.spawnParticles(this.player.x, this.player.y, "#f472b6", 12);
        this.sound.playBonus();
      } else if (bonus.type === BONUS_TYPES.SHIELD) {
        this.shieldCharges = Math.min(3, this.shieldCharges + 2);
        this.spawnParticles(this.player.x, this.player.y, "#60a5fa", 12);
        this.sound.playBonus();
      } else if (bonus.type === BONUS_TYPES.EMP) {
        this.triggerEmpShockwave();
      }
    }

    awardPoints(points) {
      this.score += points;
      const progression = this.computeWaveAndSpawnRate(this.score);
      this.wave = progression.wave;
      this.currentSpawnRateMs = progression.spawnRateMs;

      if (
        this.wave >= BOSS_WAVE_INTERVAL &&
        this.wave % BOSS_WAVE_INTERVAL === 0 &&
        this.wave > this.lastBossWave &&
        !this.hasActiveBoss()
      ) {
        this.lastBossWave = this.wave;
        this.spawnBoss();
      }

      const recordResult = this.storage.updateHighScore(this.score);
      this.highScore = recordResult.highScore;
      if (recordResult.isNewRecord) {
        this.isNewRecord = true;
      }
      this.syncUnlocks();
    }

    registerEnemyKill(basePoints) {
      this.kills += 1;
      this.comboCount += 1;
      this.comboMultiplier = 1 + Math.min(4, Math.floor((this.comboCount - 1) / 3));
      this.awardPoints(basePoints * this.comboMultiplier);
    }

    updatePlayer(dtSec, input) {
      if (this.player.mode === PLAYER_MODES.TURRET) {
        this.player.x = this.width / 2;
        this.player.y = this.height - 70;

        if (typeof input.aimX === "number" && typeof input.aimY === "number") {
          const dx = input.aimX - this.player.x;
          const dy = input.aimY - this.player.y;
          if (dx !== 0 || dy !== 0) {
            const rawAngle = Math.atan2(dy, dx);
            this.player.aimAngle = ns.clamp(rawAngle, -Math.PI + 0.12, -0.12);
          }
        } else {
          let rot = 0;
          if (input.left) rot -= 1;
          if (input.right) rot += 1;
          if (rot !== 0) {
            this.player.aimAngle = ns.clamp(
              this.player.aimAngle + rot * TURRET_ROTATE_SPEED * dtSec,
              -Math.PI + 0.12,
              -0.12
            );
          }
        }
      } else {
        let moveX = 0;
        let moveY = 0;
        if (input.left) moveX -= 1;
        if (input.right) moveX += 1;
        if (input.up) moveY -= 1;
        if (input.down) moveY += 1;

        if (moveX !== 0 && moveY !== 0) {
          const invDiag = 1 / Math.SQRT2;
          moveX *= invDiag;
          moveY *= invDiag;
        }

        this.player.x = ns.clamp(
          this.player.x + moveX * this.player.speed * dtSec,
          this.player.radius,
          this.width - this.player.radius
        );
        this.player.y = ns.clamp(
          this.player.y + moveY * this.player.speed * dtSec,
          this.player.radius,
          this.height - this.player.radius
        );
        this.player.aimAngle = -Math.PI / 2;
      }

      if (input.shoot) {
        this.tryShoot();
      }
    }

    obstacleOverlapsEntity(entity, obstacle) {
      if (obstacle.kind === "barrier") {
        return ns.circleRectOverlap(entity, obstacle);
      }
      return ns.circlesOverlap(entity, obstacle);
    }

    applyPlayerHit() {
      if (this.shieldCharges > 0) {
        this.shieldCharges -= 1;
        this.invulnerableMs = INVULNERABILITY_MS;
        this.spawnParticles(this.player.x, this.player.y, "#60a5fa", 14);
        this.sound.playHit();
        return false;
      }

      this.player.hp = Math.max(0, this.player.hp - 1);
      this.comboCount = 0;
      this.comboMultiplier = 1;
      this.invulnerableMs = INVULNERABILITY_MS;
      this.spawnParticles(this.player.x, this.player.y, "#22d3ee", 14);
      this.sound.playDamage();

      if (this.player.hp <= 0) {
        const finalRecord = this.storage.updateHighScore(this.score);
        this.highScore = finalRecord.highScore;
        if (finalRecord.isNewRecord) {
          this.isNewRecord = true;
        }
        this.syncUnlocks();
        this.leaderboard = this.storage.recordScoreEntry(
          {
            score: this.score,
            kills: this.kills,
            sector: this.world.sectorIndex,
            mode: this.playerMode,
          },
          this.config.LEADERBOARD_MAX_ENTRIES
        );
        this.state = GAME_STATES.GAMEOVER;
        this.sound.playGameOver();
        return true;
      }
      return false;
    }

    handleCollisions() {
      const obstacles = this.world.obstacles;

      // Player bullets vs Enemies & Obstacles
      for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
        const bullet = this.bullets[i];
        let bulletConsumed = false;

        for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
          const enemy = this.enemies[j];
          if (ns.circlesOverlap(bullet, enemy)) {
            enemy.hp -= bullet.damage;
            bulletConsumed = true;
            this.spawnParticles(bullet.x, bullet.y, "#f472b6", 4);

            if (enemy.hp <= 0) {
              this.enemies.splice(j, 1);
              this.registerEnemyKill(enemy.points);
              this.spawnParticles(enemy.x, enemy.y, enemy.maxHp > 1 ? "#fb923c" : "#fb7185", 12);
              this.sound.playExplosion();
              this.maybeSpawnBonus(enemy.x, enemy.y);
            } else {
              this.sound.playHit();
            }
            break;
          }
        }

        if (!bulletConsumed) {
          for (let k = obstacles.length - 1; k >= 0; k -= 1) {
            const obs = obstacles[k];
            if (this.obstacleOverlapsEntity(bullet, obs)) {
              obs.hp -= bullet.damage;
              bulletConsumed = true;
              this.spawnParticles(bullet.x, bullet.y, "#fbbf24", 4);

              if (obs.hp <= 0) {
                obstacles.splice(k, 1);
                this.awardPoints(obs.points);
                this.spawnParticles(
                  obs.x,
                  obs.y,
                  obs.kind === "barrier" ? "#a855f7" : "#f59e0b",
                  12
                );
                this.sound.playExplosion();
              } else {
                this.sound.playHit();
              }
              break;
            }
          }
        }

        if (bulletConsumed) {
          this.bullets.splice(i, 1);
        }
      }

      // Player vs Bonuses
      for (let i = this.bonuses.length - 1; i >= 0; i -= 1) {
        const bonus = this.bonuses[i];
        if (ns.circlesOverlap(this.player, bonus)) {
          this.applyBonus(bonus);
          this.bonuses.splice(i, 1);
        }
      }

      // Enemy bullets vs Player
      for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
        const eb = this.enemyBullets[i];
        if (ns.circlesOverlap(this.player, eb) && this.invulnerableMs <= 0) {
          this.enemyBullets.splice(i, 1);
          if (this.applyPlayerHit()) {
            return;
          }
        }
      }

      // Enemies vs Player
      for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = this.enemies[i];
        if (ns.circlesOverlap(this.player, enemy) && this.invulnerableMs <= 0) {
          if (enemy.archetype !== ENEMY_ARCHETYPES.BOSS) {
            this.enemies.splice(i, 1);
          }
          if (this.applyPlayerHit()) {
            return;
          }
        }
      }

      // Obstacles vs Player
      for (let i = obstacles.length - 1; i >= 0; i -= 1) {
        const obs = obstacles[i];
        if (this.obstacleOverlapsEntity(this.player, obs) && this.invulnerableMs <= 0) {
          obstacles.splice(i, 1);
          if (this.applyPlayerHit()) {
            return;
          }
        }
      }
    }

    updateEnemies(dtMs, dtSec) {
      for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
        const e = this.enemies[i];
        e.ageSec += dtSec;
        e.pulsePhase += dtSec * 5;

        if (e.archetype === ENEMY_ARCHETYPES.BOSS) {
          if (e.y < 95) {
            e.y = Math.min(95, e.y + Math.abs(e.vy) * dtSec);
          } else {
            e.x += Math.abs(e.vx) * e.sweepDir * dtSec;
            if (e.x >= this.width - 70) {
              e.x = this.width - 70;
              e.sweepDir = -1;
            } else if (e.x <= 70) {
              e.x = 70;
              e.sweepDir = 1;
            }
          }
          e.shootTimerMs -= dtMs;
          if (e.shootTimerMs <= 0 && e.y >= 90) {
            e.shootTimerMs = BOSS_SHOOT_INTERVAL_MS;
            const aim = Math.atan2(this.player.y - e.y, this.player.x - e.x);
            const angles = [aim - 0.18, aim, aim + 0.18];
            for (let a = 0; a < angles.length; a += 1) {
              this.enemyBullets.push(
                ns.createEnemyBullet(
                  e.x,
                  e.y + e.radius,
                  Math.cos(angles[a]) * 260,
                  Math.sin(angles[a]) * 260
                )
              );
            }
          }
        } else if (e.archetype === ENEMY_ARCHETYPES.STRIKER) {
          e.y += e.vy * dtSec;
          e.x = ns.clamp(
            e.baseX + Math.sin(e.ageSec * e.waveFreq) * e.waveAmp,
            e.radius,
            this.width - e.radius
          );
        } else {
          e.x += e.vx * dtSec;
          e.y += e.vy * dtSec;
        }

        if (
          e.archetype !== ENEMY_ARCHETYPES.BOSS &&
          (e.y > this.height + 60 || e.x < -80 || e.x > this.width + 80 || e.y < -90)
        ) {
          this.enemies.splice(i, 1);
        }
      }
    }

    update(rawDtMs, inputState) {
      if (this.state !== GAME_STATES.PLAYING) {
        return;
      }

      const dtMs = ns.clamp(rawDtMs, 0, 100);
      const dtSec = dtMs / 1000;
      const input = inputState || {};

      this.shootCooldownMs = Math.max(0, this.shootCooldownMs - dtMs);
      this.doubleShotRemainingMs = Math.max(0, this.doubleShotRemainingMs - dtMs);
      this.tripleShotRemainingMs = Math.max(0, this.tripleShotRemainingMs - dtMs);
      this.empFlashMs = Math.max(0, this.empFlashMs - dtMs);
      this.invulnerableMs = Math.max(0, this.invulnerableMs - dtMs);

      const worldEvent = this.world.update(dtMs, this.rng, this.width, this.height);
      if (worldEvent.sectorChanged) {
        this.syncUnlocks();
      }

      this.updatePlayer(dtSec, input);

      // Move player bullets
      for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
        const b = this.bullets[i];
        b.x += b.vx * dtSec;
        b.y += b.vy * dtSec;
        if (b.y < -30 || b.y > this.height + 30 || b.x < -30 || b.x > this.width + 30) {
          this.bullets.splice(i, 1);
        }
      }

      // Move enemy bullets
      for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
        const eb = this.enemyBullets[i];
        eb.x += eb.vx * dtSec;
        eb.y += eb.vy * dtSec;
        if (eb.y < -30 || eb.y > this.height + 30 || eb.x < -30 || eb.x > this.width + 30) {
          this.enemyBullets.splice(i, 1);
        }
      }

      // Spawn enemies on deltaTime accumulator (pause normal spam while boss is active)
      this.spawnTimerMs += dtMs;
      if (this.spawnTimerMs >= this.currentSpawnRateMs) {
        this.spawnTimerMs -= this.currentSpawnRateMs;
        if (!this.hasActiveBoss()) {
          this.spawnEnemy();
        }
      }

      this.updateEnemies(dtMs, dtSec);

      // Move bonuses
      for (let i = this.bonuses.length - 1; i >= 0; i -= 1) {
        const bonus = this.bonuses[i];
        bonus.y += bonus.vy * dtSec;
        bonus.pulsePhase += dtSec * 6;
        if (bonus.y > this.height + 40) {
          this.bonuses.splice(i, 1);
        }
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.lifeMs -= dtMs;
        if (p.lifeMs <= 0) {
          this.particles.splice(i, 1);
        }
      }

      this.handleCollisions();
    }
  }

  ns.GAME_STATES = GAME_STATES;
  ns.BONUS_TYPES = BONUS_TYPES;
  ns.ENEMY_ARCHETYPES = ENEMY_ARCHETYPES;
  ns.PLAYER_MODES = PLAYER_MODES;
  ns.SHOOT_COOLDOWN_MS = SHOOT_COOLDOWN_MS;
  ns.INVULNERABILITY_MS = INVULNERABILITY_MS;
  ns.NeonDefenderGame = NeonDefenderGame;
})(typeof window !== "undefined" ? window : globalThis);
