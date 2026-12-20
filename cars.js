/* Real cars. base = rough real-world market value in USD; the game multiplies it by VALUE_SCALE (engine.js).
   body picks the drawing template in art.js. */
const CAR_ROWS = [
  // id, name, body, era, country, rarity, base
  // classics (before 1990)
  ['beetle','Volkswagen Beetle 1967','bug','classic','DE','common',15000],
  ['beetle-cab','Volkswagen Beetle Cabriolet 1972','conv','classic','DE','common',22000],
  ['mini','Austin Mini Cooper S 1965','hatch','classic','GB','common',28000],
  ['fiat500','Fiat 500 F 1968','bug','classic','IT','common',14000],
  ['f100','Ford F-100 1956','truck','classic','US','common',30000],
  ['volvo240','Volvo 240 Estate 1985','wagon','classic','SE','common',12000],
  ['240z','Datsun 240Z 1971','coupe','classic','JP','uncommon',45000],
  ['mustang65','Ford Mustang Fastback 1965','muscle','classic','US','uncommon',60000],
  ['bronco66','Ford Bronco 1966','suv','classic','US','uncommon',70000],
  ['fj40','Toyota Land Cruiser FJ40','suv','classic','JP','uncommon',55000],
  ['duetto','Alfa Romeo Spider Duetto 1966','conv','classic','IT','uncommon',45000],
  ['etype','Jaguar E-Type Roadster 1961','conv','classic','GB','rare',180000],
  ['charger69','Dodge Charger R/T 1969','muscle','classic','US','rare',150000],
  ['camaro69','Chevrolet Camaro Z/28 1969','muscle','classic','US','rare',120000],
  ['300sl','Mercedes-Benz 300 SL Gullwing','coupe','classic','DE','epic',1500000],
  ['cobra','Shelby Cobra 427','conv','classic','US','epic',1200000],
  ['2000gt','Toyota 2000GT 1967','coupe','classic','JP','epic',1000000],
  ['miura','Lamborghini Miura SV 1971','super','classic','IT','legendary',3000000],
  ['gt40','Ford GT40 Mk I 1966','super','classic','US','legendary',9000000],
  ['250gto','Ferrari 250 GTO 1962','coupe','classic','IT','mythic',50000000],
  ['250tr','Ferrari 250 Testa Rossa 1958','conv','classic','IT','mythic',40000000],
  // modern (1990 on)
  ['gr86','Toyota GR86','coupe','modern','JP','common',32000],
  ['civic-r','Honda Civic Type R','hatch','modern','JP','common',45000],
  ['mx5','Mazda MX-5 Miata','conv','modern','JP','common',30000],
  ['hilux','Toyota Hilux','truck','modern','JP','common',38000],
  ['golf-gti','Volkswagen Golf GTI','hatch','modern','DE','common',33000],
  ['mustang-gt','Ford Mustang GT','muscle','modern','US','common',45000],
  ['wrangler','Jeep Wrangler Rubicon','suv','modern','US','common',50000],
  ['m4','BMW M4 Competition','coupe','modern','DE','uncommon',85000],
  ['z4','BMW Z4 M40i','conv','modern','DE','uncommon',68000],
  ['rx7','Mazda RX-7 FD 1993','coupe','modern','JP','uncommon',70000],
  ['evo6','Mitsubishi Lancer Evolution VI','sedan','modern','JP','uncommon',65000],
  ['trx','Ram 1500 TRX','truck','modern','US','uncommon',95000],
  ['cybertruck','Tesla Cybertruck','cyber','modern','US','uncommon',90000],
  ['supra-mk4','Toyota Supra Mk4 Turbo','coupe','modern','JP','rare',130000],
  ['nsx','Honda NSX 1991','super','modern','JP','rare',150000],
  ['g63','Mercedes-AMG G 63','suv','modern','DE','rare',180000],
  ['h1','Hummer H1 Alpha','suv','modern','US','rare',150000],
  ['r34','Nissan Skyline GT-R V-Spec R34','coupe','modern','JP','epic',300000],
  ['22b','Subaru Impreza 22B STi','sedan','modern','JP','epic',450000],
  ['urus','Lamborghini Urus Performante','suv','modern','IT','epic',260000],
  ['brabus-xlp','Brabus 800 Adventure XLP','truck','modern','DE','epic',600000],
  ['lfa','Lexus LFA','super','modern','JP','legendary',900000],
  ['cullinan','Rolls-Royce Cullinan','suv','modern','GB','legendary',420000],
  ['g6x6','Mercedes-AMG G 63 6x6','truck','modern','DE','mythic',1200000],
  ['r390','Nissan R390 GT1 Road Car','super','modern','JP','mythic',5000000],
  // supercars
  ['c8','Chevrolet Corvette C8','super','super','US','common',70000],
  ['911','Porsche 911 Carrera','coupe','super','DE','common',120000],
  ['r8','Audi R8 V10','super','super','DE','uncommon',160000],
  ['gtr-nismo','Nissan GT-R Nismo','coupe','super','JP','uncommon',220000],
  ['gt3rs','Porsche 911 GT3 RS','coupe','super','DE','rare',320000],
  ['720s','McLaren 720S','super','super','GB','rare',300000],
  ['812gts','Ferrari 812 GTS','conv','super','IT','rare',420000],
  ['svj','Lamborghini Aventador SVJ','super','super','IT','epic',650000],
  ['sf90','Ferrari SF90 Spider','conv','super','IT','epic',550000],
  ['fordgt','Ford GT 2017','super','super','US','epic',1100000],
  ['p1','McLaren P1','super','super','GB','legendary',1600000],
  ['918','Porsche 918 Spyder','conv','super','DE','legendary',1800000],
  ['laferrari','Ferrari LaFerrari','super','super','IT','legendary',3500000],
  ['chiron','Bugatti Chiron Super Sport 300+','super','super','FR','mythic',4000000],
  ['jesko','Koenigsegg Jesko Absolut','super','super','SE','mythic',3500000],
  ['mclaren-f1','McLaren F1 1994','super','super','GB','mythic',20000000],
];
const CARS = CAR_ROWS.map(([id,name,body,era,country,rarity,base]) => ({id,name,body,era,country,rarity,base}));
const CAR = Object.fromEntries(CARS.map(c => [c.id, c]));

/* skew > 1 pushes condition worse, < 1 better. Prices tuned with sim.js to about 80% expected return. */
const CASES = [
  {id:'barn', paint:0,  name:'Barn Finds',         blurb:'Classics from before 1990. Mostly rusty, sometimes a Ferrari.', color:'#c98a4b', skew:1.35, price:350, show:'250gto', filter:c=>c.era==='classic'},
  {id:'jdm', paint:2,   name:'JDM Legends',        blurb:'Japan only. From the GR86 to the LFA and R390.',                         color:'#ff5d73', skew:1,    price:175, show:'r34',    filter:c=>c.country==='JP'},
  {id:'euro', paint:3, name:'Euro Imports',       blurb:'Europe only, from a Fiat 500 to the 250 GTO.',               color:'#a46bff', skew:1,    price:275, show:'300sl',  filter:c=>['DE','GB','IT','SE','FR'].includes(c.country)&&c.era!=='super'},
  {id:'crew', paint:11,  name:'Crew Cab',           blurb:'SUVs and pickups, from farm trucks to a 6x6.',                    color:'#3ddc97', skew:1,    price:150, show:'g6x6',   filter:c=>['suv','truck','cyber'].includes(c.body)},
  {id:'coupe', paint:4, name:'Coupe Club',         blurb:'Sports coupes and muscle, classic and modern.',                   color:'#3d8bff', skew:1,    price:325, show:'gt40',   filter:c=>['coupe','muscle','super'].includes(c.body)&&c.era!=='super'},
  {id:'conv', paint:6,  name:'Convertible Season', blurb:'Roof down. From Miatas to the Testa Rossa.',                      color:'#2fd1c5', skew:1,    price:350, show:'918',    filter:c=>c.body==='conv'},
  {id:'vault', paint:8, name:'Supercar Vault',     blurb:'Modern supercars and hypercars. Better condition on average.',   color:'#ffb12e', skew:0.8,  price:425, show:'chiron', filter:c=>c.era==='super'},
];

/* Collection sets. A set can be switched on (max 3 at once) only while every car in it is in the garage.
   Switching it on pins those cars so they cannot be sold or staked by accident. */
const SETS = [
  {id:'daily',   name:'Daily Drivers',      cars:['beetle','fiat500','mini','volvo240','golf-gti','civic-r'], bonus:{tap:.30}},
  {id:'pickup',  name:'Pickup Line',        cars:['f100','hilux','trx','cybertruck'],                         bonus:{rent:.25}},
  {id:'open',    name:'Open Top',           cars:['beetle-cab','mx5','duetto','z4','etype'],                  bonus:{auto:.50}},
  {id:'muscle',  name:'American Muscle',    cars:['mustang65','mustang-gt','charger69','camaro69','c8'],      bonus:{tap:.40}},
  {id:'offroad', name:'Off the Road',       cars:['wrangler','bronco66','fj40','g63','h1'],                   bonus:{rent:.30}},
  {id:'jdm',     name:'JDM Heroes',         cars:['240z','rx7','evo6','supra-mk4','nsx','r34'],               bonus:{drift:.60}},
  {id:'german',  name:'German Engineering', cars:['911','gt3rs','m4','r8','300sl'],                           bonus:{sell:.10}},
  {id:'bulls',   name:'Raging Bulls',       cars:['urus','svj','miura'],                                      bonus:{all:.25}},
  {id:'lemans',  name:'Le Mans Legends',    cars:['gt40','fordgt','r390','mclaren-f1'],                       bonus:{drift:.50, all:.15}},
  {id:'trinity', name:'Holy Trinity',       cars:['p1','918','laferrari'],                                    bonus:{all:.40}},
  {id:'ferrari', name:'Prancing Horse',     cars:['812gts','sf90','laferrari','250tr','250gto'],              bonus:{all:.50}},
  {id:'hyper',   name:'Hypercar Kings',     cars:['chiron','jesko','mclaren-f1'],                             bonus:{all:.75}},
];
const SET = Object.fromEntries(SETS.map(s => [s.id, s]));
