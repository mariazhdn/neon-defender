(function (globalScope) {
  "use strict";

  const ns = (globalScope.NeonDefender = globalScope.NeonDefender || {});

  class NeonRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.gridOffset = 0;
      this.nebulaOffset = 0;
      this.stars = this.createStars(75, canvas.width, canvas.height);
    }

    createStars(count, width, height) {
      const stars = [];
      for (let i = 0; i < count; i += 1) {
        stars.push({
          x: (i * 197) % width,
          y: (i * 313) % height,
          size: (i % 3) + 1,
          speedFactor: 0.2 + (i % 4) * 0.22,
          alpha: 0.25 + (i % 5) * 0.14,
        });
      }
      return stars;
    }

    updateBackground(dtSec, height, scrollSpeed) {
      const speed = scrollSpeed || 120;
      this.gridOffset = (this.gridOffset + dtSec * speed * 0.45) % 48;
      this.nebulaOffset = (this.nebulaOffset + dtSec * speed * 0.25) % height;
      for (let i = 0; i < this.stars.length; i += 1) {
        const s = this.stars[i];
        s.y += speed * s.speedFactor * dtSec;
        if (s.y > height) {
          s.y = -4;
        }
      }
    }

    render(game, dtMs) {
      const ctx = this.ctx;
      const width = game.width;
      const height = game.height;
      const theme = game.world.getCurrentTheme();
      const skin = ns.getSkinById(game.selectedSkin);

      if (game.state === ns.GAME_STATES.PLAYING) {
        this.updateBackground(Math.min(dtMs, 100) / 1000, height, game.config.WORLD_SCROLL_SPEED);
      }

      // Sector sky gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, theme.bgTop);
      bgGrad.addColorStop(1, theme.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Nebula band scrolling continuously
      ctx.fillStyle = theme.nebulaColor;
      ctx.beginPath();
      ctx.arc(width * 0.28, this.nebulaOffset, 180, 0, Math.PI * 2);
      ctx.arc(width * 0.74, (this.nebulaOffset + height * 0.5) % height, 210, 0, Math.PI * 2);
      ctx.fill();

      // Sector neon grid
      ctx.strokeStyle = theme.gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 48) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = this.gridOffset; y <= height; y += 48) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Parallax stars
      for (let i = 0; i < this.stars.length; i += 1) {
        const s = this.stars[i];
        ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      // World Obstacles
      const obstacles = game.world.obstacles;
      for (let i = 0; i < obstacles.length; i += 1) {
        this.drawObstacle(ctx, obstacles[i]);
      }

      // Bonuses
      for (let i = 0; i < game.bonuses.length; i += 1) {
        this.drawBonus(ctx, game.bonuses[i]);
      }

      // Player Bullets
      const boostedShot = game.tripleShotRemainingMs > 0 || game.doubleShotRemainingMs > 0;
      for (let i = 0; i < game.bullets.length; i += 1) {
        this.drawBullet(ctx, game.bullets[i], boostedShot, game.tripleShotRemainingMs > 0, skin);
      }

      // Enemy Bullets
      const enemyBullets = game.enemyBullets || [];
      for (let i = 0; i < enemyBullets.length; i += 1) {
        this.drawEnemyBullet(ctx, enemyBullets[i]);
      }

      // Enemies
      for (let i = 0; i < game.enemies.length; i += 1) {
        this.drawEnemy(ctx, game.enemies[i]);
      }

      // Particles
      for (let i = 0; i < game.particles.length; i += 1) {
        const p = game.particles[i];
        const alpha = Math.max(0, p.lifeMs / p.maxLifeMs);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // EMP shockwave ring
      if (game.empFlashMs > 0) {
        const progress = 1 - game.empFlashMs / 450;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = "#67e8f9";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(game.player.x, game.player.y, 30 + progress * width * 0.75, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Player (Ship or Turret)
      if (game.state !== ns.GAME_STATES.START) {
        this.drawPlayer(
          ctx,
          game.player,
          game.invulnerableMs,
          boostedShot,
          game.shieldCharges > 0,
          skin
        );
      }

      // Sector transition banner
      if (game.world.sectorBannerMs > 0 && game.state === ns.GAME_STATES.PLAYING) {
        this.drawSectorBanner(ctx, width, game.world.sectorIndex, theme, game.world.sectorBannerMs);
      }
    }

    drawSectorBanner(ctx, width, sectorIndex, theme, bannerMs) {
      const alpha = Math.min(1, bannerMs / 500);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(6, 10, 24, 0.8)";
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.5;
      const boxW = 340;
      const boxH = 44;
      const boxX = (width - boxW) / 2;
      const boxY = 66;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      ctx.fillStyle = theme.accent;
      ctx.font = "bold 15px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`СЕКТОР ${sectorIndex}: ${theme.name.toUpperCase()}`, width / 2, boxY + boxH / 2);
      ctx.restore();
    }

    drawPlayer(ctx, player, invulnerableMs, hasBoostedShot, hasShield, skin) {
      if (invulnerableMs > 0 && Math.floor(invulnerableMs / 90) % 2 === 0) {
        ctx.globalAlpha = 0.35;
      }

      const strokeColor = hasBoostedShot ? "#fde047" : skin.hullStroke;

      ctx.save();
      ctx.translate(player.x, player.y);

      if (hasShield) {
        ctx.strokeStyle = "rgba(96, 165, 250, 0.85)";
        ctx.fillStyle = "rgba(96, 165, 250, 0.12)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (player.mode === ns.PLAYER_MODES.TURRET) {
        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(player.aimAngle + Math.PI / 2);
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.fillRect(-5, -24, 10, 20);
        ctx.strokeRect(-5, -24, 10, 20);
        ctx.restore();

        ctx.fillStyle = skin.coreColor;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = skin.bulletColor;
        ctx.beginPath();
        ctx.moveTo(-6, 15);
        ctx.lineTo(0, 26);
        ctx.lineTo(6, 15);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(17, 14);
        ctx.lineTo(6, 10);
        ctx.lineTo(-6, 10);
        ctx.lineTo(-17, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = skin.coreColor;
        ctx.beginPath();
        ctx.arc(0, -2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }

    drawBullet(ctx, bullet, isBoosted, isTriple, skin) {
      ctx.fillStyle = isTriple ? "#f472b6" : isBoosted ? "#fde047" : skin.bulletColor;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    drawEnemyBullet(ctx, bullet) {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fecaca";
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    drawEnemy(ctx, enemy) {
      const r = enemy.radius;
      const type = enemy.archetype || "scout";

      ctx.save();
      ctx.translate(enemy.x, enemy.y);

      if (type === "boss") {
        ctx.fillStyle = "#2b091c";
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, r);
        ctx.lineTo(r * 0.95, 0);
        ctx.lineTo(r * 0.7, -r * 0.85);
        ctx.lineTo(-r * 0.7, -r * 0.85);
        ctx.lineTo(-r * 0.95, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();

        // Boss health bar
        const barW = r * 2.2;
        const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fillRect(-barW / 2, -r - 14, barW, 6);
        ctx.fillStyle = "#f43f5e";
        ctx.fillRect(-barW / 2, -r - 14, barW * hpRatio, 6);
      } else if (type === "bruiser") {
        ctx.fillStyle = "#3b1708";
        ctx.strokeStyle = "#fb923c";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const ang = (i / 6) * Math.PI * 2;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fdba74";
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === "striker") {
        ctx.fillStyle = "#2b0f35";
        ctx.strokeStyle = "#e879f9";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, r);
        ctx.lineTo(r, -r * 0.7);
        ctx.lineTo(0, -r * 0.35);
        ctx.lineTo(-r, -r * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#330a18";
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, r);
        ctx.lineTo(r * 0.85, -r * 0.55);
        ctx.lineTo(0, -r * 0.9);
        ctx.lineTo(-r * 0.85, -r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }

    drawObstacle(ctx, obstacle) {
      ctx.save();
      ctx.translate(obstacle.x, obstacle.y);

      if (obstacle.kind === "barrier") {
        const hw = obstacle.width / 2;
        const hh = obstacle.height / 2;
        ctx.fillStyle = "rgba(168, 85, 247, 0.25)";
        ctx.strokeStyle = obstacle.hp < obstacle.maxHp ? "#f472b6" : "#c084fc";
        ctx.lineWidth = 2;
        ctx.fillRect(-hw, -hh, obstacle.width, obstacle.height);
        ctx.strokeRect(-hw, -hh, obstacle.width, obstacle.height);

        ctx.fillStyle = "#e879f9";
        ctx.fillRect(-hw, -hh - 2, 8, obstacle.height + 4);
        ctx.fillRect(hw - 8, -hh - 2, 8, obstacle.height + 4);
      } else {
        ctx.rotate(obstacle.rotation);
        const r = obstacle.radius;
        ctx.fillStyle = "#1f1612";
        ctx.strokeStyle = obstacle.hp < obstacle.maxHp ? "#fde047" : "#f59e0b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        const sides = 7;
        for (let i = 0; i < sides; i += 1) {
          const ang = (i / sides) * Math.PI * 2;
          const rad = i % 2 === 0 ? r : r * 0.78;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }

    drawBonus(ctx, bonus) {
      const styleMap = {
        hp: { color: "#34d399", label: "+HP" },
        double_shot: { color: "#facc15", label: "2X" },
        triple_shot: { color: "#f472b6", label: "3X" },
        shield: { color: "#60a5fa", label: "SHD" },
        emp: { color: "#67e8f9", label: "EMP" },
      };
      const style = styleMap[bonus.type] || styleMap.hp;
      const scale = 1 + Math.sin(bonus.pulsePhase) * 0.08;

      ctx.save();
      ctx.translate(bonus.x, bonus.y);
      ctx.scale(scale, scale);

      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = style.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, bonus.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = style.color;
      ctx.font = "bold 9px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.label, 0, 1);

      ctx.restore();
    }
  }

  ns.NeonRenderer = NeonRenderer;
})(typeof window !== "undefined" ? window : globalThis);
