(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SAVE_KEY = 'casegarage.v2', OLD_KEY = 'casegarage.v1';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- state ---------- */
function fresh() {
  return { cash: 150, tap: 0, auto: 0, slots: 8, active: {}, garage: [], uid: 1, opened: 0, best: null,
           driftAt: 0, upAt: 0, psAt: 0, seen: Date.now(), dex: {} };
}
let S, migrated = false;
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) S = Object.assign(fresh(), JSON.parse(raw));
  else {
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
    S = fresh();
    if (old) { // v1 had made-up cars: keep money and upgrades, pay out the old garage at a flat rate
      Object.assign(S, { cash: (old.cash || 0) + (old.garage || []).length * 100, tap: old.tap || 0, auto: old.auto || 0, slots: old.slots || 8, opened: old.opened || 0 });
      migrated = (old.garage || []).length;
    }
  }
} catch (e) { S = fresh(); }
S.garage = S.garage.filter(g => CAR[g.id]);
if (!S.dex) S.dex = {};
S.garage.forEach(g => { if (!S.dex[g.id]) S.dex[g.id] = { n: 1, c: g.c, p: g.p }; }); // cars already owned count as discovered
if (!S.v3) { S.slots = Math.max(8, S.slots) + 2; S.v3 = true; } // sets now need garage space: everyone gets 2 more slots
if (!S.v4) { S.slots += 10; S.v4 = true; } // bigger garage for everyone: 20 slots base
if (!S.active) S.active = {};
for (const id in S.active) { if (!SET[id] || !S.active[id].every(u => S.garage.some(g => g.u === u))) delete S.active[id]; }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- formulas ---------- */
/* bonuses: every discovered model adds 1% to all income; up to 3 active sets add their own */
const MAX_ACTIVE = 3;
const activeIds = () => Object.keys(S.active);
const setsUsing = u => activeIds().filter(id => S.active[id].includes(u)).map(id => SET[id]);
const isLocked = g => !!g.pin || setsUsing(g.u).length > 0;
const inGarage = id => S.garage.some(g => g.id === id);
const setReady = st => st.cars.every(inGarage);
function calcBonus() {
  const b = { tap: 0, rent: 0, auto: 0, drift: 0, sell: 0, all: 0 };
  activeIds().forEach(id => { for (const k in SET[id].bonus) b[k] += SET[id].bonus[k]; });
  b.found = Object.keys(S.dex).length * 0.01;
  b.all += b.found;
  return b;
}
let B = calcBonus();
const tapAt = lvl => Math.round((5 + 3 * lvl) * (1 + B.tap + B.all));
const tapPower = () => tapAt(S.tap);
const tapCost = () => Math.round(60 * Math.pow(1.6, S.tap));
const autoAt = lvl => 2 * lvl * (1 + B.auto + B.all);
const autoRate = () => autoAt(S.auto);
const autoCost = () => Math.round(120 * Math.pow(1.7, S.auto));
const slotCost = () => Math.round(500 * Math.pow(2.2, Math.max(0, S.slots - 20)));
const maxSlots = () => S.slots;
const owned = g => CAR[g.id];
const ownedValue = g => carValue(owned(g), g.c);
const sellValue = g => Math.round(ownedValue(g) * (1 + B.sell));
const rent = g => ownedValue(g) * RENT_RATE * (1 + B.rent + B.all);
const income = () => autoRate() + S.garage.reduce((a, g) => a + rent(g), 0);
const DRIFT_CD = 3 * 60e3, UP_CD = 5 * 60e3, PS_CD = 5 * 60e3, MAX_LAPS = 8;

function money(n) {
  n = Math.floor(n);
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e5) return '$' + (n / 1e3).toFixed(0) + 'K';
  return '$' + n.toLocaleString('en-US');
}
function rate(n) { return n < 1 ? n.toFixed(2) : n < 10 ? n.toFixed(1) : money(n).slice(1); } // no $ sign: callers add it

const dropSVG = d => carSVG(CAR[d.id], d.p, d.c);
const clock = ms => { const t = Math.ceil(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

/* ---------- top bar ---------- */
function renderTop() {
  $('#cash').textContent = money(S.cash);
  $('#rate').textContent = '+$' + rate(income()) + '/s';
}

/* ---------- tabs ---------- */
let curTab = 'earn';
function go(tab) {
  curTab = tab;
  $$('.tab').forEach(t => t.hidden = t.dataset.tab !== tab);
  $$('#tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.go === tab));
  if (tab === 'garage') renderGarage();
  if (tab === 'cases') refreshCases();
  if (tab === 'games') { renderDrift(); renderPickers(); }
  if (tab === 'book') renderBook();
  if (tab !== 'garage') clearSel();
  $('#main').scrollTop = 0;
  updateActionbar();
}
$('#tabbar').addEventListener('click', e => { const b = e.target.closest('button[data-go]'); if (b) go(b.dataset.go); });

let toastT;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- earn: tachometer ---------- */
const DIAL_START = -120, DIAL_END = 120;
function buildDial() {
  const polar = (a, r) => { const t = (a - 90) * Math.PI / 180; return [100 + r * Math.cos(t), 100 + r * Math.sin(t)]; };
  let ticks = '';
  for (let i = 0; i <= 8; i++) {
    const a = DIAL_START + (DIAL_END - DIAL_START) * i / 8, [x1, y1] = polar(a, 78), [x2, y2] = polar(a, 90), [tx, ty] = polar(a, 64);
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${i >= 6 ? '#ff5a36' : '#8795a8'}" stroke-width="3" stroke-linecap="round"/>` +
             `<text x="${tx}" y="${ty + 4}" text-anchor="middle" font-family="Big Shoulders Display,sans-serif" font-weight="800" font-size="13" fill="${i >= 6 ? '#ff5a36' : '#8795a8'}">${i}</text>`;
  }
  const [rx1, ry1] = polar(DIAL_START + 240 * 0.75, 84), [rx2, ry2] = polar(DIAL_END, 84);
  $('#dial').innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">
    <path d="M${rx1} ${ry1} A84 84 0 0 1 ${rx2} ${ry2}" fill="none" stroke="#ff5a3655" stroke-width="10"/>
    ${ticks}
    <text x="100" y="140" text-anchor="middle" font-family="Big Shoulders Display,sans-serif" font-weight="800" font-size="20" fill="#eef1f5" letter-spacing="2">TAP</text>
    <text x="100" y="154" text-anchor="middle" font-family="Barlow,sans-serif" font-size="8" fill="#8795a8" letter-spacing="1.5">x1000 RPM</text>
    <g class="needle" id="needle"><line x1="100" y1="100" x2="100" y2="30" stroke="#ff5a36" stroke-width="3.5" stroke-linecap="round"/></g>
    <circle cx="100" cy="100" r="9" fill="#1e2631" stroke="#ff5a36" stroke-width="2"/></svg>`;
}
let rpm = 0, lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
  if (curTab === 'earn') {
    rpm = Math.max(0, rpm - dt * 0.45);
    const ang = DIAL_START + (DIAL_END - DIAL_START) * rpm;
    const n = $('#needle'); if (n) n.style.transform = `rotate(${ang}deg)`;
    $('#dial').classList.toggle('hot', rpm > 0.75);
  }
  if (drift.state === 'running') driftFrame(dt);
  requestAnimationFrame(frame);
}
$('#dial').addEventListener('pointerdown', e => {
  e.preventDefault();
  const hot = rpm > 0.75;
  rpm = Math.min(1, rpm + 0.07);
  const gain = Math.round(tapPower() * (hot ? 1.5 : 1));
  S.cash += gain;
  const p = document.createElement('div');
  p.className = 'pop' + (hot ? ' hot' : ''); p.textContent = '+' + money(gain);
  p.style.left = e.clientX + 'px'; p.style.top = (e.clientY - 20) + 'px';
  document.body.appendChild(p); setTimeout(() => p.remove(), 800);
  renderTop();
});
$('#dial').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rpm = Math.min(1, rpm + 0.07); S.cash += tapPower(); renderTop(); }
});

function renderEarn() {
  $('#toolSub').textContent = `Tap pays ${money(tapPower())}, next level ${money(tapAt(S.tap + 1))}`;
  $('#buyTap').textContent = money(tapCost());
  $('#buyTap').disabled = S.cash < tapCost();
  $('#crewSub').textContent = `Earns $${rate(autoRate())}/s, next level $${rate(autoAt(S.auto + 1))}/s`;
  $('#buyAuto').textContent = money(autoCost());
  $('#buyAuto').disabled = S.cash < autoCost();
  $('#secSub').textContent = `Garage earns while you're away for up to ${hrs(awayHours())}` + (secMax() ? '' : `, next ${hrs(AWAY_HOURS[S.secLvl + 1])}`);
  $('#buySec').textContent = secMax() ? 'Maxed' : money(secCost());
  $('#buySec').disabled = secMax() || S.cash < secCost();
  $('#nightSub').textContent = `Away earnings at ${Math.round(awayEff() * 100)}% of the live rate` + (nightMax() ? '' : `, next ${Math.round(AWAY_EFF[S.nightLvl + 1] * 100)}%`);
  $('#buyNight').textContent = nightMax() ? 'Maxed' : money(nightCost());
  $('#buyNight').disabled = nightMax() || S.cash < nightCost();
}
$('#buyTap').onclick = () => { if (S.cash >= tapCost()) { S.cash -= tapCost(); S.tap++; renderEarn(); renderTop(); save(); } };
/* away earnings: Garage security = how long, Night shift = what share of the live rate */
const AWAY_HOURS = [1, 2, 4, 6, 8, 12, 24];
const AWAY_EFF = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
if (S.secLvl == null) S.secLvl = 0;
if (S.nightLvl == null) S.nightLvl = 0;
const awayHours = () => AWAY_HOURS[S.secLvl];
const awayEff = () => AWAY_EFF[S.nightLvl];
const secCost = () => Math.round(250 * Math.pow(3, S.secLvl));
const nightCost = () => Math.round(300 * Math.pow(2.5, S.nightLvl));
const secMax = () => S.secLvl >= AWAY_HOURS.length - 1, nightMax = () => S.nightLvl >= AWAY_EFF.length - 1;
const hrs = h => h + 'h';
function dur(sec) { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h}h ${m}m` : `${Math.max(1, m)}m`; }
function creditAway(sec) {
  const cap = awayHours() * 3600, used = Math.min(sec, cap), gain = income() * used * awayEff();
  if (gain < 1) return;
  S.cash += gain; renderTop(); save();
  const capped = sec > cap ? ` The limit is ${hrs(awayHours())}; upgrade Garage security to earn longer.` : '';
  setTimeout(() => toast(`Welcome back. Your garage earned ${money(gain)} in ${dur(used)} at ${Math.round(awayEff() * 100)}% rate.${capped}`, capped ? 6000 : 3500), 400);
}
$('#buySec').onclick = () => { if (!secMax() && S.cash >= secCost()) { S.cash -= secCost(); S.secLvl++; renderEarn(); renderTop(); save(); } };
$('#buyNight').onclick = () => { if (!nightMax() && S.cash >= nightCost()) { S.cash -= nightCost(); S.nightLvl++; renderEarn(); renderTop(); save(); } };
$('#buyAuto').onclick = () => { if (S.cash >= autoCost()) { S.cash -= autoCost(); S.auto++; renderEarn(); renderTop(); save(); } };
/* save code: the whole save as base64 text, so progress can move between copies of the game */
const CODE_PREFIX = 'CG1:';
function exportCode() { S.seen = Date.now(); return CODE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
function importCode(txt) {
  txt = (txt || '').trim().replace(/\s+/g, '');
  if (!txt.startsWith(CODE_PREFIX)) throw new Error('That is not a Case Garage save code');
  const data = JSON.parse(decodeURIComponent(escape(atob(txt.slice(CODE_PREFIX.length)))));
  if (typeof data.cash !== 'number' || !Array.isArray(data.garage)) throw new Error('The code is damaged. Copy it again');
  return data;
}
$('#copySave').onclick = async () => {
  const code = exportCode(), box = $('#saveCode');
  box.value = code;
  try { await navigator.clipboard.writeText(code); toast('Save code copied. Paste it into the other copy of the game'); }
  catch (e) { box.focus(); box.select(); toast('Copy blocked here. The code is selected in the box: copy it from there', 4000); }
};
let loadArmed = false;
$('#loadSave').onclick = e => {
  let data;
  try { data = importCode($('#saveCode').value); } catch (err) { toast(err.message === 'That is not a Case Garage save code' || err.message.startsWith('The code') ? err.message : 'The code is damaged. Copy it again', 3500); return; }
  if (!loadArmed) {
    loadArmed = true; e.target.textContent = `Tap again: replace this save (${data.garage.length} cars, ${money(data.cash)})`;
    setTimeout(() => { loadArmed = false; e.target.textContent = 'Load pasted code'; }, 5000); return;
  }
  data.seen = Date.now(); // no away earnings for the time the code sat in the clipboard
  S = data; save(); location.reload();
};
let resetArmed = false;
$('#reset').onclick = e => {
  if (!resetArmed) { resetArmed = true; e.target.textContent = 'Tap again to erase everything'; setTimeout(() => { resetArmed = false; e.target.textContent = 'Reset save'; }, 3000); return; }
  S = fresh(); save(); location.reload();
};

/* ---------- games: drift run (push your luck) ---------- */
const drift = { state: 'idle', lap: 0, pot: 0, pos: 0, dir: 1, laps: [] };
function driftFrame(dt) {
  const speed = 1.0 + 0.28 * (drift.lap - 1);
  drift.pos += drift.dir * speed * dt;
  if (drift.pos >= 1) { drift.pos = 1; drift.dir = -1; }
  if (drift.pos <= 0) { drift.pos = 0; drift.dir = 1; }
  $('#marker').style.left = (drift.pos * 100) + '%';
}
function renderDrift() {
  let h = ''; for (let i = 0; i < MAX_LAPS; i++) h += `<span class="lap ${drift.laps[i] || (i === drift.lap - 1 && drift.state === 'running' ? 'now' : '')}"></span>`;
  $('#laps').innerHTML = h;
  $('#pot').textContent = money(drift.pot);
  const b = $('#driftBtn'), c = $('#cashBtn'), wait = S.driftAt - Date.now();
  c.hidden = drift.state !== 'between';
  if (drift.state === 'running') { b.textContent = 'Brake!'; b.disabled = false; }
  else if (drift.state === 'between') { b.textContent = `Lap ${drift.lap + 1} (faster)`; b.disabled = false; c.textContent = `Cash out ${money(drift.pot)}`; }
  else if (wait > 0) { b.textContent = `Pit stop ${clock(wait)}`; b.disabled = true; }
  else { b.textContent = 'Start run'; b.disabled = false; if (!$('#driftMsg').dataset.set) $('#driftMsg').textContent = `${MAX_LAPS} laps, each one faster. Miss the zones and you crash and lose the pot. Cash out between laps. Finish all ${MAX_LAPS} for a 1.5x bonus.`; }
}
function endDrift(msg) {
  drift.state = 'idle'; S.driftAt = Date.now() + DRIFT_CD;
  $('#driftMsg').innerHTML = msg; $('#driftMsg').dataset.set = '1';
  renderTop(); renderDrift(); save();
}
$('#driftBtn').onclick = () => {
  if (drift.state === 'idle') {
    if (S.driftAt > Date.now()) return;
    Object.assign(drift, { state: 'running', lap: 1, pot: 0, laps: [], pos: Math.random(), dir: Math.random() < .5 ? 1 : -1 });
    delete $('#driftMsg').dataset.set; $('#driftMsg').textContent = 'Lap 1. Brake in the middle.';
  } else if (drift.state === 'between') {
    drift.lap++; drift.state = 'running'; drift.pos = Math.random() < .5 ? 0 : 1;
    $('#driftMsg').textContent = `Lap ${drift.lap}. Faster now.`;
  } else if (drift.state === 'running') {
    const d = Math.abs(drift.pos - 0.5) * 2;
    if (d >= 0.5) {
      drift.laps[drift.lap - 1] = 'crash';
      const lost = drift.pot; drift.pot = 0;
      $('#track').classList.remove('shake'); void $('#track').offsetWidth; $('#track').classList.add('shake');
      endDrift(`<b>Crashed on lap ${drift.lap}.</b> ${lost ? 'Lost the ' + money(lost) + ' pot.' : ''} Car's in the pits.`);
      return;
    }
    const [q, label] = d < 0.1 ? [4, 'Perfect'] : d < 0.25 ? [2, 'Great'] : [1, 'OK'];
    const win = Math.round(tapPower() * 6 * q * (1 + 0.25 * (drift.lap - 1)) * (1 + B.drift));
    drift.pot += win; drift.laps[drift.lap - 1] = 'done';
    if (drift.lap >= MAX_LAPS) {
      const total = Math.round(drift.pot * 1.5); S.cash += total; drift.pot = 0;
      endDrift(`<b>Finished all ${MAX_LAPS} laps!</b> Pot x1.5 paid out: +${money(total)}.`);
      return;
    }
    drift.state = 'between';
    $('#driftMsg').innerHTML = `<b>${label}!</b> +${money(win)} added to the pot. Cash out now, or risk it on a faster lap.`;
  }
  renderDrift();
};
$('#cashBtn').onclick = () => {
  if (drift.state !== 'between') return;
  const pot = drift.pot; S.cash += pot; drift.pot = 0;
  endDrift(`<b>Cashed out</b> after ${drift.lap} laps: +${money(pot)}.`);
};

/* ---------- car pickers shared by Upgrade and Pink slips ---------- */
let upSel = null, psSel = null, upMult = 2, rival = null, busy = false;
function renderPicker(el, selU, onPick) {
  const list = S.garage.filter(g => !isLocked(g)).sort((a, b) => ownedValue(b) - ownedValue(a));
  if (!list.length) { el.innerHTML = `<div class="picker-empty">${S.garage.length ? 'All your cars are pinned. Unpin one in the Garage to stake it.' : 'No cars yet. Open a case first.'}</div>`; return; }
  el.innerHTML = list.map(g => { const car = owned(g);
    return `<button class="pick" data-u="${g.u}" style="--rc:${RAR[car.rarity].color}" aria-pressed="${g.u === selU}">${carSVG(car, g.p, g.c)}<span class="pn">${car.name}</span><span class="pv">${money(ownedValue(g))}</span></button>`; }).join('');
  el.onclick = e => { const b = e.target.closest('.pick'); if (b && !busy) onPick(+b.dataset.u); };
}
const findCar = u => S.garage.find(g => g.u === u);
function renderPickers() {
  if (upSel && !findCar(upSel)) upSel = null;
  if (psSel && !findCar(psSel)) { psSel = null; rival = null; }
  renderPicker($('#upPicker'), upSel, u => { upSel = u; renderPickers(); renderUpgrade(); });
  renderPicker($('#psPicker'), psSel, u => { psSel = u; newRival(); renderPickers(); });
  renderUpgrade(); renderRace();
}

/* ---------- games: upgrade ---------- */
const UP_EDGE = 0.9; // win chance = 0.9 / multiplier
const ARC_C = 2 * Math.PI * 48;
let needleRot = 0;
$('#upMult').addEventListener('click', e => {
  const c = e.target.closest('.chip'); if (!c || busy) return;
  upMult = +c.dataset.m; $$('#upMult .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); renderUpgrade();
});
function renderUpgrade() {
  const chance = UP_EDGE / upMult, g = upSel && findCar(upSel);
  $('#upArc').setAttribute('stroke-dasharray', `${(chance * ARC_C).toFixed(1)} ${ARC_C.toFixed(1)}`);
  $('#upInfo').innerHTML = `<span class="sm">Win chance</span><span class="big">${(chance * 100).toFixed(chance < 0.1 ? 1 : 0)}%</span>` +
    (g ? `<span class="sm">${money(ownedValue(g))} → about ${money(ownedValue(g) * upMult)}</span>` : '<span class="sm">Pick a car above</span>');
  const wait = S.upAt - Date.now(), b = $('#upBtn');
  if (busy) return;
  if (wait > 0) { b.textContent = `Cooling down ${clock(wait)}`; b.disabled = true; }
  else { b.textContent = g ? `Risk ${owned(g).name.split(' ').slice(0, 2).join(' ')}` : 'Pick a car'; b.disabled = !g; }
}
$('#upBtn').onclick = () => {
  const g = findCar(upSel); if (!g || busy || S.upAt > Date.now()) return;
  busy = true; $('#upBtn').disabled = true; $('#upBtn').textContent = 'Spinning…';
  const chance = UP_EDGE / upMult, win = Math.random() < chance, arc = chance * 360;
  const land = win ? arc * (0.08 + Math.random() * 0.84) : arc + (360 - arc) * (0.05 + Math.random() * 0.9);
  needleRot += 360 * 4 + ((land - needleRot % 360) + 360) % 360;
  const n = $('#upNeedle');
  n.style.transition = `transform ${reduceMotion ? 300 : 3200}ms cubic-bezier(.15,.7,.1,1)`;
  n.style.transform = `rotate(${needleRot}deg)`;
  const stakeV = ownedValue(g), name = owned(g).name;
  setTimeout(() => {
    busy = false; S.upAt = Date.now() + UP_CD;
    S.garage = S.garage.filter(x => x.u !== g.u); upSel = null;
    if (win) {
      const d = carOfValue(stakeV * upMult);
      $('#upMsg').innerHTML = `<b>Upgraded!</b> Your ${name} became a ${CAR[d.id].name}.`;
      $('#openerTitle').textContent = 'Upgrade won'; $('#opener').hidden = false; reveal(d, {});
    } else {
      $('#upMsg').innerHTML = `<b>Lost.</b> Your ${name} (${money(stakeV)}) is gone.`;
    }
    save(); renderTop(); renderPickers();
  }, reduceMotion ? 350 : 3300);
};

/* ---------- games: pink slips ---------- */
const psChance = (y, o) => 0.96 * y / (y + o);
function newRival() {
  const g = findCar(psSel); if (!g) { rival = null; return; }
  rival = carOfValue(ownedValue(g) * Math.exp(Math.log(0.5) + Math.random() * Math.log(4))); // 0.5x to 2x, log-uniform
}
function renderRace() {
  const g = psSel && findCar(psSel);
  $('#racerYou').innerHTML = g ? carSVG(owned(g), g.p, g.c) : '';
  $('#racerRival').innerHTML = rival ? dropSVG(rival) : '';
  if (busy) return;
  ['#racerYou', '#racerRival'].forEach(s => { $(s).style.transform = 'translateX(0)'; });
  const wait = S.psAt - Date.now(), b = $('#psBtn');
  $('#psReroll').disabled = !g;
  if (g && rival) {
    const y = ownedValue(g), o = ownedValue(rival);
    $('#psMsg').innerHTML = `Rival: <b>${CAR[rival.id].name}</b>, ${condLabel(rival.c).toLowerCase()}, worth <b>${money(o)}</b>. Your chance: <b>${Math.round(psChance(y, o) * 100)}%</b>.`;
  }
  if (wait > 0) { b.textContent = `Cooling down ${clock(wait)}`; b.disabled = true; }
  else { b.textContent = g ? 'Race for pink slips' : 'Pick a car'; b.disabled = !g || !rival; }
}
$('#psReroll').onclick = () => { if (!busy) { newRival(); renderRace(); } };
$('#psBtn').onclick = () => {
  const g = findCar(psSel); if (!g || !rival || busy || S.psAt > Date.now()) return;
  busy = true; $('#psBtn').disabled = true; $('#psReroll').disabled = true; $('#psBtn').textContent = 'Racing…';
  const y = ownedValue(g), o = ownedValue(rival), win = Math.random() < psChance(y, o);
  const W = $('#race').clientWidth - 96 - 26, dur = reduceMotion ? 400 : 3200, t0 = performance.now();
  const ph1 = Math.random() * 6, ph2 = Math.random() * 6;
  const ease = t => 1 - Math.pow(1 - t, 2.2);
  const step = now => {
    const t = Math.min(1, (now - t0) / dur);
    const lead = t => ease(t), trail = t => ease(t) * (1 - 0.13 * t * t);
    const wob = (t, ph) => 0.05 * Math.sin(t * 9 + ph) * Math.sin(Math.PI * t);
    const you = (win ? lead(t) : trail(t)) + wob(t, ph1), riv = (win ? trail(t) : lead(t)) + wob(t, ph2);
    $('#racerYou').style.transform = `translateX(${Math.max(0, you) * W}px)`;
    $('#racerRival').style.transform = `translateX(${Math.max(0, riv) * W}px)`;
    if (t < 1) return requestAnimationFrame(step);
    busy = false; S.psAt = Date.now() + PS_CD;
    const won = rival, yourName = owned(g).name; rival = null;
    if (win) {
      psSel = null;
      $('#psMsg').innerHTML = `<b>You won</b> the ${CAR[won.id].name}'s pink slip and kept your ${yourName}.`;
      $('#openerTitle').textContent = 'Pink slip won'; $('#opener').hidden = false; reveal(won, {});
    } else {
      S.garage = S.garage.filter(x => x.u !== g.u); psSel = null;
      $('#psMsg').innerHTML = `<b>You lost.</b> The rival drove off in your ${yourName} (${money(y)}).`;
    }
    save(); renderTop(); renderPickers();
  };
  requestAnimationFrame(step);
};

/* ---------- cases ---------- */
function buildCases() {
  $('#caseList').innerHTML = CASES.map(cs => {
    const tc = CAR[cs.show];
    return `<article class="case" style="--cc:${cs.color}">
      <div class="case-art">${carSVG(tc, cs.paint, 0.95)}</div>
      <div class="case-info"><h3>${cs.name}</h3><p>${cs.blurb}</p>
        <div class="case-actions"><button class="btn ghost" data-info="${cs.id}">Odds</button>
        <button class="btn" data-open="${cs.id}">Open ${money(cs.price)}</button></div></div></article>`;
  }).join('');
}
function refreshCases() { $$('[data-open]').forEach(b => { b.disabled = S.cash < CASES.find(c => c.id === b.dataset.open).price; }); }
$('#caseList').addEventListener('click', e => {
  const o = e.target.closest('[data-open]'), i = e.target.closest('[data-info]');
  if (o) openCase(CASES.find(c => c.id === o.dataset.open));
  if (i) showSheet(CASES.find(c => c.id === i.dataset.info));
});
function showSheet(cs) {
  const odds = rarityOdds(cs.pool);
  const rows = odds.map(o => {
    const lo = Math.round(Math.min(...o.cars.map(c => c.base)) * VALUE_SCALE * condMult(0));
    const hi = Math.round(Math.max(...o.cars.map(c => c.base)) * VALUE_SCALE * condMult(1));
    return `<div class="odd" style="--rc:${o.color}"><span class="dot"></span><span class="odd-name">${o.name}</span><span class="odd-p">${(o.p * 100).toFixed(o.p < 0.01 ? 1 : 0)}%</span>
      <div class="odd-cars">${o.cars.map(c => c.name).join(', ')}</div><div class="odd-range">Worth ${money(lo)} to ${money(hi)} depending on condition</div></div>`;
  }).join('');
  $('#sheetCard').innerHTML = `<h3>${cs.name}</h3><div class="fine">${cs.pool.length} cars. Condition is rolled separately: Rust bucket, Worn, Good, Showroom or Mint.${cs.skew > 1 ? ' This case skews toward worse condition.' : cs.skew < 1 ? ' This case skews toward better condition.' : ''}</div>
    <div class="odds">${rows}</div>
    <div class="sheet-actions"><button class="btn ghost" id="sheetClose">Close</button><button class="btn" id="sheetOpen" ${S.cash < cs.price ? 'disabled' : ''}>Open ${money(cs.price)}</button></div>`;
  $('#sheet').hidden = false;
  $('#sheetClose').onclick = () => $('#sheet').hidden = true;
  $('#sheetOpen').onclick = () => { $('#sheet').hidden = true; openCase(cs); };
}
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') $('#sheet').hidden = true; });

/* ---------- opening + reveal ---------- */
const WIN_IDX = 38, STRIDE = 118, ITEM_W = 108;
let pending = null, spinTimer = null, curCase = null;

function openCase(cs) {
  if (S.cash < cs.price) { toast('Not enough cash'); return; }
  S.cash -= cs.price; S.opened++; renderTop(); save();
  curCase = cs;
  const drop = rollDrop(cs);
  $('#openerTitle').textContent = cs.name;
  $('#opener').hidden = false; $('#spinStage').hidden = false; $('#revealStage').hidden = true;
  $('#opener').classList.remove('flash');
  let html = '';
  for (let i = 0; i < 46; i++) {
    const d = i === WIN_IDX ? drop : rollDrop(cs), car = CAR[d.id];
    html += `<div class="ritem" style="--rc:${RAR[car.rarity].color}">${dropSVG(d)}<span>${car.name}</span></div>`;
  }
  const reel = $('#reel');
  reel.style.transition = 'none'; reel.style.transform = 'translateX(0)'; reel.innerHTML = html;
  const vp = $('#reelVp').clientWidth;
  const target = WIN_IDX * STRIDE + ITEM_W / 2 - vp / 2 + (Math.random() * 56 - 28);
  const dur = reduceMotion ? 1200 : 5600;
  void reel.offsetWidth;
  reel.style.transition = `transform ${dur}ms cubic-bezier(.12,.6,.06,1)`;
  reel.style.transform = `translateX(${-target}px)`;
  let done = false;
  const finish = () => { if (done) return; done = true; clearTimeout(spinTimer); reel.style.transition = 'none'; reveal(drop, { cs }); };
  spinTimer = setTimeout(finish, dur + 300);
  $('#skipBtn').onclick = finish;
}

function reveal(drop, ctx) {
  const car = CAR[drop.id], r = RAR[car.rarity], val = ownedValue(drop);
  pending = drop;
  const isNew = discover(drop), inSets = SETS.filter(st => st.cars.includes(drop.id));
  $('#spinStage').hidden = true; $('#revealStage').hidden = false;
  if (RARITIES.findIndex(x => x.id === car.rarity) >= 3) {
    const o = $('#opener'); o.style.setProperty('--fc', r.color); o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash');
    try { navigator.vibrate && navigator.vibrate(car.rarity === 'mythic' ? [80, 60, 160] : 60); } catch (e) {}
  }
  const room = S.garage.length < maxSlots();
  const rentS = val * RENT_RATE;
  $('#revealStage').innerHTML = `
    <div class="rv-card" style="--rc:${r.color}">
      ${isNew ? '<div class="rv-new">New to your collection · +1% income</div>' : ''}
      <div class="rv-rarity">${r.name}</div>
      <div class="rv-name">${car.name}</div>
      ${dropSVG(drop)}
      <div class="plate">${PAINTS[drop.p].n} &middot; ${condLabel(drop.c)} &middot; ${drop.c.toFixed(3)}</div>
      <div class="rv-value">${money(val)}</div>
      <div class="rv-sub">$${rate(rentS * 60)} per minute in your garage${ctx.cs ? ' &middot; case cost ' + money(ctx.cs.price) : ''}</div>
      ${inSets.length ? `<div class="rv-set">Part of ${inSets.map(st => st.name).join(' and ')}</div>` : ''}
    </div>
    <div class="rv-actions">${ctx.cs ? `
      <div class="row2">
        <button class="btn" id="rvKeep" ${room ? '' : 'disabled'}>${room ? 'Keep' : 'Garage full'}</button>
        <button class="btn danger" id="rvSell">${S.cash + sellValue(drop) >= ctx.cs.price ? `Sell ${money(sellValue(drop))} &amp; spin again` : `Sell ${money(sellValue(drop))}`}</button>
      </div>
      <div class="row2">
        <button class="btn ghost" id="rvAgain" ${room && S.cash >= ctx.cs.price ? '' : 'disabled'}>Keep &amp; spin again</button>
        <button class="btn ghost" id="rvSellClose">Sell &amp; close</button>
      </div>` : `
      <div class="row2">
        <button class="btn" id="rvKeep" ${room ? '' : 'disabled'}>${room ? 'Keep in garage' : 'Garage full'}</button>
        <button class="btn danger" id="rvSell">Sell ${money(sellValue(drop))}</button>
      </div>`}
    </div>`;
  const best = S.best;
  if (!best || val > best.value) S.best = { value: val, name: car.name };
  const stage = $('#revealStage'); // ignore taps for a moment so a late tap on Skip can't hit these buttons
  stage.style.pointerEvents = 'none'; setTimeout(() => { stage.style.pointerEvents = ''; }, 400);
  const again = () => { if (S.cash >= ctx.cs.price) openCase(ctx.cs); else { toast(`Not enough cash for another ${ctx.cs.name}`); closeOpener(); } };
  $('#rvKeep').onclick = () => { try { resolve('keep'); } finally { closeOpener(); } };
  $('#rvSell').onclick = () => { try { resolve('sell'); } finally { ctx.cs ? again() : closeOpener(); } };
  if (ctx.cs) {
    $('#rvAgain').onclick = () => { try { resolve('keep'); } finally { again(); } };
    $('#rvSellClose').onclick = () => { try { resolve('sell'); } finally { closeOpener(); } };
  }
}
function resolve(how) {
  if (!pending) return;
  const d = pending; pending = null;
  const room = S.garage.length < maxSlots();
  if (how === 'keep' || (how === 'auto' && room)) { if (room) { S.garage.push({ u: S.uid++, id: d.id, c: d.c, p: d.p }); } else { S.cash += sellValue(d); } }
  else { S.cash += sellValue(d); if (how === 'auto') toast('Garage full, car sold'); }
  renderTop(); save();
}
function closeOpener() {
  $('#opener').hidden = true;
  try {
    if (pending) resolve('auto');
    if (curTab === 'garage') renderGarage();
    if (curTab === 'games') renderPickers();
    refreshCases();
  } catch (e) { toast('Error: ' + e.message); }
}
window.addEventListener('error', e => toast('Error: ' + e.message));

/* ---------- collection book ---------- */
const BONUS_LABEL = { all: 'All income', tap: 'Tap', rent: 'Garage rent', auto: 'Detailing crew', drift: 'Drift run pay', sell: 'Sell price' };
const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/></svg>';
function bonusText(b) { return Object.entries(b).map(([k, v]) => `${BONUS_LABEL[k]} +${Math.round(v * 100)}%`).join(', '); }
function discover(d) {
  const e = S.dex[d.id], isNew = !e;
  if (isNew) S.dex[d.id] = { n: 1, c: d.c, p: d.p };
  else { e.n++; if (d.c > e.c) { e.c = d.c; e.p = d.p; } }
  B = calcBonus();
  return isNew;
}
function activateSet(st) {
  if (S.active[st.id] || !setReady(st)) return;
  if (activeIds().length >= MAX_ACTIVE) { toast(`Only ${MAX_ACTIVE} sets can be on at once. Turn one off first`); return; }
  // use the copy that is already locked if there is one, otherwise the most valuable copy
  S.active[st.id] = st.cars.map(id => {
    const copies = S.garage.filter(g => g.id === id).sort((a, b) => isLocked(b) - isLocked(a) || ownedValue(b) - ownedValue(a));
    return copies[0].u;
  });
  B = calcBonus(); save(); renderTop();
  toast(`${st.name} is on. Its ${st.cars.length} cars are pinned`);
}
function deactivateSet(id) { delete S.active[id]; B = calcBonus(); save(); renderTop(); }
const casesFor = car => CASES.filter(cs => cs.pool.includes(car)).map(cs => cs.name);
function tileHTML(id) {
  const car = CAR[id], e = S.dex[id], r = RAR[car.rarity];
  if (!e) return `<div class="tile locked" style="--rc:${r.color}">${carSVG(car, 1, 1)}<div class="tn">${car.name}</div><div class="ts">${r.name} · ${casesFor(car).join(', ') || 'Trade-ups only'}</div></div>`;
  const g = S.garage.filter(x => x.id === id).sort((a, b) => ownedValue(b) - ownedValue(a))[0];
  if (g) return `<div class="tile" style="--rc:${r.color}">${carSVG(car, g.p, g.c)}<div class="tn">${car.name}</div><div class="ts here">In garage · ${condLabel(g.c)}</div></div>`;
  return `<div class="tile away" style="--rc:${r.color}">${carSVG(car, e.p, e.c)}<div class="tn">${car.name}</div><div class="ts">Not in garage · ${casesFor(car)[0] || 'trade-ups'}</div></div>`;
}
let bookView = 'sets';
$('#bookSeg').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  bookView = b.dataset.v; $$('#bookSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBook();
});
$('#bookBody').addEventListener('click', e => {
  const on = e.target.closest('[data-on]'), off = e.target.closest('[data-off]');
  if (on) activateSet(SET[on.dataset.on]);
  if (off) deactivateSet(off.dataset.off);
  if (on || off) renderBook();
});
function renderBook() {
  const found = Object.keys(S.dex).length, act = activeIds().length;
  $('#bookCount').textContent = `${found}/${CARS.length}`;
  $('#bookLine').textContent = `Each model you discover adds +1% to all income (now +${found}%). Sets give a bonus while they are on: all their cars must be in your garage, and up to ${MAX_ACTIVE} can be on at once (${act}/${MAX_ACTIVE} now).`;
  $('#bookBar').style.width = (found / CARS.length * 100) + '%';
  $('#bonusChips').innerHTML = Object.keys(BONUS_LABEL).filter(k => B[k]).map(k => `<span class="bchip">${BONUS_LABEL[k]} +${Math.round(B[k] * 100)}%</span>`).join('');
  if (bookView === 'sets') {
    const sorted = [...SETS].sort((a, b) => (!!S.active[b.id] - !!S.active[a.id]) || (setReady(b) - setReady(a)));
    $('#bookBody').innerHTML = '<div class="sets">' + sorted.map(st => {
      const n = st.cars.length, inG = st.cars.filter(inGarage).length, on = !!S.active[st.id], ready = inG === n;
      const btn = on ? `<button class="btn small ghost" data-off="${st.id}">Turn off</button>`
        : ready ? `<button class="btn small" data-on="${st.id}" ${act >= MAX_ACTIVE ? 'disabled' : ''}>${act >= MAX_ACTIVE ? `${MAX_ACTIVE} sets already on` : 'Turn on'}</button>`
        : `<button class="btn small" disabled>Need ${n - inG} more in garage</button>`;
      return `<article class="set${on ? ' done' : ''}"><div class="set-head"><h3>${st.name}</h3><span class="set-n">${inG}/${n}</span></div>
        <div class="set-bonus">${on ? 'On: ' : ''}${bonusText(st.bonus)}</div>
        <div class="bar"><span style="width:${inG / n * 100}%"></span></div>
        <div class="tiles">${st.cars.map(tileHTML).join('')}</div>
        <div class="set-foot">${btn}</div></article>`;
    }).join('') + '</div>';
  } else {
    $('#bookBody').innerHTML = RARITIES.map(r => {
      const list = CARS.filter(c => c.rarity === r.id);
      return `<div class="rar-h" style="--rc:${r.color}">${r.name} · ${list.filter(c => S.dex[c.id]).length}/${list.length}</div><div class="tiles">${list.map(c => tileHTML(c.id)).join('')}</div>`;
    }).join('');
  }
}

/* ---------- garage ---------- */
const sel = new Set();
function clearSel() { sel.clear(); }
function renderGarage() {
  const list = [...S.garage].sort((a, b) => ownedValue(b) - ownedValue(a));
  $('#slotCount').textContent = `${S.garage.length}/${maxSlots()}`;
  $('#buySlot').textContent = `+1 slot ${money(slotCost())}`;
  $('#buySlot').disabled = S.cash < slotCost();
  $('#statLine').textContent = `Cases opened: ${S.opened}` + (S.best ? ` · Best pull: ${S.best.name} (${money(S.best.value)})` : '');
  $('#garageEmpty').hidden = list.length > 0;
  $('#garageGrid').innerHTML = list.map(g => {
    const car = owned(g), r = RAR[car.rarity];
    const sets = setsUsing(g.u), lock = isLocked(g);
    return `<button class="gcar" data-u="${g.u}" style="--rc:${r.color}" aria-pressed="${sel.has(g.u)}">
      ${lock ? `<span class="pinb">${PIN_SVG}${sets.length ? sets.map(st => st.name).join(', ') : 'Pinned'}</span>` : ''}
      ${carSVG(car, g.p, g.c)}
      <div class="rtag">${r.name}</div><div class="gname">${car.name}</div>
      <span class="plate">${PAINTS[g.p].n} · ${condLabel(g.c)} · ${g.c.toFixed(2)}</span>
      <div class="gmeta"><span class="gval">${money(ownedValue(g))}</span><span class="grent">+$${rate(rent(g))}/s</span></div></button>`;
  }).join('');
  updateActionbar();
}
$('#garageGrid').addEventListener('click', e => {
  const b = e.target.closest('.gcar'); if (!b) return;
  const u = +b.dataset.u; sel.has(u) ? sel.delete(u) : sel.add(u);
  b.setAttribute('aria-pressed', sel.has(u)); pinArmed = false; updateActionbar();
});
$('#buySlot').onclick = () => { if (S.cash >= slotCost()) { S.cash -= slotCost(); S.slots++; renderTop(); renderGarage(); save(); } };
function selected() { return S.garage.filter(g => sel.has(g.u)); }
let pinArmed = false;
function updateActionbar() {
  const bar = $('#actionbar'), items = selected();
  bar.hidden = !(curTab === 'garage' && items.length);
  if (bar.hidden) return;
  const locked = items.filter(isLocked), total = items.reduce((a, g) => a + sellValue(g), 0);
  const rar = items.length === 5 && items.every(g => owned(g).rarity === owned(items[0]).rarity) ? owned(items[0]).rarity : null;
  const canTrade = rar && rar !== 'mythic' && !locked.length;
  $('#abInfo').innerHTML = `<b>${items.length}</b> selected · ${money(total)}` + (locked.length ? ` · ${locked.length} pinned` : '');
  $('#abSell').textContent = locked.length ? 'Unpin to sell' : `Sell ${money(total)}`;
  $('#abSell').disabled = locked.length > 0;
  $('#abTrade').hidden = !canTrade;
  if (canTrade) $('#abTrade').textContent = 'Trade up 5';
  const affected = [...new Set(locked.flatMap(g => setsUsing(g.u)))];
  $('#abPin').textContent = !locked.length ? 'Pin' : pinArmed && affected.length ? `Tap again: turns off ${affected.map(st => st.name).join(', ')}` : 'Unpin';
}
$('#abPin').onclick = () => {
  const items = selected(), locked = items.filter(isLocked);
  if (!locked.length) { items.forEach(g => g.pin = true); toast(`Pinned ${items.length}. Pinned cars can't be sold or staked`); }
  else {
    const affected = [...new Set(locked.flatMap(g => setsUsing(g.u)))];
    if (affected.length && !pinArmed) { pinArmed = true; updateActionbar(); return; }
    pinArmed = false;
    affected.forEach(st => deactivateSet(st.id));
    locked.forEach(g => delete g.pin);
    toast(affected.length ? `Unpinned. ${affected.map(st => st.name).join(', ')} turned off` : 'Unpinned');
  }
  save(); renderGarage();
};
$('#abClear').onclick = () => { clearSel(); pinArmed = false; renderGarage(); };
$('#abSell').onclick = () => {
  const items = selected(); if (!items.length || items.some(isLocked)) return;
  const total = items.reduce((a, g) => a + sellValue(g), 0);
  S.garage = S.garage.filter(g => !sel.has(g.u)); S.cash += total; clearSel();
  toast(`Sold ${items.length} for ${money(total)}`); renderTop(); renderGarage(); save();
};
$('#abTrade').onclick = () => {
  const items = selected(); if (items.length !== 5 || items.some(isLocked)) return;
  const rar = owned(items[0]).rarity;
  S.garage = S.garage.filter(g => !sel.has(g.u)); clearSel();
  const d = rollTradeUp(rar);
  $('#openerTitle').textContent = 'Trade-up'; $('#opener').hidden = false;
  reveal(d, {}); renderGarage(); save();
};

/* ---------- tick ---------- */
let saveT = 0, lastTick = Date.now();
setInterval(() => {
  const now = Date.now(), dt = (now - lastTick) / 1000; lastTick = now;
  if (dt > 15) creditAway(dt); else S.cash += income() * dt;
  renderTop();
  if (curTab === 'earn') renderEarn();
  if (curTab === 'games' && !busy) { if (drift.state === 'idle') renderDrift(); if (S.upAt > Date.now() - 1000) renderUpgrade(); if (S.psAt > Date.now() - 1000) renderRace(); }
  if (curTab === 'cases') refreshCases();
  if (curTab === 'garage') { $('#buySlot').disabled = S.cash < slotCost(); }
  if (++saveT >= 20) { saveT = 0; S.seen = Date.now(); save(); }
}, 250);
window.addEventListener('pagehide', () => { S.seen = Date.now(); save(); });
// iOS often skips pagehide when an app is swiped away, so also save whenever the app goes to the background
document.addEventListener('visibilitychange', () => { if (document.hidden) { S.seen = Date.now(); save(); } });

/* home-screen app: offline cache, and ask iOS to keep our storage */
if (window.top === window && (location.protocol === 'https:' || location.hostname === 'localhost') && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
}

/* ---------- boot ---------- */
buildDial(); buildCases();
creditAway((Date.now() - (S.seen || Date.now())) / 1000);
renderTop(); renderEarn(); go('earn');
if (migrated) setTimeout(() => toast(`Cars got real. Your ${migrated} old cars were paid out at $100 each`), 2800);
requestAnimationFrame(frame);
window.__game = { get S() { return S; }, openCase, CASES, go };
})();
