// Everything in this file is decorative. The physics surface is the top of a platform.
const W = 1200;
const H = 640;

const palettes = {
  loft: { wall: '#f3eadc', bottom: '#e9ddcb', ink: '#a2917f', floor: '#e4d6c2', glass: '#d9e5dc', dark: false },
  greenhouse: { wall: '#e7ecda', bottom: '#d4dfc5', ink: '#8f9c80', floor: '#c6d2b6', glass: '#d5e1d0', dark: false },
  rooftop: { wall: '#e7e9e2', bottom: '#eadbce', ink: '#929d9d', floor: '#c9c9bd', glass: '#dee8e2', dark: false },
  warehouse: { wall: '#e9ddd1', bottom: '#d5c4b6', ink: '#a39385', floor: '#c1ad99', glass: '#e3dacb', dark: false },
  lab: { wall: '#e8eeeb', bottom: '#dae5e1', ink: '#99ada8', floor: '#cddbd7', glass: '#d7e9e5', dark: false },
  night: { wall: '#25383d', bottom: '#35484a', ink: '#647575', floor: '#273a3b', glass: '#223b42', dark: true },
  arcade: { wall: '#35344b', bottom: '#4e4155', ink: '#75677c', floor: '#302e41', glass: '#292a43', dark: true },
  summit: { wall: '#dde7e6', bottom: '#edf0e5', ink: '#9fafad', floor: '#cad4cb', glass: '#dde8e5', dark: false },
};

function rr(ctx, x, y, w, h, r = 0, fill, stroke) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + q);
  ctx.lineTo(x + w, y + h - q);
  ctx.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  ctx.lineTo(x + q, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - q);
  ctx.lineTo(x, y + q);
  ctx.quadraticCurveTo(x, y, x + q, y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill, rotation = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}

function arch(ctx, x, y, w, h) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, 0);
  ctx.lineTo(x + w, y + h); ctx.closePath();
}

function skyline(ctx, x, y, w, h, color, seed = 1) {
  ctx.fillStyle = color;
  for (let i = 0; i < 16; i++) {
    const bw = w / 13;
    const bh = h * (0.24 + ((i * 31 + seed * 13) % 17) / 23);
    const bx = x + i * w / 15;
    ctx.fillRect(bx, y + h - bh, bw, bh);
    if (i % 4 === 0) ctx.fillRect(bx + bw * 0.44, y + h - bh - 13, 2, 14);
  }
}

function archedWindow(ctx, x, y, w, h, palette, night = false) {
  ctx.save();
  arch(ctx, x - 8, y - 8, w + 16, h + 16);
  ctx.fillStyle = night ? '#243438' : '#dccfbb'; ctx.fill();
  arch(ctx, x, y, w, h);
  ctx.fillStyle = palette.glass; ctx.fill();
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, night ? '#243f48' : '#d7e4de');
  sky.addColorStop(1, night ? '#57767b' : '#f0e1cc');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  circle(ctx, x + w * 0.7, y + h * 0.38, w * 0.2, night ? '#eee3b9' : '#d89573');
  if (night) {
    for (let i = 0; i < 17; i++) circle(ctx, x + ((i * 53 + 19) % w), y + 20 + ((i * 29) % (h * 0.55)), 1, '#bbc9c6');
  } else {
    ellipse(ctx, x + 35, y + h * 0.5, 58, 4, '#e6e9dc');
    ellipse(ctx, x + w - 23, y + h * 0.23, 52, 3, '#e8ede3');
  }
  skyline(ctx, x - 18, y + h * 0.56, w + 18, h * 0.44, night ? '#46666a' : '#c1cec1', 3);
  skyline(ctx, x - 8, y + h * 0.69, w + 40, h * 0.31, night ? '#324b50' : '#a9baaf', 7);
  if (night) {
    ctx.fillStyle = '#d8be83';
    for (let i = 0; i < 26; i++) ctx.fillRect(x + ((i * 37) % w), y + h * 0.76 + ((i * 11) % 54), 3, 5);
  }
  ctx.restore();
  arch(ctx, x, y, w, h);
  ctx.strokeStyle = night ? '#76928d' : '#faf4e8'; ctx.lineWidth = 5; ctx.stroke();
  line(ctx, x + w / 2, y + 2, x + w / 2, y + h, night ? '#76928d' : '#faf4e8', 5);
  line(ctx, x + 2, y + h * 0.61, x + w - 2, y + h * 0.61, night ? '#76928d' : '#faf4e8', 5);
  rr(ctx, x - 13, y + h + 2, w + 26, 9, 2, night ? '#526c69' : '#c7b9a5');
  line(ctx, x - 13, y + h + 2, x + w + 13, y + h + 2, night ? '#83968b' : '#f8f2e5', 2);
}

function poster(ctx, x, y, text = ['TAKE', 'THE', 'LEAP'], dark = false) {
  ctx.save();
  rr(ctx, x + 5, y + 5, 122, 161, 2, dark ? '#203238' : '#d9cebc');
  rr(ctx, x, y, 122, 161, 1, dark ? '#657770' : '#b7a18b');
  rr(ctx, x + 5, y + 5, 112, 151, 0, dark ? '#c6c5ac' : '#f8f2e5');
  circle(ctx, x + 61, y + 66, 37, dark ? '#a9775a' : '#dfb295');
  ctx.fillStyle = dark ? '#344340' : '#746957';
  ctx.font = '700 24px "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  text.forEach((s, i) => ctx.fillText(s, x + 61, y + 54 + i * 27));
  line(ctx, x + 42, y + 139, x + 80, y + 139, dark ? '#697469' : '#b4a28b', 1);
  ctx.restore();
}

function pendant(ctx, x, y, dark = false) {
  line(ctx, x, 0, x, y, dark ? '#6d7a76' : '#bbae9c', 2);
  ctx.beginPath(); ctx.moveTo(x - 44, y + 27); ctx.quadraticCurveTo(x - 32, y - 9, x, y - 12);
  ctx.quadraticCurveTo(x + 32, y - 9, x + 44, y + 27); ctx.closePath();
  ctx.fillStyle = dark ? '#96826c' : '#b7a88a'; ctx.fill();
  ellipse(ctx, x, y + 27, 44, 5, dark ? '#e0bc78' : '#e0d1ad');
  circle(ctx, x, y + 29, 5, '#f8ecc9');
  if (dark) {
    const glow = ctx.createRadialGradient(x, y + 35, 1, x, y + 35, 120);
    glow.addColorStop(0, 'rgba(245,210,147,.08)'); glow.addColorStop(1, 'rgba(245,210,147,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 120, y - 85, 240, 240);
  }
}

function plant(ctx, x, base, size = 1, dark = false, time = 0) {
  ctx.save(); ctx.translate(x, base); ctx.scale(size, size);
  const leaves = dark ? ['#465b50', '#52694f', '#647457'] : ['#8d9d7e', '#a8af88', '#778e72'];
  ellipse(ctx, 2, 3, 39, 7, dark ? 'rgba(14,27,28,.2)' : 'rgba(110,94,71,.1)');
  for (let i = 0; i < 7; i++) {
    const dx = Math.sin(i * 2.47) * (25 + i * 2);
    const top = -69 - i * 11;
    const sway = Math.sin(time * 0.45 + i) * 1.4;
    ctx.beginPath(); ctx.moveTo(0, -27); ctx.quadraticCurveTo(dx * 0.5, top * 0.4, dx + sway, top);
    ctx.strokeStyle = leaves[2]; ctx.lineWidth = 2; ctx.stroke();
    ellipse(ctx, dx + sway - (i % 2 ? 7 : -7), top + 8, 9, 24, leaves[i % 3], dx * 0.018 + (i % 2 ? -0.35 : 0.35));
  }
  ctx.beginPath(); ctx.moveTo(-22, -34); ctx.lineTo(22, -34); ctx.lineTo(16, 1); ctx.lineTo(-16, 1); ctx.closePath();
  ctx.fillStyle = dark ? '#8e6854' : '#bd8d72'; ctx.fill();
  rr(ctx, -24, -36, 48, 8, 2, dark ? '#a17a61' : '#cd9f7e');
  line(ctx, -12, -24, -9, -5, dark ? '#a17a61' : '#d2aa8c', 2);
  ctx.restore();
}

function floor(ctx, palette, lines = true) {
  const fill = ctx.createLinearGradient(0, 590, 0, H);
  fill.addColorStop(0, palette.floor); fill.addColorStop(1, palette.bottom);
  ctx.fillStyle = fill; ctx.fillRect(0, 590, W, 50);
  line(ctx, 0, 589, W, 589, palette.dark ? '#52605b' : '#c6baa6');
  line(ctx, 0, 593, W, 593, palette.dark ? '#3a4b48' : '#eae1d1');
  if (lines) {
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 8; i++) line(ctx, i * 185 - 25, 593, i * 205 - 110, H, palette.ink);
    line(ctx, 0, 621, W, 621, palette.ink);
    ctx.globalAlpha = 1;
  }
}

function loft(ctx, p, time, dark = false) {
  // Architectural lines stay light so the solid platform edges read immediately.
  line(ctx, 64, 0, 64, 588, dark ? '#354a4b' : '#e6dbc9');
  line(ctx, 1121, 0, 1121, 588, dark ? '#354a4b' : '#e6dbc9');
  line(ctx, 64, 24, 1121, 24, dark ? '#3a4f50' : '#e9e0d1');
  poster(ctx, 143, 114, ['TAKE', 'THE', 'LEAP'], dark);
  pendant(ctx, 450, 99, dark);
  archedWindow(ctx, 672, 75, 226, 277, p, dark);
  if (!dark) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(673, 362); ctx.lineTo(899, 362); ctx.lineTo(1100, 589); ctx.lineTo(833, 589); ctx.closePath();
    ctx.fillStyle = 'rgba(255,248,223,.16)'; ctx.fill(); ctx.restore();
  }
  floor(ctx, p);
  plant(ctx, 49, 590, 1.04, dark, time);
  plant(ctx, 1155, 590, 1.26, dark, time);
  // Two unobtrusive wall switches give the room a human scale.
  rr(ctx, 1008, 298, 15, 24, 2, dark ? '#3d5252' : '#e8dece', dark ? '#607270' : '#d2c5b1');
  line(ctx, 1015, 304, 1015, 315, dark ? '#71857d' : '#f8f0e1', 2);
}

function greenhouse(ctx, p, time) {
  // A conservatory with big glazed ribs and soft distant foliage.
  const glass = ctx.createLinearGradient(0, 0, 0, 490);
  glass.addColorStop(0, '#dce8d8'); glass.addColorStop(1, '#edf0de');
  ctx.fillStyle = glass; ctx.fillRect(70, 35, 1060, 410);
  circle(ctx, 897, 139, 57, '#e8d5a2');
  for (let i = 0; i < 13; i++) {
    const x = i * 104 + 10;
    ellipse(ctx, x, 409 + Math.sin(i * 2) * 15, 88, 95 + i % 3 * 19, i % 2 ? '#c5d3b9' : '#d0ddc3');
  }
  ctx.fillStyle = '#d2ddc7'; ctx.fillRect(0, 443, W, 145);
  for (let x = 70; x <= 1130; x += 212) {
    line(ctx, x, 35, x, 445, '#a8b69c', 6);
    line(ctx, x + 3, 35, x + 3, 445, '#eff0de', 2);
  }
  line(ctx, 70, 193, 1130, 193, '#a8b69c', 5);
  line(ctx, 70, 35, 1130, 35, '#a8b69c', 7);
  line(ctx, 70, 445, 1130, 445, '#a8b69c', 7);
  line(ctx, 70, 35, 255, -30, '#a8b69c', 5);
  line(ctx, 1130, 35, 945, -30, '#a8b69c', 5);
  ctx.save(); ctx.globalAlpha = 0.5;
  plant(ctx, 13, 512, 1.55, false, time); plant(ctx, 1193, 505, 1.9, false, time);
  ctx.restore();
  floor(ctx, p);
  plant(ctx, 54, 590, 0.9, false, time); plant(ctx, 1150, 590, 1.2, false, time);
  ctx.save(); ctx.fillStyle = '#92a18a'; ctx.font = '11px monospace'; ctx.fillText('CONSERVATORY  /  02', 90, 473); ctx.restore();
}

function rooftop(ctx, p, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, 590);
  sky.addColorStop(0, '#cddeda'); sky.addColorStop(0.68, '#eddfcf'); sky.addColorStop(1, '#e4cdbb');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 590);
  circle(ctx, 934, 140, 62, '#ddaa87');
  ellipse(ctx, 192 + Math.sin(time * 0.02) * 16, 129, 114, 7, '#e3e9de');
  ellipse(ctx, 662 + Math.sin(time * 0.03) * 9, 76, 78, 5, '#e0e8dd');
  skyline(ctx, -40, 274, 1290, 230, '#b7c4be', 2);
  skyline(ctx, -5, 365, 1250, 165, '#9facaa', 6);
  ctx.save(); ctx.globalAlpha = 0.4;
  for (let i = 0; i < 30; i++) {
    const bx = (i * 137) % W;
    line(ctx, bx, 456, bx, 518, '#d9dbcb', 3);
  }
  ctx.restore();
  rr(ctx, 0, 539, W, 51, 0, '#c2c0b3');
  rr(ctx, 0, 537, W, 7, 0, '#d5d1c2');
  for (let x = 0; x < W; x += 210) line(ctx, x, 547, x, 589, '#afaea3');
  floor(ctx, p);
  // A weather mast at the very edge keeps the playable route clear.
  line(ctx, 38, 410, 38, 590, '#8d9d97', 3);
  line(ctx, 24, 432, 53, 432, '#8d9d97', 2);
  const wave = Math.sin(time * 3) * 6;
  ctx.beginPath(); ctx.moveTo(40, 414); ctx.lineTo(82, 424 + wave); ctx.lineTo(40, 434); ctx.closePath();
  ctx.fillStyle = '#c88668'; ctx.fill();
  line(ctx, 68, 422 + wave * 0.7, 66, 430 + wave * 0.3, '#e9d3b9', 3);
}

function warehouse(ctx, p) {
  ctx.fillStyle = '#ded0c2'; ctx.fillRect(0, 0, W, 589);
  ctx.save(); ctx.globalAlpha = 0.28;
  for (let row = 0; row < 11; row++) {
    const yy = row * 56 + 17;
    line(ctx, 0, yy, W, yy, '#ad9786');
    for (let col = 0; col < 10; col++) line(ctx, col * 151 - row % 2 * 75, yy, col * 151 - row % 2 * 75, yy + 56, '#ad9786');
  }
  ctx.restore();
  for (const x of [72, 980]) {
    rr(ctx, x, 60, 148, 208, 0, '#acb5ab', '#9e9d90');
    ctx.save(); ctx.beginPath(); ctx.rect(x + 5, 65, 138, 198); ctx.clip();
    skyline(ctx, x, 150, 170, 120, '#a4ac9f'); ctx.restore();
    line(ctx, x + 74, 62, x + 74, 266, '#d4c8b5', 6);
    line(ctx, x + 2, 161, x + 146, 161, '#d4c8b5', 6);
  }
  line(ctx, 303, 0, 303, 589, '#c7b6a4', 13);
  line(ctx, 304, 0, 304, 589, '#e9ddca', 2);
  line(ctx, 903, 0, 903, 589, '#c7b6a4', 13);
  line(ctx, 904, 0, 904, 589, '#e9ddca', 2);
  pendant(ctx, 612, 94);
  ctx.save(); ctx.fillStyle = '#b09d88'; ctx.font = '700 59px sans-serif'; ctx.fillText('04', 486, 253);
  ctx.font = '10px monospace'; ctx.fillText('PRECISION STORAGE CO.', 488, 277); ctx.restore();
  floor(ctx, p, false);
  line(ctx, 0, 608, 1200, 608, '#bca994');
}

function lab(ctx, p, time) {
  for (let x = 40; x < 1200; x += 224) {
    line(ctx, x, 0, x, 589, '#d1deda');
    rr(ctx, x + 21, 42, 170, 6, 3, '#fbfdf6');
  }
  line(ctx, 0, 300, W, 300, '#d0deda');
  rr(ctx, 88, 101, 211, 177, 13, '#cfddda');
  rr(ctx, 96, 109, 195, 161, 8, '#bed1ce');
  ctx.save(); ctx.strokeStyle = '#dcebe1'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 170; i++) {
    const yy = 189 + Math.sin(i * 0.08 + time * 0.5) * 15 * Math.sin(i * 0.018);
    if (!i) ctx.moveTo(109 + i, yy); else ctx.lineTo(109 + i, yy);
  }
  ctx.stroke(); ctx.fillStyle = '#718f89'; ctx.font = '10px monospace';
  ctx.fillText('ROTATION STUDY', 111, 137); ctx.fillText('ω  /  360°', 111, 247); ctx.restore();
  rr(ctx, 733, 58, 290, 258, 15, '#d1e0da', '#bfd1c9');
  rr(ctx, 743, 68, 270, 238, 10, '#e1eae1');
  // Oversized molecular wall graphic is intentionally delicate.
  const nodes = [[793, 160, 24], [888, 122, 17], [946, 207, 33], [832, 258, 18]];
  line(ctx, 793, 160, 888, 122, '#c4d8cb', 5);
  line(ctx, 888, 122, 946, 207, '#c4d8cb', 5);
  line(ctx, 946, 207, 832, 258, '#c4d8cb', 5);
  line(ctx, 832, 258, 793, 160, '#c4d8cb', 5);
  nodes.forEach(([x, y, r]) => { circle(ctx, x, y, r, '#c2d6c6'); circle(ctx, x - r / 4, y - r / 4, r / 3, '#d9e4d6'); });
  floor(ctx, p);
  ctx.save(); ctx.globalAlpha = 0.55; plant(ctx, 1164, 590, 1, false, time); ctx.restore();
}

function arcade(ctx, p, time) {
  ctx.save(); ctx.globalAlpha = 0.14;
  for (let y = 28; y < 590; y += 44) line(ctx, 0, y, W, y, '#ab8faa');
  for (let x = 27; x < 1200; x += 64) line(ctx, x, 0, x, 590, '#ab8faa');
  ctx.restore();
  // A glowing outlined sunset and horizon, without busy foreground machines.
  ctx.save();
  const glow = ctx.createRadialGradient(802, 207, 20, 802, 207, 290);
  glow.addColorStop(0, 'rgba(217,133,134,.12)'); glow.addColorStop(1, 'rgba(217,133,134,0)');
  ctx.fillStyle = glow; ctx.fillRect(512, 0, 580, 500);
  circle(ctx, 802, 189, 87, '#a97889');
  ctx.fillStyle = p.wall;
  for (let i = 0; i < 6; i++) ctx.fillRect(710, 210 + i * 13, 184, 3 + i * 0.8);
  ctx.restore();
  ctx.save(); ctx.strokeStyle = '#89708c'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(608, 318); ctx.lineTo(681, 230); ctx.lineTo(766, 326); ctx.lineTo(862, 270); ctx.lineTo(1017, 340); ctx.stroke();
  ctx.strokeStyle = '#b38c95'; ctx.beginPath(); ctx.moveTo(673, 312); ctx.lineTo(719, 277); ctx.lineTo(752, 308); ctx.stroke();
  ctx.restore();
  rr(ctx, 125, 108, 256, 110, 10, '#3b344c', '#816477');
  ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#d8a594'; ctx.font = '700 31px sans-serif';
  ctx.shadowColor = '#b88281'; ctx.shadowBlur = 12 + Math.sin(time * 1.3) * 2;
  ctx.fillText('ONE MORE', 253, 157); ctx.fillText('TRY.', 253, 190); ctx.restore();
  line(ctx, 0, 494, W, 494, '#7d6a81');
  for (let i = 0; i < 10; i++) line(ctx, 600 + (i - 5) * 69, 494, (i - 4) * 225, 590, '#574b65');
  for (let y = 513; y < 590; y += 24) line(ctx, 0, y, W, y, '#574b65');
  floor(ctx, p, false);
}

function mountain(ctx, points, fill) {
  ctx.beginPath(); ctx.moveTo(0, 590);
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(W, 590); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function summit(ctx, p, time) {
  circle(ctx, 914, 107, 47, '#f1e4c6');
  ellipse(ctx, 245, 105, 155, 6, '#edf1e8');
  ellipse(ctx, 691, 63, 109, 4, '#edf1e8');
  mountain(ctx, [[0, 313], [130, 223], [202, 290], [340, 161], [485, 304], [610, 212], [819, 334], [983, 193], [1200, 319]], '#cad8d3');
  mountain(ctx, [[0, 413], [163, 331], [305, 381], [559, 197], [757, 392], [930, 288], [1200, 423]], '#b4c8c1');
  ctx.beginPath(); ctx.moveTo(479, 259); ctx.lineTo(559, 197); ctx.lineTo(627, 264); ctx.lineTo(585, 249); ctx.lineTo(562, 263); ctx.lineTo(539, 241); ctx.lineTo(513, 263); ctx.closePath();
  ctx.fillStyle = '#eaf0e5'; ctx.fill();
  mountain(ctx, [[0, 495], [152, 425], [354, 496], [522, 423], [777, 503], [974, 411], [1200, 468]], '#9eb7ac');
  const haze = ctx.createLinearGradient(0, 385, 0, 590);
  haze.addColorStop(0, 'rgba(235,241,230,0)'); haze.addColorStop(1, 'rgba(235,241,230,.64)');
  ctx.fillStyle = haze; ctx.fillRect(0, 385, W, 205);
  floor(ctx, p, false);
  // Tiny windblown snow glints, well behind the bottle.
  ctx.save(); ctx.globalAlpha = 0.6;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 137 + time * (11 + i % 4 * 3)) % 1280) - 40;
    const y = 48 + ((i * 83 + time * 5) % 490);
    line(ctx, x, y, x + 3, y - 0.8, '#fafcf2', 1.5);
  }
  ctx.restore();
  line(ctx, 1155, 376, 1155, 590, '#8da298', 3);
  ctx.beginPath(); ctx.moveTo(1157, 377); ctx.lineTo(1191, 387 + Math.sin(time * 4) * 3); ctx.lineTo(1157, 399); ctx.closePath();
  ctx.fillStyle = '#bb816b'; ctx.fill();
}

export function drawScenery(ctx, level, time = 0) {
  ctx.save();
  ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  ctx.shadowBlur = 0; ctx.setLineDash([]);
  const theme = level.theme || 'loft';
  const p = palettes[theme] || palettes.loft;
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, p.wall); wall.addColorStop(1, p.bottom);
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
  if (theme === 'greenhouse') greenhouse(ctx, p, time);
  else if (theme === 'rooftop') rooftop(ctx, p, time);
  else if (theme === 'warehouse') warehouse(ctx, p);
  else if (theme === 'lab') lab(ctx, p, time);
  else if (theme === 'arcade') arcade(ctx, p, time);
  else if (theme === 'summit') summit(ctx, p, time);
  else loft(ctx, p, time, theme === 'night');
  // A fine quiet paper texture. Fixed positions avoid visual noise between frames.
  ctx.fillStyle = p.dark ? 'rgba(227,226,195,.022)' : 'rgba(107,89,61,.025)';
  for (let i = 0; i < 310; i++) ctx.fillRect((i * 197 + 37) % W, (i * 131 + 17) % H, 1, 1);
  ctx.restore();
}

function table(ctx, p) {
  const {x, y, w} = p;
  const h = p.h || 23;
  const legHeight = Math.max(24, 590 - y - h);
  const legW = Math.min(15, w * 0.09);
  const inset = Math.min(29, w * 0.16);
  // Tapered solid-wood legs; the table top alone is a landing surface.
  for (const lx of [x + inset, x + w - inset - legW]) {
    ctx.beginPath(); ctx.moveTo(lx, y + h - 2); ctx.lineTo(lx + legW, y + h - 2);
    ctx.lineTo(lx + legW - 3, y + h + legHeight); ctx.lineTo(lx + 3, y + h + legHeight); ctx.closePath();
    ctx.fillStyle = '#a98866'; ctx.fill();
    line(ctx, lx + 3, y + h + 6, lx + 5, y + h + legHeight - 3, '#c0a17e', 2);
  }
  rr(ctx, x + 8, y + h - 1, w - 16, 15, 1, '#b69672');
  rr(ctx, x + 3, y + 5, w, h, 4, 'rgba(100,74,49,.08)');
  rr(ctx, x, y, w, h, 4, '#bca07b');
  rr(ctx, x, y, w, 8, 3, '#d8bd96');
  line(ctx, x + 5, y + 1, x + w - 5, y + 1, '#efdbb8', 2);
  line(ctx, x + 8, y + h - 5, x + w - 8, y + h - 5, '#a88a64');
}

function shelf(ctx, p) {
  const {x, y, w} = p; const h = p.h || 20;
  const support = Math.min(39, w * 0.3);
  const positions = w < 90 ? [x + w * 0.5] : [x + 20, x + w - 20];
  for (const sx of positions) {
    line(ctx, sx, y + h, sx, y + h + support, '#9b9784', 5);
    line(ctx, sx, y + h + support, sx + (sx < x + w / 2 ? support * 0.52 : -support * 0.52), y + h, '#aeaa92', 4);
  }
  rr(ctx, x + 3, y + 6, w, h, 3, 'rgba(95,86,60,.08)');
  rr(ctx, x, y, w, h, 3, '#b4a585');
  rr(ctx, x, y, w, 7, 3, '#d7c8a7');
  line(ctx, x + 4, y + 1, x + w - 4, y + 1, '#f1e4c4', 2);
  circle(ctx, x + 11, y + h - 6, 1.5, '#8b836f');
  circle(ctx, x + w - 11, y + h - 6, 1.5, '#8b836f');
}

function crate(ctx, p) {
  const {x, y, w} = p; const h = Math.max(p.h || 24, 54);
  rr(ctx, x + 3, y + 5, w, h, 2, 'rgba(89,66,44,.1)');
  rr(ctx, x, y, w, h, 2, '#ba9770');
  for (let i = 1; i < 4; i++) line(ctx, x + w * i / 4, y + 5, x + w * i / 4, y + h - 4, '#a88560');
  rr(ctx, x + 3, y + 4, w - 6, 7, 1, '#cfae83');
  rr(ctx, x + 3, y + h - 12, w - 6, 8, 1, '#cfae83');
  line(ctx, x + 10, y + h - 12, x + w - 12, y + 11, '#ccaa7f', 8);
  line(ctx, x + 4, y + 1, x + w - 4, y + 1, '#e1c59d', 2);
  for (const xx of [x + 8, x + w - 8]) for (const yy of [y + 7, y + h - 8]) circle(ctx, xx, yy, 1.5, '#897150');
}

function concrete(ctx, p, goal = false) {
  const {x, y, w} = p; const h = p.h || 24;
  rr(ctx, x + 3, y + 5, w, h, 3, 'rgba(62,76,68,.12)');
  rr(ctx, x, y, w, h, 3, goal ? '#b87d61' : '#94a295');
  rr(ctx, x, y, w, 7, 3, goal ? '#d69c7b' : '#b9c6b6');
  line(ctx, x + 4, y + 1, x + w - 4, y + 1, goal ? '#ecc5a6' : '#d5dfcc', 2);
  line(ctx, x + 4, y + h - 2, x + w - 4, y + h - 2, goal ? '#a26a50' : '#839181');
  ctx.fillStyle = goal ? 'rgba(107,62,41,.13)' : 'rgba(66,84,65,.12)';
  for (let i = 0; i < w / 13; i++) ctx.fillRect(x + 6 + (i * 29) % (w - 12), y + 10 + i * 7 % Math.max(1, h - 14), 2, 1);
}

function glass(ctx, p) {
  const {x, y, w} = p; const h = p.h || 20;
  rr(ctx, x + 3, y + 5, w, h, 3, 'rgba(50,100,97,.07)');
  rr(ctx, x, y, w, h, 3, 'rgba(157,192,185,.48)', '#88afa5');
  rr(ctx, x, y, w, 5, 2, '#d9eee0');
  line(ctx, x + 3, y + 1, x + w - 3, y + 1, '#f4fcf0', 2);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 5, w - 6, h - 7); ctx.clip();
  for (let i = 0; i < w; i += 67) line(ctx, x + i + 9, y + 2, x + i + 26, y + h + 2, 'rgba(238,250,231,.5)', 9);
  ctx.restore();
  rr(ctx, x + 7, y + h - 1, 13, 5, 1, '#8da69c');
  rr(ctx, x + w - 20, y + h - 1, 13, 5, 1, '#8da69c');
}

export function drawPlatform(ctx, p, index, total, time = 0) {
  ctx.save();
  ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowBlur = 0; ctx.setLineDash([]);
  if (p.style === 'table') table(ctx, p);
  else if (p.style === 'shelf') shelf(ctx, p);
  else if (p.style === 'crate') crate(ctx, p);
  else if (p.style === 'glass') glass(ctx, p);
  else concrete(ctx, p, p.style === 'goal');
  if (p.fragile) {
    const xx = p.x + p.w * 0.57;
    ctx.beginPath(); ctx.moveTo(xx, p.y + 5); ctx.lineTo(xx - 4, p.y + 10);
    ctx.lineTo(xx + 3, p.y + 13); ctx.lineTo(xx - 1, p.y + (p.h || 20) - 2);
    ctx.strokeStyle = '#77978a'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
}
