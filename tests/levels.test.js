import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../src/levels.js';
import { GamePhysics } from '../src/physics.js';

// Recorded human-control routes, not an aim solver: [wait seconds, power %, angle °, spin].
// Waiting includes time to prepare the next throw and avoids the actual pulsing hazards.
// Keep these outside the shipped source so the player still has to discover each route.
const routes = [
  [[0.4, 45, 54, 1.23], [0.4, 7, 47, 1.26], [0.4, 49, 59, 1.21], [0.4, 6, 46, 1.27]],
  [[0.4, 47, 51, 1.22], [0.4, 35, 56, 1.27], [0.4, 4, 45, 1.28], [0.4, 44, 57, 1.23]],
  [[0.4, 47, 56, 1.22], [0.4, 3, 50, 1.28], [0.4, 45, 61, 1.23], [0.4, 11, 45, 1.28]],
  [[0.4, 46, 55, 1.22], [0.4, 39, 53, 1.25], [0.4, 1, 43, 1.3], [0.4, 46, 55, 1.22]],
  [[1.0, 59, 70, 0.79], [0.6, 24, 60, 0.94], [0.4, 49, 58, 1.18], [1.0, 12, 45, 1.27]],
  [[0.4, 32, 51, 1.28], [0.4, 65, 61, 1.09], [0.4, 28, 51, 1.3], [0.4, 36, 51, 1.26]],
  [[0.4, 46, 55, 1.19], [0.4, 10, 44, 1.28], [1.2, 67, 71, 0.8], [0.4, 7, 42, 1.26]],
  [[0.4, 41, 55, 1.24], [0.4, 38, 56, 1.25], [0.4, 37, 52, 1.26], [0.4, 38, 52, 1.26]],
];

const finishThrow = game => {
  for (let frame = 0; frame < 180 && game.state.status === 'flying'; frame += 1) {
    game.update(1 / 60);
  }
};

for (const [levelIndex, route] of routes.entries()) {
  const level = levels[levelIndex];
  test(`level ${level.id}, ${level.name}, is completable with rounded controls at 60 fps`, () => {
    const events = [];
    const game = new GamePhysics(level, event => events.push(event));
    assert.equal(route.length, level.platforms.length - 1);

    for (const [index, [wait, power, angle, spin]] of route.entries()) {
      assert.ok(Number.isInteger(power) && power >= 0 && power <= 100);
      assert.ok(Number.isInteger(angle) && angle >= 30 && angle <= 82);
      assert.ok(spin >= 0.75 && spin <= 1.3);
      game.update(wait);
      assert.equal(game.state.status, 'ready', `hop ${index + 1}: ${game.state.failure}`);
      assert.equal(game.launch(power / 100, angle, spin), true);
      finishThrow(game);

      const expected = index === route.length - 1 ? 'complete' : 'ready';
      assert.equal(game.state.status, expected, `hop ${index + 1}: ${game.state.failure}`);
      assert.equal(game.state.platformIndex, index + 1, 'the route visits every platform in order');
      assert.equal(game.state.landed, index + 1);
      assert.equal(game.state.flips, index + 1, 'each landing includes a complete upright revolution');
      assert.equal(game.state.attempts, index + 1);
    }

    assert.equal(game.state.attempts, level.par);
    assert.deepEqual(events.filter(event => event.type === 'land').map(event => event.platformIndex), [1, 2, 3, 4]);
    assert.deepEqual(
      events.filter(event => event.type === 'checkpoint').map(event => event.platformIndex),
      level.platforms.flatMap((platform, index) => platform.checkpoint ? [index] : []),
    );
    assert.equal(events.filter(event => event.type === 'fail').length, 0);
    assert.equal(events.filter(event => event.type === 'complete').length, 1);
    game.update(1);
    assert.equal(game.state.status, 'complete');
    assert.equal(events.filter(event => event.type === 'complete').length, 1);
  });
}

test('Quality Control requires timing: its first recorded arc hits the laser when launched immediately', () => {
  const game = new GamePhysics(levels[4]);
  const [, power, angle, spin] = routes[4][0];
  game.launch(power / 100, angle, spin);
  finishThrow(game);
  assert.equal(game.state.status, 'failed');
  assert.match(game.state.failure, /Laser hit/);
  assert.equal(game.state.platformIndex, 0);
});
