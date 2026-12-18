import test from 'node:test';
import assert from 'node:assert/strict';
import { GamePhysics, BOTTLE_HALF_HEIGHT } from '../src/physics.js';

const platforms = () => [
  { x: 60, y: 500, w: 100, h: 24 },
  { x: 350, y: 500, w: 140, h: 24 },
];
const makeGame = (extras = {}, events = []) => new GamePhysics({ platforms: platforms(), ...extras }, event => events.push(event));
const finishThrow = game => {
  for (let step = 0; step < 420 && game.state.status === 'flying'; step += 1) game.update(1 / 120);
};
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);

test('a full upright flip completes a real ballistic jump and emits events once', () => {
  const events = [];
  const game = makeGame({}, events);
  assert.equal(game.launch(0.5, 62, 0.8), true);
  assert.equal(game.launch(0.5, 62, 0.8), false);
  finishThrow(game);
  assert.equal(game.state.status, 'complete');
  assert.equal(game.state.platformIndex, 1);
  assert.equal(game.state.attempts, 1);
  assert.equal(game.state.flips, 1);
  assert.equal(game.state.landed, 1);
  near(game.state.bottle.y, 500 - BOTTLE_HALF_HEIGHT);
  assert.deepEqual(events.map(event => event.type), ['launch', 'land', 'complete']);
  game.update(0.5);
  assert.equal(events.length, 3);
});

test('a sideways landing fails with a useful rotation error', () => {
  const game = makeGame();
  game.launch(0.5, 62, 1);
  finishThrow(game);
  assert.equal(game.state.status, 'failed');
  assert.match(game.state.failure, /\d+° from upright/);
});

test('an upright throw without any full flip does not count as a landing', () => {
  const game = makeGame();
  game.launch(0.5, 62, 0);
  finishThrow(game);
  assert.equal(game.state.status, 'failed');
  assert.match(game.state.failure, /full flip/);
});

test('a near-edge landing requires support beneath the entire rotated bottle', () => {
  const game = makeGame({ platforms: [platforms()[0], { x: 405, y: 500, w: 80, h: 24 }] });
  game.launch(0.5, 62, 0.8);
  finishThrow(game);
  assert.equal(game.state.status, 'failed');
  assert.match(game.state.failure, /whole bottle/);
});

test('platforms must be completed in order', () => {
  const game = makeGame({ platforms: [platforms()[0], { x: 200, y: 180, w: 70, h: 24 }, platforms()[1]] });
  game.launch(0.5, 62, 0.8);
  finishThrow(game);
  assert.equal(game.state.status, 'failed');
  assert.match(game.state.failure, /One platform at a time/);
});

test('retry returns to the last earned checkpoint and preserves throw count', () => {
  const events = [];
  const game = makeGame({ platforms: [platforms()[0], { ...platforms()[1], checkpoint: true }, { x: 680, y: 500, w: 150, h: 24 }] }, events);
  game.launch(0.5, 62, 0.8);
  finishThrow(game);
  assert.equal(game.state.status, 'ready');
  assert.equal(game.state.checkpointIndex, 1);
  assert.equal(events.filter(event => event.type === 'checkpoint').length, 1);
  game.launch(0.5, 62, 1);
  finishThrow(game);
  assert.equal(game.state.status, 'failed');
  game.retry();
  assert.equal(game.state.status, 'ready');
  assert.equal(game.state.attempts, 2);
  assert.equal(game.state.platformIndex, 1);
  assert.equal(game.state.flips, 1);
  assert.equal(game.state.landed, 1);
  near(game.state.bottle.x, 420);
  game.reset();
  assert.equal(game.state.checkpointIndex, 0);
  assert.equal(game.state.attempts, 0);
});

test('a successful landing follows a horizontal moving platform without snapping to center', () => {
  const game = makeGame({ platforms: [platforms()[0], { ...platforms()[1], move: { axis: 'x', amplitude: 20, speed: 2 } }, { x: 700, y: 500, w: 140, h: 24 }] });
  game.launch(0.5, 62, 0.8);
  finishThrow(game);
  assert.equal(game.state.status, 'ready');
  const offset = game.state.bottle.x - game.getPlatforms()[1].x;
  assert.ok(Math.abs(offset - 70) > 5);
  game.update(0.35);
  near(game.state.bottle.x - game.getPlatforms()[1].x, offset);
});

test('vertical moving platform collision uses its current top and follows it after landing', () => {
  const game = makeGame({ platforms: [platforms()[0], { ...platforms()[1], move: { axis: 'y', amplitude: 25, speed: 2 } }] });
  game.launch(0.5, 62, 0.77);
  finishThrow(game);
  assert.equal(game.state.status, 'complete');
  game.update(0.3);
  near(game.state.bottle.y + BOTTLE_HALF_HEIGHT, game.getPlatforms()[1].y);
});

test('active thin hazards catch a throw even with a large frame delta', () => {
  const game = makeGame({ obstacles: [{ x: 250, y: 200, w: 4, h: 300, type: 'laser' }] });
  game.launch(0.5, 62, 0.8);
  game.update(1.5);
  assert.equal(game.state.status, 'failed');
  assert.match(game.state.failure, /Laser hit/);
});

test('pulse-off hazards can be traversed and moving hazard positions are time-dependent', () => {
  const game = makeGame({ obstacles: [{ x: 250, y: 200, w: 4, h: 300, type: 'laser', pulse: { period: 4, duty: 0.1, phase: 1 }, move: { axis: 'x', amplitude: 10, speed: 2 } }] });
  assert.equal(game.getObstacles()[0].active, false);
  game.launch(0.5, 62, 0.8);
  finishThrow(game);
  assert.equal(game.state.status, 'complete');
  near(game.getObstacles()[0].x, 250 + Math.sin(game.state.time * 2) * 10);
  assert.equal(game.getObstacles(3.1)[0].active, true);
});

test('wind and the aiming arc predict the same ballistic motion without mutating state', () => {
  const game = makeGame({ wind: { strength: 70, gust: 0, frequency: 1 } });
  const before = structuredClone(game.state);
  const points = game.simulateTrajectory(0.5, 62, 0.8, 11);
  assert.deepEqual(game.state, before);
  game.launch(0.5, 62, 0.8);
  game.update(0.22);
  near(game.state.bottle.x, points.at(-1).x);
  near(game.state.bottle.y, points.at(-1).y);
});

test('substepping gives the same flight and collision result across frame rates', () => {
  const a = makeGame();
  const b = makeGame();
  a.launch(0.5, 62, 0.8);
  b.launch(0.5, 62, 0.8);
  a.update(1.2);
  for (let i = 0; i < 144; i += 1) b.update(1 / 120);
  assert.equal(a.state.status, b.state.status);
  near(a.state.bottle.x, b.state.bottle.x);
  near(a.state.bottle.y, b.state.bottle.y);
  near(a.state.time, b.state.time);
});

test('fragile landings give time to launch and collapse after a delay', () => {
  const game = makeGame({ platforms: [platforms()[0], { ...platforms()[1], fragile: true }, { x: 680, y: 500, w: 150, h: 24 }] });
  game.launch(0.5, 62, 0.8);
  finishThrow(game);
  assert.equal(game.state.status, 'ready');
  game.update(2);
  assert.equal(game.state.status, 'ready');
  game.update(0.5);
  assert.equal(game.state.status, 'failed');
  assert.match(game.state.failure, /gave way/);
});

test('different refresh rates and jittered frames preserve the landing under gusting wind', () => {
  const results = [];
  for (const frames of [[1 / 30], [1 / 90], [1 / 144], [1 / 240], [0.011, 0.026, 0.006, 0.016, 0.039]]) {
    const game = makeGame({ wind: { strength: 12, gust: 35, frequency: 1.3 } });
    game.launch(0.5, 62, 0.8);
    for (let i = 0; i < 1000 && game.state.status === 'flying'; i += 1) game.update(frames[i % frames.length]);
    assert.equal(game.state.status, 'complete');
    assert.equal(game.state.flips, 1);
    results.push(game.state.bottle.x);
  }
  for (const x of results) near(x, results[0], 0.02);
});
