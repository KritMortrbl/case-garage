// Run: node sim.js  (prints expected return per case so prices can be tuned)
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(__dirname+'/cars.js','utf8')+fs.readFileSync(__dirname+'/engine.js','utf8')+`
const N=200000, out=[];
for(const cs of CASES){
  let sum=0, vals=[];
  for(let i=0;i<N;i++){const d=rollDrop(cs);const v=carValue(CAR[d.id],d.c);sum+=v;vals.push(v);}
  vals.sort((a,b)=>a-b);
  const ev=sum/N, price=cs.price||Math.round(ev/0.8);
  const win=vals.filter(v=>v>price).length/N;
  out.push({case:cs.id,pool:cs.pool.length,ev:Math.round(ev),suggested:Math.round(ev/0.8),price,median:vals[N>>1],p90:vals[Math.floor(N*.9)],p99:vals[Math.floor(N*.99)],profitChance:(win*100).toFixed(1)+'%',ret:(ev/price*100).toFixed(0)+'%'});
  // check all rarities present
  const miss=RARITIES.filter(r=>!cs.pool.some(c=>c.rarity===r.id)).map(r=>r.id);
  if(miss.length) out.push({WARN:cs.id+' missing '+miss});
}
// trade-up EV: 5 of rarity r -> next rarity
for(const r of RARITIES.slice(0,5)){
  let inV=0,outV=0,n=20000;
  const cars=CARS.filter(c=>c.rarity===r.id);
  for(let i=0;i<n;i++){
    for(let k=0;k<5;k++){const c=cars[Math.floor(Math.random()*cars.length)];inV+=carValue(c,rollCondition(1));}
    const d=rollTradeUp(r.id);outV+=carValue(CAR[d.id],d.c);
  }
  out.push({tradeup:r.id,avgIn5:Math.round(inV/n),avgOut:Math.round(outV/n)});
}
console.log(JSON.stringify(out,null,1));
`;
vm.runInNewContext(code,{console});
