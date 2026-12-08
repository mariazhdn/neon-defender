(function (globalScope) {
  "use strict";

  const ns = globalScope.NeonDefender;

  function initApp() {
    const config = ns.loadConfig();
    const storage = ns.createStorage();
    const canvas = document.getElementById("game-canvas");
    const renderer = new ns.NeonRenderer(canvas);
    const game = new ns.NeonDefenderGame({
      width: canvas.width,
      height: canvas.height,
      config,
      storage,
    });

    const titleElements = [
      document.getElementById("start-title"),
      document.getElementById("hud-title"),
    ];
    titleElements.forEach((el) => {
      if (el) el.textContent = config.GAME_TITLE;
    });
    document.title = config.GAME_TITLE;

    const ui = {
      hud: document.getElementById("hud"),
      hudHp: document.getElementById("hud-hp"),
      hudScore: document.getElementById("hud-score"),
      hudCombo: document.getElementById("hud-combo"),
      hudComboValue: document.getElementById("hud-combo-value"),
      hudKills: document.getElementById("hud-kills"),
      hudSector: document.getElementById("hud-sector"),
      hudHighScore: document.getElementById("hud-high-score"),
      hudDoubleShot: document.getElementById("hud-double-shot"),
      hudDoubleShotTimer: document.getElementById("hud-double-shot-timer"),
      hudTripleShot: document.getElementById("hud-triple-shot"),
      hudTripleShotTimer: document.getElementById("hud-triple-shot-timer"),
      hudShield: document.getElementById("hud-shield"),
      hudShieldCharges: document.getElementById("hud-shield-charges"),
      btnHudMode: document.getElementById("btn-hud-mode"),
      btnSound: document.getElementById("btn-sound"),
      startScreen: document.getElementById("start-screen"),
      startHighScore: document.getElementById("start-high-score"),
      startBestSector: document.getElementById("start-best-sector"),
      btnModeShip: document.getElementById("btn-mode-ship"),
      btnModeTurret: document.getElementById("btn-mode-turret"),
      skinSelector: document.getElementById("skin-selector"),
      pauseScreen: document.getElementById("pause-screen"),
      btnPauseSound: document.getElementById("btn-pause-sound"),
      gameoverScreen: document.getElementById("gameover-screen"),
      gameoverScore: document.getElementById("gameover-score"),
      gameoverKills: document.getElementById("gameover-kills"),
      gameoverSector: document.getElementById("gameover-sector"),
      gameoverHighScore: document.getElementById("gameover-high-score"),
      gameoverNewRecord: document.getElementById("gameover-new-record"),
      gameoverLeaderboard: document.getElementById("gameover-leaderboard"),
      btnPlay: document.getElementById("btn-play"),
      btnPause: document.getElementById("btn-pause"),
      btnResume: document.getElementById("btn-resume"),
      btnPauseRestart: document.getElementById("btn-pause-restart"),
      btnRestart: document.getElementById("btn-restart"),
    };

    const keys = new Set();
    let mouseDown = false;
    let aimPos = null;

    function buildInputState() {
      return {
        left: keys.has("KeyA") || keys.has("ArrowLeft"),
        right: keys.has("KeyD") || keys.has("ArrowRight"),
        up: keys.has("KeyW") || keys.has("ArrowUp"),
        down: keys.has("KeyS") || keys.has("ArrowDown"),
        shoot: keys.has("Space") || mouseDown,
        aimX: aimPos ? aimPos.x : null,
        aimY: aimPos ? aimPos.y : null,
      };
    }

    function clearHeldInputs() {
      keys.clear();
      mouseDown = false;
    }

    function renderHpPips() {
      const hearts = [];
      for (let i = 0; i < config.PLAYER_MAX_HP; i += 1) {
        if (i < game.player.hp) {
          hearts.push('<span class="hp-pip hp-pip--full" aria-hidden="true"></span>');
        } else {
          hearts.push('<span class="hp-pip" aria-hidden="true"></span>');
        }
      }
      ui.hudHp.innerHTML = `${hearts.join("")}<span class="hp-count">${game.player.hp}/${config.PLAYER_MAX_HP}</span>`;
    }

    function renderSkinSelector() {
      if (!ui.skinSelector || typeof document.createElement !== "function") {
        return;
      }
      ui.skinSelector.innerHTML = "";
      for (let i = 0; i < ns.PLAYER_SKINS.length; i += 1) {
        const skin = ns.PLAYER_SKINS[i];
        const unlocked = game.unlockedSkins.includes(skin.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `chip-btn${game.selectedSkin === skin.id ? " chip-btn--active" : ""}`;
        btn.disabled = !unlocked;
        btn.textContent = unlocked
          ? skin.name
          : `${skin.name} (${skin.unlockScore} оч. / Сектор ${skin.unlockSector})`;
        btn.addEventListener("click", () => {
          if (game.selectSkin(skin.id)) {
            syncUI();
          }
        });
        ui.skinSelector.appendChild(btn);
      }
    }

    function renderLeaderboard() {
      if (!ui.gameoverLeaderboard || typeof document.createElement !== "function") {
        return;
      }
      ui.gameoverLeaderboard.innerHTML = "";
      const entries = game.leaderboard || [];
      if (entries.length === 0) {
        const li = document.createElement("li");
        li.textContent = "Ще немає записів";
        ui.gameoverLeaderboard.appendChild(li);
        return;
      }
      for (let i = 0; i < entries.length; i += 1) {
        const item = entries[i];
        const li = document.createElement("li");
        const modeText = item.mode === "turret" ? "Турель" : "Корабель";
        li.textContent = `${item.score} оч. — ${item.kills} ворогів • Сектор ${item.sector} (${modeText})`;
        ui.gameoverLeaderboard.appendChild(li);
      }
    }

    function syncUI() {
      const state = game.state;
      const theme = game.world.getCurrentTheme();
      const modeLabel = game.playerMode === ns.PLAYER_MODES.TURRET ? "Турель" : "Корабель";
      const soundLabel = `Звук: ${game.sound.isEnabled() ? "Увімк." : "Вимк."}`;

      ui.startScreen.classList.toggle("hidden", state !== ns.GAME_STATES.START);
      ui.pauseScreen.classList.toggle("hidden", state !== ns.GAME_STATES.PAUSED);
      ui.gameoverScreen.classList.toggle("hidden", state !== ns.GAME_STATES.GAMEOVER);
      ui.hud.classList.toggle("hidden", state === ns.GAME_STATES.START);

      ui.startHighScore.textContent = String(game.highScore);
      ui.startBestSector.textContent = String(game.bestSector);
      ui.btnModeShip.classList.toggle("chip-btn--active", game.playerMode === ns.PLAYER_MODES.SHIP);
      ui.btnModeTurret.classList.toggle(
        "chip-btn--active",
        game.playerMode === ns.PLAYER_MODES.TURRET
      );
      renderSkinSelector();

      ui.hudScore.textContent = String(game.score);
      ui.hudKills.textContent = String(game.kills);
      ui.hudSector.textContent = `${game.world.sectorIndex} • ${theme.name}`;
      ui.hudHighScore.textContent = String(game.highScore);
      ui.btnHudMode.textContent = `${modeLabel} (M)`;
      ui.btnSound.textContent = soundLabel;
      ui.btnPauseSound.textContent = soundLabel;
      renderHpPips();

      if (game.comboMultiplier > 1) {
        ui.hudCombo.classList.remove("hidden");
        ui.hudComboValue.textContent = `x${game.comboMultiplier}`;
      } else {
        ui.hudCombo.classList.add("hidden");
      }

      if (game.doubleShotRemainingMs > 0) {
        ui.hudDoubleShot.classList.remove("hidden");
        ui.hudDoubleShotTimer.textContent = `${(game.doubleShotRemainingMs / 1000).toFixed(1)}s`;
      } else {
        ui.hudDoubleShot.classList.add("hidden");
      }

      if (game.tripleShotRemainingMs > 0) {
        ui.hudTripleShot.classList.remove("hidden");
        ui.hudTripleShotTimer.textContent = `${(game.tripleShotRemainingMs / 1000).toFixed(1)}s`;
      } else {
        ui.hudTripleShot.classList.add("hidden");
      }

      if (game.shieldCharges > 0) {
        ui.hudShield.classList.remove("hidden");
        ui.hudShieldCharges.textContent = String(game.shieldCharges);
      } else {
        ui.hudShield.classList.add("hidden");
      }

      if (state === ns.GAME_STATES.GAMEOVER) {
        ui.gameoverScore.textContent = String(game.score);
        ui.gameoverKills.textContent = String(game.kills);
        ui.gameoverSector.textContent = String(game.world.sectorIndex);
        ui.gameoverHighScore.textContent = String(game.highScore);
        ui.gameoverNewRecord.classList.toggle("hidden", !game.isNewRecord);
        renderLeaderboard();
      }
    }

    globalScope.addEventListener("keydown", (event) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
        event.preventDefault();
      }

      if ((event.code === "Escape" || event.code === "KeyP") && !event.repeat) {
        if (game.togglePause()) {
          clearHeldInputs();
          syncUI();
        }
        return;
      }

      if (event.code === "KeyM" && !event.repeat) {
        if (game.togglePlayerMode() !== null) {
          syncUI();
        }
        return;
      }

      keys.add(event.code);
    });

    globalScope.addEventListener("keyup", (event) => {
      keys.delete(event.code);
    });

    globalScope.addEventListener("blur", clearHeldInputs);

    canvas.addEventListener("mousemove", (event) => {
      if (typeof canvas.getBoundingClientRect !== "function") {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      aimPos = {
        x: ((event.clientX - rect.left) / rect.width) * canvas.width,
        y: ((event.clientY - rect.top) / rect.height) * canvas.height,
      };
    });

    canvas.addEventListener("mousedown", (event) => {
      if (event.button === 0 && game.state === ns.GAME_STATES.PLAYING) {
        mouseDown = true;
      }
    });

    globalScope.addEventListener("mouseup", () => {
      mouseDown = false;
    });

    ui.btnModeShip.addEventListener("click", () => {
      game.setPlayerMode(ns.PLAYER_MODES.SHIP);
      syncUI();
    });

    ui.btnModeTurret.addEventListener("click", () => {
      game.setPlayerMode(ns.PLAYER_MODES.TURRET);
      syncUI();
    });

    ui.btnHudMode.addEventListener("click", () => {
      game.togglePlayerMode();
      syncUI();
    });

    ui.btnSound.addEventListener("click", () => {
      game.toggleSound();
      syncUI();
    });

    ui.btnPauseSound.addEventListener("click", () => {
      game.toggleSound();
      syncUI();
    });

    ui.btnPlay.addEventListener("click", () => {
      clearHeldInputs();
      game.startGame();
      syncUI();
    });

    ui.btnPause.addEventListener("click", () => {
      if (game.togglePause()) {
        clearHeldInputs();
        syncUI();
      }
    });

    ui.btnResume.addEventListener("click", () => {
      if (game.state === ns.GAME_STATES.PAUSED) {
        game.togglePause();
        syncUI();
      }
    });

    ui.btnPauseRestart.addEventListener("click", () => {
      clearHeldInputs();
      game.restartGame();
      syncUI();
    });

    ui.btnRestart.addEventListener("click", () => {
      clearHeldInputs();
      game.restartGame();
      syncUI();
    });

    let lastTimestamp = performance.now();

    function frame(now) {
      const dtMs = now - lastTimestamp;
      lastTimestamp = now;

      game.update(dtMs, buildInputState());
      renderer.render(game, dtMs);
      syncUI();

      globalScope.requestAnimationFrame(frame);
    }

    syncUI();
    renderer.render(game, 0);
    globalScope.requestAnimationFrame(frame);
  }

  document.addEventListener("DOMContentLoaded", initApp);
})(window);
