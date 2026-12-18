import { levels } from './levels.js';
import { GamePhysics } from './physics.js';
import { drawScenery, drawPlatform } from './scenery.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#world');
const ctx = canvas.getContext('2d');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const TAU = Math.PI * 2;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let saved;
try { saved = JSON.parse(localStorage.getItem('flip-side-v1')) || {}; } catch { saved = {}; }
if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
if (!saved.bests || typeof saved.bests !== 'object') saved.bests = {};
let currentLevel = 0;
let paused = false;
let soundEnabled = !!saved.sound;
let audioContext;
let power = .50, angle = 62, spin = 1;
let dragging = null;
let charging = false;
let chargeTime = 0;
let failureTime = 0;
let feedbackTime = 0;
let completionDelay = 0;
let frameTime = 0;
let shake = 0;
let particles = [];
let trail = [];
let showAim = false;
let previewTime = 0;
let helpWasPaused = false;
const physics = new GamePhysics(levels[0], onEvent);

function persist() { try { localStorage.setItem('flip-side-v1', JSON.stringify(saved)); } catch { /* Play still works when storage is unavailable. */ } }
function playTone(type) {
  if (!soundEnabled) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    const notes = type === 'complete' ? [440, 554, 659, 880] : type === 'land' ? [600, 900] : type === 'fail' ? [170, 100] : [280, 420];
    notes.forEach((freq, i) => {
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      oscillator.type = type === 'fail' ? 'triangle' : 'sine';
      oscillator.frequency.value = freq;
      const start = audioContext.currentTime + i * .075;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.065, start + .008);
      gain.gain.exponentialRampToValueAtTime(.001, start + .16);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(start); oscillator.stop(start + .18);
    });
  } catch { /* Audio is an optional enhancement. */ }
}

function onEvent(event) {
  if (event.type === 'launch') {
    saved.played = true; persist();
    $('#first-hint').hidden = true;
    failureTime = 0; trail = []; showAim = false;
    feedbackTime = 0; $('#feedback').classList.remove('visible');
    playTone('launch');
  }
  if (event.type === 'land') {
    emitParticles(physics.state.bottle.x, physics.state.bottle.y + 36, '#e79b58', 16);
    const comments = ['STUCK IT. Keep your nerve.', 'CLEAN LANDING. Make it a habit.', 'RIGHT SIDE UP. Beautiful.'];
    showFeedback(comments[(event.platformIndex - 1) % comments.length], 'success', 1.9);
    playTone('land'); trail = [];
  }
  if (event.type === 'checkpoint') showFeedback('CHECKPOINT SAVED. A little breathing room.', 'success', 2.2);
  if (event.type === 'fail') {
    failureTime = 0; shake = reducedMotion ? 0 : 5; dragging = null; charging = false;
    showFeedback(event.reason + '  ·  R to retry', 'fail', 2.8);
    emitParticles(physics.state.bottle.x, physics.state.bottle.y, '#89b9b4', 9);
    playTone('fail');
  }
  if (event.type === 'complete') {
    completionDelay = .8;
    const id = levels[currentLevel].id;
    if (!saved.bests[id] || event.attempts < saved.bests[id]) saved.bests[id] = event.attempts;
    persist(); refreshLevelCards();
    emitParticles(physics.state.bottle.x, physics.state.bottle.y - 30, '#e9643f', 50);
    playTone('complete');
  }
  updateHUD();
}

function showFeedback(message, kind = '', duration = 2) {
  const feedback = $('#feedback');
  feedback.textContent = message;
  feedback.className = `feedback visible ${kind}`;
  feedbackTime = duration;
}
function updateSliders() {
  const values = { power: Math.round(power * 100), angle: Math.round(angle), spin: Math.round(spin * 100) };
  for (const [id, value] of Object.entries(values)) {
    const input = $('#' + id); input.value = value;
    input.style.setProperty('--value', `${(value - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100}%`);
  }
  $('#power-value').value = `${values.power}%`;
  $('#angle-value').value = `${values.angle}°`;
  $('#spin-value').value = `${spin.toFixed(2)}×`;
}
function updateHUD() {
  const state = physics.state;
  $('#attempt-count').textContent = String(state.attempts).padStart(2, '0');
  const best = saved.bests[levels[currentLevel].id];
  $('#best-count').textContent = best ? String(best).padStart(2, '0') : '—';
  const button = $('#flip-button');
  button.disabled = paused || state.status === 'flying' || state.status === 'complete';
  button.querySelector('span').textContent = state.status === 'failed' ? 'TRY AGAIN' : charging ? 'RELEASE' : state.status === 'flying' ? 'IN FLIGHT' : 'FLIP IT';
  button.classList.toggle('charging', charging);
  const nodes = $('#route-progress').children;
  for (const node of nodes) {
    const index = Number(node.dataset.index);
    node.classList.toggle('done', index < state.platformIndex || (state.status === 'complete' && index <= state.platformIndex));
    node.classList.toggle('current', !node.classList.contains('progress-line') && index === state.platformIndex && state.status !== 'complete');
    if (node.classList.contains('progress-node')) node.textContent = index < state.platformIndex ? '✓' : index === levels[currentLevel].platforms.length - 1 ? '⚑' : String(index + 1);
  }
}

function selectLevel(index) {
  currentLevel = index;
  physics.loadLevel(levels[index]);
  paused = false; charging = false; dragging = null; particles = []; trail = []; failureTime = 0; completionDelay = 0; feedbackTime = 0;
  $('#feedback').classList.remove('visible');
  $('#game-overlay').hidden = true;
  $('#pause').setAttribute('aria-label', 'Pause game');
  $('#pause').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 5v14M16 5v14"/></svg>';
  const level = levels[index];
  $('#level-number').textContent = String(level.id).padStart(2, '0');
  $('#level-name').textContent = level.name;
  $('#level-subtitle').textContent = level.subtitle;
  $('#difficulty').textContent = level.difficulty;
  $('#scene-mechanic').textContent = level.mechanic.toUpperCase();
  $('#level-tip').textContent = level.tip;
  $('#wind-chip').hidden = !level.wind;
  $('#first-hint').hidden = saved.played || index !== 0;
  document.body.classList.toggle('dark-scene', ['night', 'arcade', 'warehouse'].includes(level.theme));
  $('#route-progress').innerHTML = level.platforms.map((_, i) => `${i ? `<span class="progress-line" data-index="${i-1}"></span>` : ''}<span class="progress-node" data-index="${i}"></span>`).join('');
  power = .50; angle = 62; spin = 1;
  updateSliders(); updateHUD(); refreshLevelCards();
}
function retry(full = false) {
  charging = false; dragging = null;
  if (full) { selectLevel(currentLevel); return; }
  physics.retry(); failureTime = 0; completionDelay = 0; trail = []; particles = [];
  $('#game-overlay').hidden = true;
  updateHUD();
}
function launch() {
  if (paused || $('#help-dialog').open) return;
  if (physics.state.status === 'failed') { retry(); return; }
  if (physics.launch(power, angle, spin)) $('#game').scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'});
  updateHUD();
}
function togglePause(force) {
  if (physics.state.status === 'complete') return;
  paused = typeof force === 'boolean' ? force : !paused;
  charging = false; dragging = null;
  const overlay = $('#game-overlay');
  if (paused) {
    overlay.hidden = false;
    overlay.innerHTML = '<div class="overlay-card"><div class="overlay-mark">Ⅱ</div><span class="eyebrow">TAKE A BREATHER</span><h2>The bottle can wait.</h2><p>Your next great landing is right where you left it.</p><div class="overlay-actions"><button class="primary-button" id="resume">BACK TO IT <span>↗</span></button></div></div>';
    $('#resume').addEventListener('click', () => togglePause(false));
  } else overlay.hidden = true;
  $('#pause').setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
  $('#pause').innerHTML = paused ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m8 5 11 7-11 7Z"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 5v14M16 5v14"/></svg>';
  updateHUD();
}
function showCompletion() {
  const state = physics.state, level = levels[currentLevel];
  const stars = state.attempts <= level.par ? 3 : state.attempts <= level.par * 2 ? 2 : 1;
  const allComplete = levels.every(l => saved.bests[l.id]);
  const final = currentLevel === levels.length - 1;
  const overlay = $('#game-overlay');
  overlay.hidden = false;
  overlay.innerHTML = `<div class="overlay-card"><div class="overlay-mark">✓</div><span class="eyebrow">${allComplete ? 'THE WHOLE CIRCUIT. CONQUERED.' : 'LEVEL ' + String(level.id).padStart(2,'0') + ' COMPLETE'}</span><h2>${allComplete ? 'Certified bottle legend.' : final ? 'The last drop. Stuck.' : 'A flippin’ good job.'}</h2><div class="stars" aria-label="${stars} out of 3 stars">${'★'.repeat(stars)}<span style="color:#dce1d1">${'☆'.repeat(3-stars)}</span></div><p>${state.attempts} throws. ${state.landed} clean landings.<br>${stars === 3 ? 'Perfect run. That was all you.' : `Stick it in ${level.par} throws for three stars.`}</p><div class="overlay-actions"><button class="secondary-button" id="replay">PLAY AGAIN</button><button class="primary-button" id="next-level">${final ? 'BACK TO THE APARTMENT' : 'NEXT CHALLENGE'} <span>↗</span></button></div></div>`;
  $('#replay').addEventListener('click', () => retry(true));
  $('#next-level').addEventListener('click', () => selectLevel(final ? 0 : currentLevel + 1));
}

function refreshLevelCards() {
  let completed = 0;
  document.querySelectorAll('.level-card').forEach((card, index) => {
    card.classList.toggle('active', index === currentLevel);
    card.setAttribute('aria-pressed', String(index === currentLevel));
    const best = saved.bests[levels[index].id];
    if (best) completed++;
    const stars = best ? best <= levels[index].par ? 3 : best <= levels[index].par * 2 ? 2 : 1 : 0;
    const starEl = card.querySelector('.card-stars');
    starEl.textContent = '★'.repeat(stars) + '☆'.repeat(3-stars);
    starEl.classList.toggle('earned', !!stars);
    starEl.setAttribute('aria-label', stars ? `${stars} stars earned` : 'Not completed');
  });
  $('#completion-count').textContent = `${completed} / ${levels.length} COMPLETED`;
}
function buildLevelCards() {
  $('#level-grid').innerHTML = levels.map((level, index) => `<button type="button" class="level-card" data-level="${index}" aria-label="Play level ${level.id}: ${level.name}, ${level.difficulty}" aria-pressed="${index === 0}"><canvas width="320" height="150" aria-hidden="true"></canvas><div class="level-card-body"><div class="level-card-top"><span class="card-number">${String(level.id).padStart(2,'0')}</span><span class="card-stars">☆☆☆</span></div><strong>${level.name}</strong></div></button>`).join('');
  document.querySelectorAll('.level-card').forEach((card, i) => {
    card.addEventListener('click', () => { selectLevel(i); canvas.focus({preventScroll:true}); $('#game').scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'}); });
    const small = card.querySelector('canvas'), c = small.getContext('2d');
    c.save(); c.scale(320/1200, 150/640);
    drawScenery(c, levels[i], 0);
    levels[i].platforms.forEach((p, n) => drawPlatform(c, p, n, levels[i].platforms.length, 0));
    drawBottle(c, { x: levels[i].platforms[0].x+levels[i].platforms[0].w/2, y:levels[i].platforms[0].y-36, angle:0, vx:0, vy:0 }, 0, false);
    c.restore();
  });
}

function emitParticles(x, y, color, count) {
  if (reducedMotion) return;
  for (let i=0; i<count; i++) particles.push({ x, y, vx:(Math.random()-.5)*240, vy:-Math.random()*240-40, life: .5+Math.random()*.7, maxLife:1.2, r:2+Math.random()*3, color });
}
function circle(c,x,y,r,fill) { c.beginPath(); c.arc(x,y,r,0,TAU); c.fillStyle=fill; c.fill(); }
function bottlePath(c) {
  c.beginPath(); c.moveTo(-8,-30); c.lineTo(8,-30); c.lineTo(8,-24); c.bezierCurveTo(8,-20,15,-19,15,-13); c.lineTo(15,30); c.quadraticCurveTo(15,36,9,36); c.lineTo(-9,36); c.quadraticCurveTo(-15,36,-15,30); c.lineTo(-15,-13); c.bezierCurveTo(-15,-19,-8,-20,-8,-24); c.closePath();
}
function drawBottle(c,b,time,flash) {
  c.save(); c.translate(b.x,b.y); c.rotate(b.angle);
  c.shadowColor = '#23382b22'; c.shadowBlur = 5; c.shadowOffsetY = 3;
  bottlePath(c); c.fillStyle='#e8f2e5ee'; c.fill(); c.shadowBlur=0; c.shadowOffsetY=0;
  c.save(); bottlePath(c); c.clip(); c.rotate(-b.angle);
  const slosh = Math.sin(time*8 + b.angle)*Math.min(5,Math.abs(b.vx||0)*.015+1.5);
  c.fillStyle='#80b6b3c9'; c.beginPath(); c.moveTo(-60,14); c.bezierCurveTo(-20,14+slosh,20,14-slosh,60,14); c.lineTo(60,65); c.lineTo(-60,65); c.closePath(); c.fill();
  c.strokeStyle='#e4f4ed'; c.lineWidth=1.5; c.beginPath(); c.moveTo(-45,14); c.bezierCurveTo(-15,14+slosh,15,14-slosh,45,14); c.stroke(); c.restore();
  bottlePath(c); c.strokeStyle=flash?'#fff5d2':'#69918a'; c.lineWidth=1.5; c.stroke();
  c.fillStyle='#e96942'; c.beginPath(); c.roundRect(-9,-38,18,9,2); c.fill();
  c.strokeStyle='#bf5135'; c.lineWidth=.7; for(let x=-6;x<9;x+=3){c.beginPath();c.moveTo(x,-36);c.lineTo(x,-31);c.stroke();}
  c.fillStyle='#f5eee0'; c.fillRect(-14,-4,28,21);
  c.fillStyle='#db6948'; c.font='bold 9px "Barlow Condensed", sans-serif'; c.textAlign='center'; c.fillText('FLIP',0,5); c.font='bold 6px "DM Sans",sans-serif'; c.letterSpacing='1px'; c.fillText('SIDE',0,12); c.letterSpacing='0px';
  c.strokeStyle='#ffffffa8'; c.lineWidth=2; c.lineCap='round'; c.beginPath();c.moveTo(-10,-13);c.lineTo(-10,-7);c.moveTo(-10,21);c.lineTo(-10,28);c.stroke();
  c.strokeStyle='#69918a40';c.lineWidth=.8; for(const y of [-10,23,28]){c.beginPath();c.moveTo(-12,y);c.lineTo(12,y);c.stroke();}
  c.restore();
}
function drawPlatformMarkers(platforms,time) {
  const state=physics.state;
  const darkScene=['night','arcade'].includes(levels[currentLevel].theme);
  platforms.forEach((p,i)=>{
    const next=i===state.platformIndex+1, visited=i<=state.platformIndex;
    ctx.save();
    if(p.move){
      const base=levels[currentLevel].platforms[i];
      ctx.strokeStyle='#6a877d38';ctx.lineWidth=1.5;ctx.setLineDash([3,5]);ctx.beginPath();
      if(p.move.axis==='x'){ctx.moveTo(base.x-p.move.amplitude,base.y+45);ctx.lineTo(base.x+base.w+p.move.amplitude,base.y+45);}
      else{ctx.moveTo(base.x+base.w/2,base.y-p.move.amplitude+40);ctx.lineTo(base.x+base.w/2,base.y+p.move.amplitude+40);}
      ctx.stroke();ctx.setLineDash([]);
    }
    if(next){
      ctx.shadowColor='#e97c4f70';ctx.shadowBlur=8;ctx.strokeStyle='#e96a42';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x+3,p.y-1);ctx.lineTo(p.x+p.w-3,p.y-1);ctx.stroke();ctx.shadowBlur=0;
      const bounce=reducedMotion?0:Math.sin(time*3)*3;
      ctx.fillStyle='#e9643f';ctx.beginPath();ctx.moveTo(p.x+p.w/2-5,p.y-42+bounce);ctx.lineTo(p.x+p.w/2+5,p.y-42+bounce);ctx.lineTo(p.x+p.w/2,p.y-36+bounce);ctx.closePath();ctx.fill();
    }
    if(i===platforms.length-1){
      const x=p.x+p.w-15;
      ctx.strokeStyle='#526954';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,p.y-2);ctx.lineTo(x,p.y-61);ctx.stroke();
      ctx.fillStyle='#e96840';ctx.beginPath();ctx.moveTo(x,p.y-61);ctx.lineTo(x+25,p.y-56+Math.sin(time*3)*2);ctx.lineTo(x+20,p.y-37);ctx.lineTo(x,p.y-40);ctx.closePath();ctx.fill();
      ctx.fillStyle='#fff4d7';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText('✓',x+11,p.y-45);
      ctx.font='bold 8px "DM Sans",sans-serif';ctx.fillStyle=darkScene?'#d8e0c6':'#617254';ctx.fillText('FINISH',p.x+p.w/2,p.y+44);
    } else {
      const x=p.x+p.w/2;
      circle(ctx,x,p.y+13,8,next?'#e46c46':visited?'#58745e':'#f5efde');
      ctx.fillStyle=next||visited?'#fff9ed':'#8c9580';ctx.font='bold 8px "DM Sans",sans-serif';ctx.textAlign='center';ctx.fillText(visited?'✓':String(i+1),x,p.y+16);
    }
    if(p.checkpoint){ctx.fillStyle=darkScene?'#b2d9b4':'#568b70';ctx.font='bold 7px "DM Sans",sans-serif';ctx.textAlign='center';ctx.fillText('⚑ CHECKPOINT',p.x+p.w/2,p.y+45);}
    if(p.fragile){
      ctx.strokeStyle='#6f513c';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(p.x+p.w*.25,p.y);ctx.lineTo(p.x+p.w*.39,p.y+8);ctx.lineTo(p.x+p.w*.33,p.y+14);ctx.lineTo(p.x+p.w*.5,p.y+22);ctx.stroke();
      if(state.platformIndex===i&&state.status==='ready'){
        ctx.fillStyle='#e5d7bd';ctx.fillRect(p.x,p.y-14,p.w,4);ctx.fillStyle='#e05b35';ctx.fillRect(p.x,p.y-14,p.w*clamp(1-state.fragileTime/2.4,0,1),4);
        ctx.font='bold 11px "DM Sans",sans-serif';ctx.textAlign='center';ctx.fillText(`${Math.max(0,2.4-state.fragileTime).toFixed(1)}s`,p.x+p.w/2,p.y-25);
      }
    }
    ctx.restore();
  });
}
function drawHazards() {
  for(const o of physics.getObstacles()){
    ctx.save();
    if(o.type==='laser'){
      ctx.fillStyle='#657879';ctx.beginPath();ctx.roundRect(o.x-7,o.y-10,o.w+14,13,3);ctx.roundRect(o.x-7,o.y+o.h-3,o.w+14,13,3);ctx.fill();
      circle(ctx,o.x+o.w/2,o.y-4,2,o.active?'#ff6c57':'#83d7ac');
      ctx.fillStyle=o.active?'#e9636540':'#75ba9b0b';ctx.fillRect(o.x-5,o.y,o.w+10,o.h);
      ctx.strokeStyle=o.active?'#ff716c':'#7caf9c50';ctx.lineWidth=o.active?o.w:1;ctx.setLineDash(o.active?[]:[4,8]);
      ctx.shadowColor='#fe6c77';ctx.shadowBlur=o.active?16:0;ctx.beginPath();ctx.moveTo(o.x+o.w/2,o.y);ctx.lineTo(o.x+o.w/2,o.y+o.h);ctx.stroke();
      if(o.active){ctx.strokeStyle='#ffe0cf';ctx.lineWidth=2;ctx.stroke();}
    } else if(o.type==='spikes'){
      ctx.fillStyle='#45504e';ctx.fillRect(o.x,o.y+o.h-9,o.w,9);ctx.fillStyle='#89928d';ctx.strokeStyle='#b2b6a0';ctx.lineWidth=1;
      for(let x=o.x;x<o.x+o.w-5;x+=17){ctx.beginPath();ctx.moveTo(x,o.y+o.h-9);ctx.lineTo(x+8,o.y);ctx.lineTo(Math.min(x+17,o.x+o.w),o.y+o.h-9);ctx.closePath();ctx.fill();ctx.stroke();}
    } else {
      ctx.fillStyle='#5c6a65';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.save();ctx.beginPath();ctx.rect(o.x,o.y,o.w,o.h);ctx.clip();ctx.strokeStyle='#e8b05a';ctx.lineWidth=7;
      for(let y=o.y-30;y<o.y+o.h+30;y+=22){ctx.beginPath();ctx.moveTo(o.x,y);ctx.lineTo(o.x+o.w,y+o.w);ctx.stroke();}ctx.restore();
      ctx.strokeStyle='#3c5149';ctx.lineWidth=2;ctx.strokeRect(o.x,o.y,o.w,o.h);
    }
    ctx.restore();
  }
}
function render() {
  const state=physics.state,level=levels[currentLevel],time=state.time;
  ctx.clearRect(0,0,1200,640);ctx.save();
  if(shake>0)ctx.translate(Math.sin(time*83)*shake,Math.cos(time*67)*shake*.5);
  drawScenery(ctx,level,time);
  const platforms=physics.getPlatforms();
  platforms.forEach((p,i)=>drawPlatform(ctx,p,i,platforms.length,time));
  drawPlatformMarkers(platforms,time);
  drawHazards();
  // A short guide shows launch direction without revealing the landing solution.
  if(state.status==='ready'&&(showAim||dragging||charging)){
    const points=physics.simulateTrajectory(power,angle,spin,23);
    for(let i=2;i<points.length;i+=2)circle(ctx,points[i].x,points[i].y,2.4-i*.04,`rgba(227,102,62,${.65-i*.022})`);
    if(dragging){ctx.strokeStyle='#e46d4266';ctx.lineWidth=1.5;ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(state.bottle.x,state.bottle.y);ctx.lineTo(state.bottle.x-(dragging.dx||0),state.bottle.y-(dragging.dy||0));ctx.stroke();ctx.setLineDash([]);circle(ctx,state.bottle.x-(dragging.dx||0),state.bottle.y-(dragging.dy||0),5,'#e46d42');}
  }
  if(state.status==='flying'&&!reducedMotion){trail.forEach((p,i)=>circle(ctx,p.x,p.y,2.5,`rgba(238,147,99,${i/trail.length*.24})`));}
  // Grounding shadow follows the airborne bottle, fading with height.
  const under=platforms.find(p=>state.bottle.x>=p.x&&state.bottle.x<=p.x+p.w&&p.y>=state.bottle.y);
  if(under&&state.status!=='failed'){
    const h=Math.max(0,under.y-state.bottle.y-36);
    ctx.save();ctx.globalAlpha=clamp(.17-h/1700,.025,.17);ctx.fillStyle='#304132';ctx.beginPath();ctx.ellipse(state.bottle.x,under.y,20+h*.015,3,0,0,TAU);ctx.fill();ctx.restore();
  }
  drawBottle(ctx,state.bottle,time,state.landFlash>.4);
  if(state.bottle.y < -12 && state.status==='flying'){
    ctx.fillStyle='#e9643f';ctx.font='bold 12px "DM Sans",sans-serif';ctx.textAlign='center';ctx.fillText('↑ BOTTLE',clamp(state.bottle.x,50,1150),25);
  }
  for(const p of particles){ctx.globalAlpha=clamp(p.life/.65,0,1);circle(ctx,p.x,p.y,p.r,p.color);}ctx.globalAlpha=1;
  if(state.landFlash>0){ctx.strokeStyle=`rgba(227,173,106,${state.landFlash})`;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(state.bottle.x,state.bottle.y+36,20+(1-state.landFlash/.7)*35,5+(1-state.landFlash/.7)*6,0,0,TAU);ctx.stroke();}
  ctx.restore();
}

function point(event) {const r=canvas.getBoundingClientRect();return{x:(event.clientX-r.left)*1200/r.width,y:(event.clientY-r.top)*640/r.height};}
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||paused||$('#help-dialog').open)return;
  if(physics.state.status==='failed'){retry();return;}
  if(physics.state.status!=='ready')return;
  canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);
  dragging={...point(event),id:event.pointerId,dx:0,dy:0,moved:false};showAim=true;
});
canvas.addEventListener('pointermove',event=>{
  if(!dragging||event.pointerId!==dragging.id)return;
  const p=point(event),dx=dragging.x-p.x,dy=dragging.y-p.y;
  dragging.dx=dx;dragging.dy=dy;
  if(Math.hypot(dx,dy)<8&&!dragging.moved)return;
  dragging.moved=true;
  // Pulling opposite the launch direction works like a slingshot.
  const length=Math.hypot(dx,dy);
  power=Math.round(clamp((length-35)/165,0,1)*100)/100;
  angle=Math.round(clamp(Math.atan2(-dy,Math.max(5,dx))*180/Math.PI,30,82));
  updateSliders();
});
canvas.addEventListener('pointerup',event=>{
  if(!dragging||event.pointerId!==dragging.id)return;
  const shouldLaunch=dragging.moved;dragging=null;
  if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);
  if(shouldLaunch)launch();
});
canvas.addEventListener('pointercancel',()=>{dragging=null;});
canvas.addEventListener('lostpointercapture',()=>{dragging=null;});
for(const id of ['power','angle','spin'])$('#'+id).addEventListener('input',event=>{
  const value=Number(event.target.value);
  if(id==='power')power=value/100;else if(id==='angle')angle=value;else spin=value/100;
  showAim=true;previewTime=3;updateSliders();
});
$('#flip-button').addEventListener('click',()=>{launch();canvas.focus({preventScroll:true});});
$('#restart').addEventListener('click',()=>retry(true));
$('#pause').addEventListener('click',()=>togglePause());
$('#sound-toggle').addEventListener('click',()=>{soundEnabled=!soundEnabled;saved.sound=soundEnabled;persist();updateSoundIcon();if(soundEnabled)playTone('land');});
function updateSoundIcon(){
  $('#sound-toggle').setAttribute('aria-label',soundEnabled?'Mute sound':'Enable sound');
  $('#sound-toggle').setAttribute('aria-pressed',String(soundEnabled));
  $('#sound-icon').innerHTML='<path d="M11 5 6 9H3v6h3l5 4V5Z"/>'+(soundEnabled?'<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>':'<path d="m16 9 6 6m0-6-6 6"/>');
}
function openHelp(){
  helpWasPaused=paused;charging=false;dragging=null;paused=true;
  $('#help-dialog').showModal();updateHUD();
}
function closeHelp(){$('#help-dialog').close();}
$('#how-nav').addEventListener('click',openHelp);
$('#close-help').addEventListener('click',closeHelp);
$('#start-playing').addEventListener('click',closeHelp);
$('#help-dialog').addEventListener('close',()=>{paused=helpWasPaused;updateHUD();});
$('#help-dialog').addEventListener('click',event=>{if(event.target===$('#help-dialog')){const r=event.target.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeHelp();}});

window.addEventListener('keydown',event=>{
  if($('#help-dialog').open)return;
  const interactive=['INPUT','BUTTON','A','SELECT','TEXTAREA'].includes(event.target.tagName);
  const textEditable=event.target.isContentEditable||event.target.tagName==='TEXTAREA'||event.target.tagName==='SELECT'||(event.target.tagName==='INPUT'&&event.target.type!=='range');
  if(textEditable)return;
  if(event.code==='Space'&&(!interactive||event.target.type==='range')){
    event.preventDefault();
    if(event.repeat||paused)return;
    if(physics.state.status==='failed')retry();
    if(physics.state.status==='ready'){charging=true;chargeTime=0;showAim=true;updateHUD();}
    return;
  }
  if(event.code==='KeyR'){event.preventDefault();if(!paused)retry(event.shiftKey);}
  if(event.code==='KeyP'||event.code==='Escape'){event.preventDefault();togglePause();}
  if(event.code==='KeyM')$('#sound-toggle').click();
  if(paused)return;
  if(!interactive&&(event.code==='ArrowLeft'||event.code==='ArrowRight')){event.preventDefault();angle=clamp(angle+(event.code==='ArrowLeft'?1:-1),30,82);showAim=true;previewTime=3;updateSliders();}
  if(event.code==='KeyQ'||event.code==='KeyE'){event.preventDefault();spin=Math.round(clamp(spin+(event.code==='KeyQ'?-.01:.01),.75,1.3)*100)/100;showAim=true;previewTime=3;updateSliders();}
});
window.addEventListener('keyup',event=>{
  if(event.code==='Space'&&charging){event.preventDefault();charging=false;launch();}
});
window.addEventListener('blur',()=>{if(!paused&&physics.state.status!=='complete')togglePause(true);});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&physics.state.status!=='complete')togglePause(true);});

function frame(now){
  const dt=Math.min((now-frameTime)/1000||0,.04);frameTime=now;
  if(!paused){
    if(charging){chargeTime+=dt;const cycle=(chargeTime*.78)%2;power=Math.round((cycle<1?cycle:2-cycle)*100)/100;updateSliders();}
    physics.update(dt);
    const state=physics.state;
    if(state.status==='flying'&&!reducedMotion){trail.push({x:state.bottle.x,y:state.bottle.y});if(trail.length>25)trail.shift();}
    if(state.status==='failed'){
      failureTime+=dt;
      if(failureTime>1.2){retry();}
    }
    if(completionDelay>0){completionDelay-=dt;if(completionDelay<=0)showCompletion();}
    if(feedbackTime>0){feedbackTime-=dt;if(feedbackTime<=0)$('#feedback').classList.remove('visible');}
    if(previewTime>0){previewTime-=dt;if(previewTime<=0&&!dragging&&!charging)showAim=false;}
    particles=particles.filter(p=>p.life>0);
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=400*dt;p.life-=dt;}
    shake=Math.max(0,shake-dt*25);
    if(levels[currentLevel].wind){const wind=physics.getWind();$('#wind-label').textContent=`${wind<0?'←':'→'} ${Math.abs(wind)>70?'STRONG':Math.abs(wind)>25?'STEADY':'LIGHT'} WIND`;}
  }
  render();
  requestAnimationFrame(frame);
}

buildLevelCards();selectLevel(0);updateSoundIcon();
requestAnimationFrame(frame);
