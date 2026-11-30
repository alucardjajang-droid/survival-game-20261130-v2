// Deterministic screenshot states for Ember Isle, driven by ?shot=.
// start: title screen. play: mid-game at dusk with a fire, a shelter and a
// wolf closing in. farm: a tended garden, an upgraded axe and shelter, and
// the materials the island hides. end: the game-over screen after two hard
// nights.

import { makeWolf } from './entities.js';

export function applyShot(game, shot) {
  game.shot = shot;
  if (shot === 'start') {
    game.mode = 'title';
    return;
  }
  if (shot === 'play') {
    game.mode = 'playing';
    game.day = 2;
    game.clock = 96; // dusk: the light is going, night is close
    game.score = 340;
    game.gathered = 21;
    game.kills = 1;
    const p = game.player;
    p.x = game.world.cx + 60;
    p.y = game.world.cy + 30;
    p.hp = 82;
    p.hunger = 64;
    p.wood = 12;
    p.stone = 7;
    p.berries = 5;
    p.iron = 2;
    p.flint = 1;
    p.hardwood = 1;
    p.axeTier = 2;
    game.fires.push({ x: p.x + 70, y: p.y + 40, lit: true, flick: 0 });
    game.shelters.push({ x: p.x - 90, y: p.y + 60, tier: 2 });
    game.plots.push({ x: p.x - 40, y: p.y + 120, stage: 3, t: 10 });
    game.plots.push({ x: p.x + 30, y: p.y + 130, stage: 4, t: 0 });
    game.plotsBuilt = 2;
    const w = makeWolf(p.x + 220, p.y - 60, 3);
    w.state = 'hunt';
    game.wolves.push(w);
    const w2 = makeWolf(p.x - 260, p.y + 140, 3);
    w2.state = 'stalk';
    game.wolves.push(w2);
    game.say('Dusk on day 2 — the wolves are coming. Stay near your fire!');
    game.say('Campfire built — wolves keep their distance from its light.');
    return;
  }
  if (shot === 'farm') {
    game.mode = 'playing';
    game.day = 3;
    game.clock = 40; // bright morning: the garden reads clearly
    game.score = 520;
    game.gathered = 48;
    game.kills = 3;
    game.harvests = 2;
    const p = game.player;
    p.x = game.world.cx + 40;
    p.y = game.world.cy + 20;
    p.hp = 94;
    p.hunger = 78;
    p.wood = 9;
    p.stone = 6;
    p.berries = 7;
    p.iron = 4;
    p.flint = 2;
    p.hardwood = 3;
    p.axeTier = 3;
    game.fires.push({ x: p.x + 90, y: p.y + 50, lit: true, flick: 0 });
    game.shelters.push({ x: p.x - 110, y: p.y + 70, tier: 3 });
    game.plots.push({ x: p.x - 60, y: p.y + 110, stage: 4, t: 0 });
    game.plots.push({ x: p.x + 10, y: p.y + 120, stage: 3, t: 22 });
    game.plots.push({ x: p.x + 80, y: p.y + 110, stage: 2, t: 5 });
    game.plots.push({ x: p.x + 140, y: p.y + 60, stage: 1, t: 30 });
    game.plotsBuilt = 4;
    game.say('Morning on day 3 — the garden is ripe. Press E to harvest!');
    game.say('Ember Axe forged — it gathers twice as fast and hits twice as hard.');
    return;
  }
  if (shot === 'end') {
    game.mode = 'over';
    game.day = 3;
    game.score = 610;
    game.gathered = 34;
    game.kills = 3;
    game.harvests = 1;
    game.plotsBuilt = 2;
    const p = game.player;
    p.hp = 0;
    p.hunger = 8;
    p.wood = 4;
    p.stone = 2;
    p.berries = 0;
    p.iron = 1;
    p.flint = 1;
    p.hardwood = 0;
    p.axeTier = 2;
    game.fires.push({ x: p.x + 60, y: p.y + 30, lit: true, flick: 0 });
    game.shelters.push({ x: p.x - 100, y: p.y + 50, tier: 2 });
    game.wolves.push(makeWolf(p.x + 90, p.y - 40, 3));
    return;
  }
  game.mode = 'title';
}
