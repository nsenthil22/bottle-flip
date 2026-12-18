/** Deterministic bottle physics. World units are logical canvas pixels. */
export const GRAVITY = 1000;
export const BOTTLE_HALF_WIDTH = 15;
export const BOTTLE_HALF_HEIGHT = 36;
export const FIXED_STEP = 1 / 120;
const TAU = Math.PI * 2;
const EPSILON = 0.0001;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const uprightAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const modulo = (value, divisor) => ((value % divisor) + divisor) % divisor;

function transformed(item, time) {
  const result = { ...item };
  const move = item.move;
  if (move) {
    const axis = move.axis === 'y' ? 'y' : 'x';
    result[axis] += Math.sin(time * move.speed + (move.phase || 0)) * move.amplitude;
  }
  return result;
}

function extents(angle) {
  const c = Math.abs(Math.cos(angle));
  const s = Math.abs(Math.sin(angle));
  return {
    x: c * BOTTLE_HALF_WIDTH + s * BOTTLE_HALF_HEIGHT,
    y: s * BOTTLE_HALF_WIDTH + c * BOTTLE_HALF_HEIGHT,
  };
}

/** SAT intersection between the rotated bottle and an axis-aligned rectangle. */
function intersects(bottle, rectangle) {
  const c = Math.cos(bottle.angle);
  const s = Math.sin(bottle.angle);
  const dx = rectangle.x + rectangle.w / 2 - bottle.x;
  const dy = rectangle.y + rectangle.h / 2 - bottle.y;
  const rw = rectangle.w / 2;
  const rh = rectangle.h / 2;
  const ac = Math.abs(c);
  const as = Math.abs(s);
  return Math.abs(dx) < rw + ac * BOTTLE_HALF_WIDTH + as * BOTTLE_HALF_HEIGHT - EPSILON
    && Math.abs(dy) < rh + as * BOTTLE_HALF_WIDTH + ac * BOTTLE_HALF_HEIGHT - EPSILON
    && Math.abs(dx * c + dy * s) < BOTTLE_HALF_WIDTH + rw * ac + rh * as - EPSILON
    && Math.abs(-dx * s + dy * c) < BOTTLE_HALF_HEIGHT + rw * as + rh * ac - EPSILON;
}

export class GamePhysics {
  constructor(level, onEvent = () => {}) {
    this.onEvent = onEvent;
    this.loadLevel(level);
  }

  loadLevel(level) {
    if (!level?.platforms?.length) throw new Error('A level needs at least one platform.');
    this.level = level;
    this.reset();
  }

  reset() {
    this.state = {
      status: 'ready',
      bottle: { x: 0, y: 0, vx: 0, vy: 0, angle: 0, av: 0 },
      platformIndex: 0,
      checkpointIndex: 0,
      attempts: 0,
      landed: 0,
      flips: 0,
      flightFlips: 0,
      time: 0,
      flightTime: 0,
      failure: '',
      landFlash: 0,
      fragileTime: 0,
    };
    this._checkpointLanded = 0;
    this._checkpointFlips = 0;
    this._angularTravel = 0;
    this._standingOffset = 0;
    this._fragileTime = 0;
    this._attachToPlatform(0, true);
  }

  retry() {
    this.state.status = 'ready';
    this.state.platformIndex = this.state.checkpointIndex;
    this.state.landed = this._checkpointLanded;
    this.state.flips = this._checkpointFlips;
    this.state.flightFlips = 0;
    this.state.flightTime = 0;
    this.state.failure = '';
    this.state.landFlash = 0;
    this.state.fragileTime = 0;
    this._angularTravel = 0;
    this._fragileTime = 0;
    this._attachToPlatform(this.state.checkpointIndex, true);
  }

  _attachToPlatform(index, center = false) {
    const platform = this.getPlatforms()[index];
    if (center) this._standingOffset = platform.w / 2;
    Object.assign(this.state.bottle, {
      x: platform.x + this._standingOffset,
      y: platform.y - BOTTLE_HALF_HEIGHT,
      vx: 0,
      vy: 0,
      angle: 0,
      av: 0,
    });
  }

  launch(power, angleDegrees = 62, spin = 1) {
    if (this.state.status !== 'ready') return false;
    power = clamp(Number.isFinite(power) ? power : 0.5, 0, 1);
    angleDegrees = clamp(Number.isFinite(angleDegrees) ? angleDegrees : 62, 10, 88);
    spin = clamp(Number.isFinite(spin) ? spin : 1, -2, 2);
    const speed = 400 + 400 * power;
    const angle = angleDegrees * Math.PI / 180;
    Object.assign(this.state.bottle, {
      vx: Math.cos(angle) * speed,
      vy: -Math.sin(angle) * speed,
      angle: 0,
      av: (6.2 + 2.5 * power) * spin,
    });
    this.state.status = 'flying';
    this.state.attempts += 1;
    this.state.flightTime = 0;
    this.state.flightFlips = 0;
    this.state.failure = '';
    this._angularTravel = 0;
    this._fragileTime = 0;
    this.onEvent({ type: 'launch', power, angle: angleDegrees, spin, attempts: this.state.attempts });
    return true;
  }

  getPlatforms(time = this.state.time) {
    return this.level.platforms.map((platform, index) => ({ ...transformed(platform, time), index }));
  }

  getObstacles(time = this.state.time) {
    return (this.level.obstacles || []).map(obstacle => {
      const result = transformed(obstacle, time);
      result.active = !obstacle.pulse || obstacle.pulse.period <= 0
        || modulo(time + (obstacle.pulse.phase || 0), obstacle.pulse.period)
          < obstacle.pulse.period * obstacle.pulse.duty;
      return result;
    });
  }

  getWind(time = this.state.time) {
    const wind = this.level.wind;
    return wind ? (wind.strength || 0) + Math.sin(time * (wind.frequency || 0)) * (wind.gust || 0) : 0;
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    let remaining = dt;
    while (remaining > EPSILON) {
      const step = Math.min(FIXED_STEP, remaining);
      this._step(step);
      remaining -= step;
    }
  }

  _step(dt) {
    const state = this.state;
    const previousTime = state.time;
    state.time += dt;
    state.landFlash = Math.max(0, state.landFlash - dt);
    if (state.status === 'ready' || state.status === 'complete') {
      this._attachToPlatform(state.platformIndex);
      // Fragile surfaces create urgency without changing precision requirements.
      if (state.status === 'ready' && this.level.platforms[state.platformIndex].fragile) {
        this._fragileTime += dt;
        state.fragileTime = this._fragileTime;
        if (this._fragileTime > 2.4) this._fail('That shelf gave way. Keep moving!');
      }
      return;
    }

    const bottle = state.bottle;
    const previous = { ...bottle };
    const wind = this.getWind(previousTime + dt / 2);
    bottle.x += bottle.vx * dt + 0.5 * wind * dt * dt;
    bottle.y += bottle.vy * dt + 0.5 * GRAVITY * dt * dt;
    bottle.vx += wind * dt;
    bottle.vy += GRAVITY * dt;
    bottle.angle += bottle.av * dt;
    if (state.status === 'failed') {
      // Keep the miss readable while avoiding unbounded offscreen numbers.
      if (bottle.y > 850) { bottle.y = 850; bottle.vx = 0; bottle.vy = 0; bottle.av = 0; }
      return;
    }
    state.flightTime += dt;
    this._angularTravel += Math.abs(bottle.av * dt);
    state.flightFlips = Math.floor(this._angularTravel / TAU);

    for (const obstacle of this.getObstacles()) {
      if (obstacle.active && intersects(bottle, obstacle)) {
        this._fail(obstacle.type === 'spikes' ? 'Spiked. Find a cleaner arc.'
          : obstacle.type === 'laser' ? 'Laser hit. Watch the pulse.' : 'Clipped the obstacle.');
        return;
      }
    }

    const before = this.getPlatforms(previousTime);
    const now = this.getPlatforms();
    const previousExtent = extents(previous.angle);
    const currentExtent = extents(bottle.angle);
    for (let i = 0; i < now.length; i += 1) {
      const platform = now[i];
      const previousPlatform = before[i];
      const oldBottom = previous.y + previousExtent.y - previousPlatform.y;
      const newBottom = bottle.y + currentExtent.y - platform.y;
      const crossesTop = oldBottom <= EPSILON && newBottom >= -EPSILON;
      if (crossesTop && newBottom - oldBottom > EPSILON) {
        const fraction = clamp(-oldBottom / (newBottom - oldBottom), 0, 1);
        const impact = {
          x: previous.x + (bottle.x - previous.x) * fraction,
          y: previous.y + (bottle.y - previous.y) * fraction,
          angle: previous.angle + (bottle.angle - previous.angle) * fraction,
        };
        const impactPlatform = {
          ...platform,
          x: previousPlatform.x + (platform.x - previousPlatform.x) * fraction,
          y: previousPlatform.y + (platform.y - previousPlatform.y) * fraction,
        };
        const width = extents(impact.angle).x;
        if (impact.x + width > impactPlatform.x + EPSILON
          && impact.x - width < impactPlatform.x + impactPlatform.w - EPSILON) {
          Object.assign(bottle, impact);
          this._land(i, impactPlatform, width, fraction, dt);
          return;
        }
      }
      if (intersects(bottle, platform)) {
        this._fail('Clipped the edge. Give it more clearance.');
        return;
      }
    }
    if (bottle.y - currentExtent.y > 660 || bottle.x + currentExtent.x < -50 || bottle.x - currentExtent.x > 1250) {
      this._fail('Missed the landing. Tune your throw.');
    }
  }

  _land(index, platform, halfWidth, fraction, dt) {
    const state = this.state;
    const bottle = state.bottle;
    const tolerance = this.level.tolerance ?? 0.23;
    const travel = this._angularTravel - Math.abs(bottle.av * dt) * (1 - fraction);
    if (index !== state.platformIndex + 1) {
      this._fail(index <= state.platformIndex ? 'Too short. Reach the next platform.' : 'One platform at a time.');
      return;
    }
    if (Math.abs(uprightAngle(bottle.angle)) > tolerance) {
      this._fail(`${Math.round(Math.abs(uprightAngle(bottle.angle)) * 180 / Math.PI)}° from upright. Adjust your spin.`);
      return;
    }
    // Near a full revolution counts within the same angle tolerance as upright.
    const turns = Math.floor((travel + tolerance) / TAU);
    if (turns < 1) {
      this._fail('Needs a full flip. Add more spin.');
      return;
    }
    if (bottle.x - halfWidth < platform.x - EPSILON || bottle.x + halfWidth > platform.x + platform.w + EPSILON) {
      this._fail('Too close to the edge. Land the whole bottle.');
      return;
    }
    const relativeVy = bottle.vy - (platform.move?.axis === 'y'
      ? Math.cos(state.time * platform.move.speed + (platform.move.phase || 0)) * platform.move.speed * platform.move.amplitude : 0);
    if (relativeVy < -15) {
      this._fail('Caught the rising edge. Wait for the descent.');
      return;
    }
    state.platformIndex = index;
    state.landed += 1;
    state.flips += turns;
    state.flightFlips = turns;
    state.landFlash = 0.7;
    state.status = index === this.level.platforms.length - 1 ? 'complete' : 'ready';
    this._standingOffset = bottle.x - platform.x;
    this._fragileTime = 0;
    state.fragileTime = 0;
    this._attachToPlatform(index);
    this.onEvent({ type: 'land', platformIndex: index, flips: turns, attempts: state.attempts });
    if (platform.checkpoint) {
      state.checkpointIndex = index;
      this._checkpointLanded = state.landed;
      this._checkpointFlips = state.flips;
      this.onEvent({ type: 'checkpoint', platformIndex: index });
    }
    if (state.status === 'complete') this.onEvent({ type: 'complete', attempts: state.attempts, flips: state.flips });
  }

  _fail(reason) {
    if (this.state.status === 'failed' || this.state.status === 'complete') return;
    this.state.status = 'failed';
    this.state.failure = reason;
    // Impact knocks the bottle sideways; the game never silently retries.
    this.state.bottle.vx *= 0.4;
    this.state.bottle.vy = Math.min(this.state.bottle.vy, 40);
    this.state.bottle.av = this.state.bottle.av * 0.55 + 2.4;
    this.onEvent({ type: 'fail', reason, platformIndex: this.state.platformIndex });
  }

  simulateTrajectory(power, angleDegrees = 62, spin = 1, steps = 32) {
    power = clamp(Number.isFinite(power) ? power : 0.5, 0, 1);
    angleDegrees = clamp(Number.isFinite(angleDegrees) ? angleDegrees : 62, 10, 88);
    const speed = 400 + 400 * power;
    const angle = angleDegrees * Math.PI / 180;
    let { x, y } = this.state.bottle;
    let vx = Math.cos(angle) * speed;
    let vy = -Math.sin(angle) * speed;
    const points = [{ x, y }];
    const count = clamp(Math.floor(steps) || 32, 2, 120);
    const dt = 0.022;
    for (let i = 1; i < count; i += 1) {
      const wind = this.getWind(this.state.time + (i - 0.5) * dt);
      x += vx * dt + 0.5 * wind * dt * dt;
      y += vy * dt + 0.5 * GRAVITY * dt * dt;
      vx += wind * dt;
      vy += GRAVITY * dt;
      points.push({ x, y });
    }
    return points;
  }
}
