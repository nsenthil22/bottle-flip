# Flip Side

A handcrafted browser bottle-flip game with eight increasingly demanding courses. Built with vanilla JavaScript, Canvas, and Web Audio; no build step or package installation needed.

## Play locally

```sh
node server.js
```

Open http://localhost:4175. Use `PORT=4180 node server.js` to choose another port.

## Controls

- Drag down and back anywhere in the playfield; release to launch in the opposite direction.
- Set power, angle, and spin with the sliders, then press **FLIP IT**.
- Hold **Space** to charge; release to throw. Power oscillates, so timing matters.
- **← / →** adjust launch angle; **Q / E** adjust spin.
- **R** retries from the latest checkpoint. **Shift + R** restarts the course.
- **P / Escape** pauses, **M** toggles sound.

Visit every platform in order, with at least one full revolution per throw. The whole bottle must land on the surface within 10–14 degrees of upright, depending on the course. Misses restart after a short delay. Green checkpoints preserve progress; fragile surfaces last 2.4 seconds. Watch moving shelves, wind direction, and laser pulses.

Every course is available immediately. Best throw counts and earned stars are saved locally in the browser. Four throws earns three stars, eight or fewer earns two, and completing a course always earns one.

## Verify

```sh
node --test tests/*.test.js
```

The suite tests rotated collisions, full support, minimum rotation, sequential landings, checkpoints, moving platforms, hazards, wind, frame-rate consistency, and fragile surfaces. It also completes all eight levels using rounded human control settings, including laser timing.

`src/physics.js` is independent from rendering. `src/levels.js` defines courses, `src/scenery.js` draws the environments, and `src/main.js` connects input, animation, sound, and saved progress. All artwork is drawn in code. Google Fonts enhances the typography when connected; local font fallbacks keep the game usable offline once served.
