/* Pure game rules. No DOM here, so sim.js can run it in Node. */
const RARITIES = [
  {id:'common',    name:'Common',    w:65,  color:'#8795a8'},
  {id:'uncommon',  name:'Uncommon',  w:22,  color:'#3ddc97'},
  {id:'rare',      name:'Rare',      w:9,   color:'#3d8bff'},
  {id:'epic',      name:'Epic',      w:3,   color:'#a46bff'},
  {id:'legendary', name:'Legendary', w:0.8, color:'#ffb12e'},
  {id:'mythic',    name:'Mythic',    w:0.2, color:'#ff3d77'},
];
const RAR = Object.fromEntries(RARITIES.map(r => [r.id, r]));
const PAINTS = [
  {n:'Rosso',h:358,s:78,l:44},{n:'Nero',h:220,s:10,l:13},{n:'Bianco',h:40,s:12,l:88},{n:'Silver',h:210,s:7,l:66},
  {n:'Gulf Blue',h:197,s:58,l:64},{n:'Racing Green',h:152,s:55,l:22},{n:'Giallo',h:48,s:95,l:52},{n:'Arancio',h:24,s:92,l:52},
  {n:'Midnight Blue',h:225,s:60,l:26},{n:'Viola',h:280,s:48,l:40},{n:'Lime',h:85,s:75,l:47},{n:'Bronze',h:30,s:45,l:40},
];
const VALUE_SCALE = 0.002;
const CONDS = [[0.2,'Rust bucket'],[0.4,'Worn'],[0.65,'Good'],[0.88,'Showroom'],[1.01,'Mint']];
const RENT_RATE = 0.00004; // garage income per second as a share of car value (about 14% an hour)

function condLabel(c){ for (const [m,n] of CONDS) if (c < m) return n; return 'Mint'; }
function condMult(c){ return 0.3 + 1.5*c*c; }
function carValue(car, c){ return Math.max(1, Math.round(car.base * VALUE_SCALE * condMult(c))); }
function rollCondition(skew){ const c = (Math.random()+Math.random())/2; return Math.pow(c, skew||1); }
const rollPaint = () => Math.floor(Math.random()*PAINTS.length);
function rarityOdds(pool){
  const present = RARITIES.filter(r => pool.some(c => c.rarity === r.id));
  const tot = present.reduce((a,r) => a + r.w, 0);
  return present.map(r => ({...r, p: r.w/tot, cars: pool.filter(c => c.rarity === r.id)}));
}
function rollDrop(cs){
  const odds = rarityOdds(cs.pool);
  let x = Math.random(), acc = 0, pick = odds[odds.length-1];
  for (const o of odds){ acc += o.p; if (x < acc){ pick = o; break; } }
  const car = pick.cars[Math.floor(Math.random()*pick.cars.length)];
  return {id: car.id, c: rollCondition(cs.skew), p: rollPaint()};
}
function rollTradeUp(rarityId){
  const i = RARITIES.findIndex(r => r.id === rarityId);
  const pool = CARS.filter(c => c.rarity === RARITIES[i+1].id);
  const car = pool[Math.floor(Math.random()*pool.length)];
  return {id: car.id, c: rollCondition(1), p: rollPaint()};
}
/* A random car whose value lands near target, by solving for its condition. Used by Upgrade and Pink slips. */
function carOfValue(target){
  const lo = c => c.base*VALUE_SCALE*condMult(0), hi = c => c.base*VALUE_SCALE*condMult(1);
  let cands = CARS.filter(c => lo(c) <= target && target <= hi(c));
  if (!cands.length){
    const top = CARS.reduce((a,b) => hi(b) > hi(a) ? b : a);
    if (target > hi(top)) return {id: top.id, c: 1, p: rollPaint()};
    const bot = CARS.reduce((a,b) => lo(b) < lo(a) ? b : a);
    return {id: bot.id, c: 0, p: rollPaint()};
  }
  const car = cands[Math.floor(Math.random()*cands.length)];
  const m = target / (car.base*VALUE_SCALE);
  const c = Math.min(1, Math.max(0, Math.sqrt(Math.max(0, (m-0.3)/1.5))));
  return {id: car.id, c, p: rollPaint()};
}
CASES.forEach(cs => { cs.pool = CARS.filter(cs.filter); });
