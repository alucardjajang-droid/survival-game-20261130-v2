// Canvas drawing for Ember Isle: island, creatures, firelight and the HUD.

import { clamp, dist } from './rng.js';
import { WORLD_W, WORLD_H, islandFactor } from './world.js';
import { DAY_LEN, NIGHT_LEN, AXE_TIERS, SHELTER_TIERS, PLOT_GROW_TIME } from './game.js';

const AXE_COLORS = ['#b0bec5', '#b0bec5', '#e8eef2', '#ff7043'];
const AXE_GLOW = ['', '', '', 'rgba(255,112,67,0.5)'];

const VIEW_W = 1280;
const VIEW_H = 720;
const FLOWER_COLORS = ['#ff8fb3', '#ffd166', '#c9a7ff', '#ffffff'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0;
    this.camY = 0;
  }

  resize() {
    const wrap = this.canvas.parentElement;
    const scale = Math.min(wrap.clientWidth / VIEW_W, wrap.clientHeight / VIEW_H);
    this.canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
    this.canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  }

  draw(game, input) {
    const ctx = this.ctx;
    const g = game;
    const p = g.player;
    this.camX = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    this.camY = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    this.drawSea(ctx);
    ctx.save();
    ctx.translate(-this.camX, -this.camY);
    this.drawIsland(ctx, g);
    this.drawNodes(ctx, g);
    this.drawPlots(ctx, g);
    this.drawStructures(ctx, g);
    this.drawWolves(ctx, g);
    this.drawPlayer(ctx, g);
    this.drawFloats(ctx, g);
    this.drawParticles(ctx, g);
    ctx.restore();
    this.drawLight(ctx, g);
    this.drawRain(ctx, g);
    this.drawHud(ctx, g);
    if (g.mode === 'title') this.drawTitle(ctx, g);
    if (g.mode === 'paused') this.drawPaused(ctx, g);
    if (g.mode === 'over') this.drawGameOver(ctx, g);
    ctx.restore();
  }

  drawSea(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#1d6a8a');
    grad.addColorStop(1, '#144a66');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = ((i * 173 + 60) % VIEW_H);
      ctx.beginPath();
      for (let x = 0; x <= VIEW_W; x += 32) {
        const yy = y + Math.sin(x * 0.02 + i * 2.1) * 5;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  drawIsland(ctx, g) {
    const w = g.world;
    ctx.fillStyle = '#e8d29a';
    ctx.beginPath();
    ctx.ellipse(w.cx, w.cy, w.rx + 26, w.ry + 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fae4e';
    ctx.beginPath();
    ctx.ellipse(w.cx, w.cy, w.rx, w.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d9c42';
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const x = w.cx + Math.cos(a) * w.rx * 0.86;
      const y = w.cy + Math.sin(a) * w.ry * 0.86;
      ctx.beginPath();
      ctx.ellipse(x, y, 90, 60, a, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const t of w.tufts) {
      ctx.strokeStyle = '#5d8f38';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x + t.lean * 6, t.y - 9);
      ctx.moveTo(t.x + 4, t.y);
      ctx.lineTo(t.x + 4 + t.lean * 6, t.y - 7);
      ctx.stroke();
    }
    for (const f of w.flowers) {
      ctx.fillStyle = FLOWER_COLORS[f.color];
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8d0';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of w.shells) {
      ctx.fillStyle = ['#ffd9c0', '#ffc4d6', '#fff3c4'][s.tint];
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI);
      ctx.fill();
    }
    // Wave foam lapping the sand: arcs along the beach rim, drifting with
    // the game's own clock so the shore always looks alive.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.sin(g.time * 0.35 + i) * 0.05;
      const pulse = Math.sin(g.time * 0.9 + i * 1.7) * 5;
      const x = w.cx + Math.cos(a) * (w.rx + 8 + pulse);
      const y = w.cy + Math.sin(a) * (w.ry + 6 + pulse * 0.7);
      ctx.beginPath();
      ctx.arc(x, y, 16 + (i % 3) * 5, a - 0.5, a + 0.5);
      ctx.stroke();
    }
    for (const m of w.mushrooms) {
      ctx.fillStyle = '#fff8e1';
      ctx.fillRect(m.x - 1.5, m.y - 6 * m.size, 3, 7 * m.size);
      ctx.fillStyle = m.tint === 0 ? '#e53935' : '#fb8c00';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 6 * m.size, 6 * m.size, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(m.x - 2 * m.size, m.y - 8 * m.size, 1.2, 0, Math.PI * 2);
      ctx.arc(m.x + 2 * m.size, m.y - 7 * m.size, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of w.starfish) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.tint === 0 ? '#ff8a65' : '#ffd54f';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const a2 = a + Math.PI / 5;
        ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
        ctx.lineTo(Math.cos(a2) * 3, Math.sin(a2) * 3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const c of w.clouds) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 70 * c.s, 22 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 40 * c.s, c.y + 6, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 42 * c.s, c.y + 8, 40 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawNodes(ctx, g) {
    const w = g.world;
    for (const r of w.rocks) {
      ctx.fillStyle = ['#8d99a5', '#7d8b98', '#9aa7b2'][r.shade];
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 26 * r.size, 19 * r.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(r.x - 6 * r.size, r.y - 6 * r.size, 10 * r.size, 6 * r.size, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,50,60,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r.x - 4 * r.size, r.y - 8 * r.size);
      ctx.lineTo(r.x + 2 * r.size, r.y);
      ctx.lineTo(r.x - 2 * r.size, r.y + 8 * r.size);
      ctx.stroke();
      this.drawHpPips(ctx, r.x, r.y - 30 * r.size, r.hp, 3);
    }
    // Iron veins: grey boulders shot through with rust-orange ore.
    for (const v of w.veins) {
      ctx.fillStyle = '#7e8a94';
      ctx.beginPath();
      ctx.ellipse(v.x, v.y, 26 * v.size, 20 * v.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff8a50';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(v.x - 14 * v.size, v.y - 6);
      ctx.lineTo(v.x - 2 * v.size, v.y - 10 * v.size);
      ctx.lineTo(v.x + 8 * v.size, v.y - 2);
      ctx.moveTo(v.x - 8 * v.size, v.y + 8 * v.size);
      ctx.lineTo(v.x + 4 * v.size, v.y + 4);
      ctx.lineTo(v.x + 14 * v.size, v.y + 10 * v.size);
      ctx.stroke();
      ctx.fillStyle = '#ffb74d';
      ctx.beginPath();
      ctx.arc(v.x - 6 * v.size, v.y - 8 * v.size, 3, 0, Math.PI * 2);
      ctx.arc(v.x + 9 * v.size, v.y + 6 * v.size, 2.5, 0, Math.PI * 2);
      ctx.fill();
      this.drawHpPips(ctx, v.x, v.y - 32 * v.size, v.hp, 3);
      ctx.fillStyle = '#ff8a50';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('IRON', v.x, v.y + 34 * v.size);
    }
    // Flint nodules: pale shards half-buried in the sand.
    for (const f of w.flints) {
      ctx.fillStyle = '#eceff1';
      ctx.beginPath();
      ctx.moveTo(f.x - 12 * f.size, f.y + 6);
      ctx.lineTo(f.x - 2 * f.size, f.y - 12 * f.size);
      ctx.lineTo(f.x + 10 * f.size, f.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b0bec5';
      ctx.beginPath();
      ctx.moveTo(f.x + 2 * f.size, f.y + 8);
      ctx.lineTo(f.x + 12 * f.size, f.y - 4 * f.size);
      ctx.lineTo(f.x + 16 * f.size, f.y + 8);
      ctx.closePath();
      ctx.fill();
      this.drawHpPips(ctx, f.x, f.y - 22 * f.size, f.hp, 2);
      ctx.fillStyle = '#eceff1';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FLINT', f.x, f.y + 24 * f.size);
    }
    for (const b of w.bushes) {
      ctx.fillStyle = '#2f7d32';
      ctx.beginPath();
      ctx.arc(b.x - 10 * b.size, b.y, 13 * b.size, 0, Math.PI * 2);
      ctx.arc(b.x + 10 * b.size, b.y, 13 * b.size, 0, Math.PI * 2);
      ctx.arc(b.x, b.y - 9 * b.size, 14 * b.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#43a047';
      ctx.beginPath();
      ctx.arc(b.x - 4 * b.size, b.y - 12 * b.size, 8 * b.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5a76';
      for (let i = 0; i < b.berries; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * 11 * b.size, b.y - 4 + Math.sin(a) * 8 * b.size, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const t of w.trees) {
      const sway = Math.sin(g.time * 0.8 + t.sway) * 2;
      if (t.variant === 1) {
        // Pine: layered triangles, dark green.
        ctx.fillStyle = '#6d4c41';
        ctx.fillRect(t.x - 4 * t.size, t.y - 4, 8 * t.size, 18);
        ctx.fillStyle = '#1b5e20';
        for (let l = 0; l < 3; l++) {
          const ly = t.y - 8 - l * 14 * t.size;
          const lw = (26 - l * 7) * t.size;
          ctx.beginPath();
          ctx.moveTo(t.x + sway, ly - 16 * t.size);
          ctx.lineTo(t.x - lw, ly + 8);
          ctx.lineTo(t.x + lw, ly + 8);
          ctx.closePath();
          ctx.fill();
        }
      } else if (t.variant === 2) {
        // Birch: pale trunk, light airy crown.
        ctx.fillStyle = '#eceff1';
        ctx.fillRect(t.x - 4 * t.size, t.y - 6, 8 * t.size, 24);
        ctx.fillStyle = '#37474f';
        ctx.fillRect(t.x - 4 * t.size, t.y + 4, 8 * t.size, 2);
        ctx.fillRect(t.x - 4 * t.size, t.y + 12, 8 * t.size, 2);
        ctx.fillStyle = '#7cb342';
        ctx.beginPath();
        ctx.arc(t.x + sway, t.y - 24 * t.size, 22 * t.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9ccc65';
        ctx.beginPath();
        ctx.arc(t.x - 9 * t.size + sway, t.y - 30 * t.size, 13 * t.size, 0, Math.PI * 2);
        ctx.arc(t.x + 9 * t.size + sway, t.y - 28 * t.size, 12 * t.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(t.x - 4 * t.size, t.y - 6, 8 * t.size, 22);
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.arc(t.x + sway, t.y - 22 * t.size, 24 * t.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#43a047';
        ctx.beginPath();
        ctx.arc(t.x - 8 * t.size + sway, t.y - 30 * t.size, 15 * t.size, 0, Math.PI * 2);
        ctx.arc(t.x + 9 * t.size + sway, t.y - 28 * t.size, 14 * t.size, 0, Math.PI * 2);
        ctx.fill();
      }
      this.drawHpPips(ctx, t.x, t.y - 52 * t.size, t.hp, 3);
    }
    // Ancient hardwood trees: huge dark trunks, golden crowns.
    for (const a of w.ancients) {
      const sway = Math.sin(g.time * 0.6 + a.sway) * 2;
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(a.x - 7 * a.size, a.y - 10, 14 * a.size, 34);
      ctx.fillStyle = '#3e2723';
      ctx.fillRect(a.x - 7 * a.size, a.y + 8, 14 * a.size, 3);
      ctx.fillStyle = '#ffb300';
      ctx.beginPath();
      ctx.arc(a.x + sway, a.y - 30 * a.size, 30 * a.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(a.x - 12 * a.size + sway, a.y - 40 * a.size, 18 * a.size, 0, Math.PI * 2);
      ctx.arc(a.x + 13 * a.size + sway, a.y - 38 * a.size, 17 * a.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8f00';
      ctx.beginPath();
      ctx.arc(a.x + sway, a.y - 48 * a.size, 8 * a.size, 0, Math.PI * 2);
      ctx.fill();
      this.drawHpPips(ctx, a.x, a.y - 66 * a.size, a.hp, 3);
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HARDWOOD', a.x, a.y + 40 * a.size);
    }
  }

  drawPlots(ctx, g) {
    for (const pl of g.plots) {
      ctx.fillStyle = '#6d4c41';
      ctx.beginPath();
      ctx.ellipse(pl.x, pl.y + 6, 34, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d4037';
      for (let r = -1; r <= 1; r++) {
        ctx.fillRect(pl.x - 28, pl.y - 2 + r * 7, 56, 3);
      }
      if (pl.stage === 1) {
        ctx.fillStyle = '#fff8e1';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.arc(pl.x + i * 16, pl.y - 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pl.stage === 2) {
        ctx.strokeStyle = '#66bb6a';
        ctx.lineWidth = 2.5;
        for (let i = -1; i <= 1; i++) {
          const x = pl.x + i * 16;
          ctx.beginPath();
          ctx.moveTo(x, pl.y);
          ctx.lineTo(x - 3, pl.y - 10);
          ctx.moveTo(x, pl.y);
          ctx.lineTo(x + 3, pl.y - 12);
          ctx.stroke();
        }
      } else if (pl.stage === 3) {
        ctx.fillStyle = '#2e7d32';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.arc(pl.x + i * 16, pl.y - 8, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pl.stage === 4) {
        ctx.fillStyle = '#2e7d32';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.arc(pl.x + i * 16, pl.y - 8, 10, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ff5a76';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.arc(pl.x + i * 16 - 4, pl.y - 10, 3.2, 0, Math.PI * 2);
          ctx.arc(pl.x + i * 16 + 4, pl.y - 6, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Verdana, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RIPE — press E', pl.x, pl.y - 26);
      } else {
        ctx.fillStyle = '#d7ccc8';
        ctx.font = 'bold 11px Verdana, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('press E to plant', pl.x, pl.y - 22);
      }
    }
  }

  drawParticles(ctx, g) {
    for (const pt of g.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x - this.camX, pt.y - this.camY, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawHpPips(ctx, x, y, hp, max) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 13, y - 3, 26, 6);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x - 12, y - 2, 24 * (hp / max), 4);
  }

  drawStructures(ctx, g) {
    for (const s of g.shelters) {
      const tier = SHELTER_TIERS[s.tier];
      // An upgraded shelter's safe radius, drawn faintly at night so the
      // player can see the ground the wolves will not enter.
      if (tier.safe > 0 && g.isNight()) {
        ctx.strokeStyle = 'rgba(255,213,79,0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(s.x, s.y, tier.safe, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (s.tier === 1) {
        ctx.fillStyle = '#8d6e63';
        ctx.beginPath();
        ctx.moveTo(s.x - 34, s.y + 16);
        ctx.lineTo(s.x, s.y - 30);
        ctx.lineTo(s.x + 34, s.y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#5d4037';
        ctx.beginPath();
        ctx.moveTo(s.x - 12, s.y + 16);
        ctx.lineTo(s.x, s.y - 8);
        ctx.lineTo(s.x + 12, s.y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d7ccc8';
        ctx.fillRect(s.x - 34, s.y + 16, 68, 4);
      } else if (s.tier === 2) {
        // Cabin: plank walls, a door, a pitched shingle roof.
        ctx.fillStyle = '#8d6e63';
        ctx.fillRect(s.x - 30, s.y - 14, 60, 32);
        ctx.strokeStyle = '#6d4c41';
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(s.x + i * 20, s.y - 14);
          ctx.lineTo(s.x + i * 20, s.y + 18);
          ctx.stroke();
        }
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(s.x - 8, s.y - 2, 16, 20);
        ctx.fillStyle = '#795548';
        ctx.beginPath();
        ctx.moveTo(s.x - 38, s.y - 12);
        ctx.lineTo(s.x, s.y - 42);
        ctx.lineTo(s.x + 38, s.y - 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a1887f';
        ctx.fillRect(s.x - 38, s.y - 12, 76, 4);
      } else {
        // Fortified Lodge: bigger cabin, palisade posts and a torch.
        ctx.fillStyle = '#8d6e63';
        ctx.fillRect(s.x - 36, s.y - 18, 72, 38);
        ctx.strokeStyle = '#6d4c41';
        ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(s.x + i * 15, s.y - 18);
          ctx.lineTo(s.x + i * 15, s.y + 20);
          ctx.stroke();
        }
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(s.x - 9, s.y - 2, 18, 22);
        ctx.fillStyle = '#795548';
        ctx.beginPath();
        ctx.moveTo(s.x - 46, s.y - 16);
        ctx.lineTo(s.x, s.y - 50);
        ctx.lineTo(s.x + 46, s.y - 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a1887f';
        ctx.fillRect(s.x - 46, s.y - 16, 92, 4);
        ctx.fillStyle = '#6d4c41';
        for (let i = -3; i <= 3; i++) {
          const px = s.x + i * 16;
          ctx.beginPath();
          ctx.moveTo(px - 3, s.y + 26);
          ctx.lineTo(px, s.y + 8);
          ctx.lineTo(px + 3, s.y + 26);
          ctx.closePath();
          ctx.fill();
        }
        const fl = Math.sin(g.time * 9) * 2;
        ctx.fillStyle = '#ff9800';
        ctx.beginPath();
        ctx.moveTo(s.x + 44, s.y - 34 - fl);
        ctx.quadraticCurveTo(s.x + 50, s.y - 22, s.x + 44, s.y - 18);
        ctx.quadraticCurveTo(s.x + 38, s.y - 22, s.x + 44, s.y - 34 - fl);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${tier.name}  •  Lv${s.tier}`, s.x, s.y + 34);
    }
    for (const f of g.fires) {
      const flick = Math.sin(f.flick) * 3;
      ctx.fillStyle = '#6d4c41';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 8, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(f.x - 12, f.y + 6);
      ctx.lineTo(f.x + 12, f.y - 2);
      ctx.moveTo(f.x + 12, f.y + 6);
      ctx.lineTo(f.x - 12, f.y - 2);
      ctx.stroke();
      ctx.fillStyle = '#ff9800';
      ctx.beginPath();
      ctx.moveTo(f.x, f.y - 26 - flick);
      ctx.quadraticCurveTo(f.x + 12, f.y - 8, f.x + 6, f.y + 4);
      ctx.quadraticCurveTo(f.x, f.y + 8, f.x - 6, f.y + 4);
      ctx.quadraticCurveTo(f.x - 12, f.y - 8, f.x, f.y - 26 - flick);
      ctx.fill();
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath();
      ctx.moveTo(f.x, f.y - 16 - flick * 0.6);
      ctx.quadraticCurveTo(f.x + 7, f.y - 4, f.x + 3, f.y + 4);
      ctx.quadraticCurveTo(f.x, f.y + 6, f.x - 3, f.y + 4);
      ctx.quadraticCurveTo(f.x - 7, f.y - 4, f.x, f.y - 16 - flick * 0.6);
      ctx.fill();
    }
  }

  drawWolves(ctx, g) {
    for (const w of g.wolves) {
      const flash = w.flash > 0;
      ctx.save();
      ctx.translate(w.x, w.y);
      const bob = Math.sin(w.phase) * 2;
      const dir = w.vx >= 0 ? 1 : -1;
      // Four running legs, swinging in pairs.
      ctx.strokeStyle = flash ? '#ffffff' : '#4a5a6a';
      ctx.lineWidth = 3.5;
      for (const [lx, ph] of [[-12, 0], [-4, Math.PI], [8, Math.PI], [14, 0]]) {
        ctx.beginPath();
        ctx.moveTo(lx, 6 + bob * 0.5);
        ctx.lineTo(lx + Math.sin(w.phase * 1.6 + ph) * 5, 13);
        ctx.stroke();
      }
      ctx.fillStyle = flash ? '#ffffff' : '#5d6d7e';
      ctx.beginPath();
      ctx.ellipse(0, bob, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#6e7f92';
      ctx.beginPath();
      ctx.ellipse(0, bob + 3, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#5d6d7e';
      ctx.beginPath();
      ctx.arc(16 * dir, -6 + bob, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10 * dir, -14 + bob);
      ctx.lineTo(13 * dir, -22 + bob);
      ctx.lineTo(17 * dir, -13 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a5a6a';
      ctx.beginPath();
      ctx.moveTo(-20, -2 + bob);
      ctx.lineTo(-32, -10 + bob + Math.sin(w.phase * 1.4) * 3);
      ctx.lineTo(-28, 2 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5f5f5';
      ctx.beginPath();
      ctx.ellipse(24 * dir, -4 + bob, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyes glow at night so the threat reads in the dark.
      ctx.fillStyle = g.isNight() ? '#ffea00' : '#ff5252';
      ctx.beginPath();
      ctx.arc(18 * dir, -8 + bob, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c3e50';
      for (let i = 0; i < w.hp; i++) {
        ctx.fillRect(-12 + i * 9, -30 + bob, 7, 3);
      }
      ctx.restore();
    }
  }

  drawPlayer(ctx, g) {
    const p = g.player;
    const ctx2 = ctx;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.hurtCd > 0 && Math.floor(g.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(g.time * 2) * 1;
    const legA = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
    const legB = p.moving ? Math.sin(p.walkPhase + Math.PI) * 5 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Boots and legs, stepping with the walk cycle.
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(-7 + legA * 0.4, 6 + bob * 0.4, 5, 9);
    ctx.fillRect(2 + legB * 0.4, 6 + bob * 0.4, 5, 9);
    ctx.fillStyle = '#4e342e';
    ctx.fillRect(-7 + legA * 0.4, 2 + bob * 0.4, 5, 6);
    ctx.fillRect(2 + legB * 0.4, 2 + bob * 0.4, 5, 6);
    // Green tunic with a leather belt.
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.ellipse(0, 0 + bob, 13, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-12, -2 + bob, 24, 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-2, -2 + bob, 4, 4);
    // Head with a straw hat.
    ctx.fillStyle = '#8d6e63';
    ctx.beginPath();
    ctx.arc(0, -20 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcc80';
    ctx.beginPath();
    ctx.arc(-4, -20 + bob, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -20 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.ellipse(0, -26 + bob, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffca28';
    ctx.beginPath();
    ctx.arc(0, -28 + bob, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(-7, -27 + bob, 14, 2);
    // The axe in hand, coloured by tier — the Ember Axe glows.
    const axeColor = AXE_COLORS[p.axeTier];
    if (p.axeTier === 3) {
      ctx.fillStyle = AXE_GLOW[3];
      ctx.beginPath();
      ctx.arc(p.face > 0 ? 26 : -26, -8 + bob, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.swing > 0) {
      const a = -1.2 + (0.28 - p.swing) * 9;
      ctx2.save();
      ctx2.rotate(p.face > 0 ? a : Math.PI - a);
      ctx2.strokeStyle = '#8d6e63';
      ctx2.lineWidth = 4;
      ctx2.beginPath();
      ctx2.moveTo(10, 0);
      ctx2.lineTo(30, -6);
      ctx2.stroke();
      ctx2.fillStyle = axeColor;
      ctx2.beginPath();
      ctx2.moveTo(30, -12);
      ctx2.lineTo(40, -6);
      ctx2.lineTo(30, 0);
      ctx2.closePath();
      ctx2.fill();
      ctx2.restore();
    } else {
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(p.face > 0 ? 10 : -16, -4 + bob, 6, 12);
      ctx.fillStyle = axeColor;
      ctx.beginPath();
      ctx.moveTo(p.face > 0 ? 16 : -16, -10 + bob);
      ctx.lineTo(p.face > 0 ? 24 : -24, -6 + bob);
      ctx.lineTo(p.face > 0 ? 16 : -16, -2 + bob);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawFloats(ctx, g) {
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.textAlign = 'center';
    for (const f of g.floats) {
      ctx.globalAlpha = clamp(f.t, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - this.camX, f.y - this.camY);
    }
    ctx.globalAlpha = 1;
  }

  drawLight(ctx, g) {
    const light = g.daylight();
    const night = 1 - light;
    if (night <= 0.02 && g.fires.length === 0) return;
    ctx.save();
    if (night > 0.02) {
      // Dawn glows amber, dusk turns violet, deep night is cold blue.
      const tint = g.clock < 10 ? '80,40,10' : g.isNight() ? '8,12,38' : '30,20,60';
      ctx.fillStyle = `rgba(${tint},${(night * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    for (const f of g.fires) {
      const fx = f.x - this.camX;
      const fy = f.y - this.camY;
      const r = 190 + Math.sin(f.flick) * 12;
      const grad = ctx.createRadialGradient(fx, fy, 10, fx, fy, r);
      grad.addColorStop(0, 'rgba(255,190,80,0.55)');
      grad.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(fx - r, fy - r, r * 2, r * 2);
    }
    if (g.isNight()) {
      // A pale moon hangs over the island at night.
      const mx = VIEW_W - 110;
      const my = 150;
      const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 60);
      glow.addColorStop(0, 'rgba(240,244,255,0.5)');
      glow.addColorStop(1, 'rgba(240,244,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(mx - 60, my - 60, 120, 120);
      ctx.fillStyle = '#f4f6ff';
      ctx.beginPath();
      ctx.arc(mx, my, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(180,190,210,0.6)';
      ctx.beginPath();
      ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2);
      ctx.arc(mx + 9, my + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawRain(ctx, g) {
    if (g.rain <= 0) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(180,210,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const x = (i * 173 + g.time * 320) % (VIEW_W + 40) - 20;
      const y = (i * 97 + g.time * 520) % (VIEW_H + 40) - 20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  bar(ctx, x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#263238';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  drawHud(ctx, g) {
    const p = g.player;
    ctx.save();
    ctx.fillStyle = 'rgba(10,25,35,0.72)';
    ctx.fillRect(0, 0, VIEW_W, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('EMBER ISLE', 14, 26);
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillStyle = '#ffd166';
    const phase = g.isNight() ? 'NIGHT — wolves hunt' : 'DAY — gather & build';
    ctx.fillText(`Day ${g.day}  •  ${phase}`, 14, 46);
    const dayFrac = g.clock / DAY_LEN;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(200, 34, 150, 8);
    ctx.fillStyle = g.isNight() ? '#7c4dff' : '#ffd54f';
    ctx.fillRect(200, 34, 150 * dayFrac, 8);
    ctx.fillStyle = '#fff';
    ctx.font = '11px Verdana, sans-serif';
    ctx.fillText(g.isNight() ? 'night' : 'day', 356, 42);

    this.bar(ctx, 420, 12, 170, 18, p.hp / 100, '#e53935', `HP ${Math.ceil(p.hp)}`);
    this.bar(ctx, 420, 36, 170, 18, p.hunger / 100, '#fb8c00', `Hunger ${Math.ceil(p.hunger)}`);

    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`Score ${g.score}`, 620, 26);
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillStyle = '#cfd8dc';
    ctx.fillText(`Wolves driven off: ${g.kills}   Gathered: ${g.gathered}`, 620, 46);

    const inv = [
      ['Wood', p.wood, '#c98f4e'],
      ['Stone', p.stone, '#b0bec5'],
      ['Berries', p.berries, '#ff6b81'],
    ];
    let ix = 940;
    for (const [label, n, color] of inv) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(ix, 10, 100, 44);
      ctx.fillStyle = color;
      ctx.font = 'bold 16px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${n}`, ix + 50, 30);
      ctx.fillStyle = '#eceff1';
      ctx.font = '11px Verdana, sans-serif';
      ctx.fillText(label, ix + 50, 46);
      ix += 108;
    }

    // Second strip: found materials, gear tiers and the next upgrade.
    // Shown only while playing, so it never crowds the title or end cards.
    if (g.mode === 'playing' || g.mode === 'paused') {
    ctx.fillStyle = 'rgba(10,25,35,0.6)';
    ctx.fillRect(0, 64, VIEW_W, 24);
    const axe = AXE_TIERS[p.axeTier];
    const shelterTier = g.shelters.length > 0
      ? Math.max(...g.shelters.map((s) => s.tier))
      : 1;
    const shelterName = SHELTER_TIERS[shelterTier].name;
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Axe: ${axe.name} (Lv${p.axeTier})   •   Shelter: ${shelterName} (Lv${shelterTier})`, 14, 81);
    const mats = [
      ['Iron', p.iron, '#ff8a50'],
      ['Flint', p.flint, '#eceff1'],
      ['Hardwood', p.hardwood, '#ffd54f'],
    ];
    let mx = 420;
    for (const [label, n, color] of mats) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mx, 76, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '13px Verdana, sans-serif';
      ctx.fillText(`${label} ${n}`, mx + 9, 81);
      mx += 100;
    }
    const nextAxe = AXE_TIERS[p.axeTier + 1];
    const nextShelter = SHELTER_TIERS[shelterTier + 1];
    let hint = '';
    if (nextAxe) hint = `Next axe: ${nextAxe.name} (${Object.entries(nextAxe.cost).map(([k, v]) => `${v} ${k}`).join(', ')}) — key 4 at fire`;
    else if (nextShelter) hint = `Next shelter: ${nextShelter.name} (${Object.entries(nextShelter.cost).map(([k, v]) => `${v} ${k}`).join(', ')}) — key 5`;
    else hint = 'Gear fully forged — the isle is yours.';
    ctx.fillStyle = '#b0bec5';
    ctx.font = '13px Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(hint, VIEW_W - 14, 81);
    ctx.textAlign = 'left';
    }

    ctx.fillStyle = 'rgba(10,25,35,0.72)';
    ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
    ctx.fillStyle = '#eceff1';
    ctx.font = '13px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move  •  E gather / plant / harvest  •  Click near a wolf: swing axe  •  1 campfire  •  2 shelter  •  4 forge axe at fire  •  5 upgrade shelter  •  6 till plot  •  3 eat berries  •  P pause', 12, VIEW_H - 12);

    ctx.textAlign = 'left';
    ctx.font = '14px Verdana, sans-serif';
    let my = 110;
    for (const m of g.messages) {
      ctx.globalAlpha = clamp(m.t, 0, 1);
      ctx.fillStyle = 'rgba(10,25,35,0.7)';
      const wdt = ctx.measureText(m.text).width + 18;
      ctx.fillRect(12, my - 16, wdt, 22);
      ctx.fillStyle = '#fffde7';
      ctx.fillText(m.text, 21, my);
      my += 26;
    }
    ctx.globalAlpha = 1;
    const shelter = g.nearestShelter();
    if (shelter && g.isNight()) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press E beside your shelter to sleep till dawn', VIEW_W / 2, VIEW_H - 48);
    }
    ctx.restore();
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,20,30,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  drawTitle(ctx, g) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,15,25,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.panel(ctx, 270, 66, 740, 574);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 56px Verdana, sans-serif';
    ctx.fillText('EMBER ISLE', VIEW_W / 2, 148);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.fillText('Survive the Night', VIEW_W / 2, 186);
    ctx.font = '16px Verdana, sans-serif';
    ctx.fillStyle = '#eceff1';
    const lines = [
      'You wake alone on a small island. By day, gather wood,',
      'stone and berries. Build a campfire and a shelter.',
      'When night falls the wolves come out — stay in the light,',
      'keep your belly full, and live to see another dawn.',
      '',
      'WASD / arrows — move      E or click — gather, plant, harvest',
      'Click near a wolf — swing your axe',
      '1 — campfire    2 — shelter    3 — eat berries',
      '4 — forge a better axe at a campfire    5 — upgrade shelter',
      '6 — till a garden plot (4 wood), E to plant & harvest',
      'E beside a shelter at night — sleep till dawn      P — pause',
      '',
      'Seek upgrade materials: iron on the north-west ridge,',
      'flint on the beach, hardwood from golden ancients.',
    ];
    let y = 224;
    for (const line of lines) {
      ctx.fillText(line, VIEW_W / 2, y);
      y += 23;
    }
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 20px Verdana, sans-serif';
    ctx.fillText('Press ENTER or click to begin', VIEW_W / 2, 608);
    ctx.restore();
  }

  drawPaused(ctx, g) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,15,25,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.panel(ctx, 440, 250, 400, 200);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px Verdana, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 320);
    ctx.font = '16px Verdana, sans-serif';
    ctx.fillText('Press P to keep surviving', VIEW_W / 2, 360);
    ctx.fillText(`Day ${g.day}  •  Score ${g.score}`, VIEW_W / 2, 392);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${AXE_TIERS[g.player.axeTier].name}  •  Iron ${g.player.iron}  Flint ${g.player.flint}  Hardwood ${g.player.hardwood}`, VIEW_W / 2, 420);
    ctx.restore();
  }

  drawGameOver(ctx, g) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,5,8,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.panel(ctx, 330, 120, 620, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5252';
    ctx.font = 'bold 48px Verdana, sans-serif';
    ctx.fillText('THE ISLE CLAIMS YOU', VIEW_W / 2, 200);
    ctx.fillStyle = '#fff';
    ctx.font = '20px Verdana, sans-serif';
    ctx.fillText(`You survived ${g.day - 1} night${g.day - 1 === 1 ? '' : 's'} on Ember Isle.`, VIEW_W / 2, 252);
    ctx.font = '18px Verdana, sans-serif';
    ctx.fillStyle = '#eceff1';
    ctx.fillText(`Final score: ${g.score}`, VIEW_W / 2, 290);
    ctx.fillText(`Wolves driven off: ${g.kills}    •    Resources gathered: ${g.gathered}`, VIEW_W / 2, 322);
    ctx.fillText(`Wood ${g.player.wood}   Stone ${g.player.stone}   Berries ${g.player.berries}`, VIEW_W / 2, 354);
    const shelterTier = g.shelters.length > 0
      ? Math.max(...g.shelters.map((s) => s.tier))
      : 1;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`Axe: ${AXE_TIERS[g.player.axeTier].name}   •   Shelter: ${SHELTER_TIERS[shelterTier].name}`, VIEW_W / 2, 386);
    ctx.fillStyle = '#eceff1';
    ctx.fillText(`Iron ${g.player.iron}   Flint ${g.player.flint}   Hardwood ${g.player.hardwood}   •   Plots tilled: ${g.plotsBuilt}   Harvests: ${g.harvests}`, VIEW_W / 2, 418);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 20px Verdana, sans-serif';
    ctx.fillText('Press R to try again', VIEW_W / 2, 478);
    ctx.font = '15px Verdana, sans-serif';
    ctx.fillStyle = '#b0bec5';
    ctx.fillText('Gather by day. Forge, build, plant. Eat. Endure the night.', VIEW_W / 2, 512);
    ctx.restore();
  }
}
