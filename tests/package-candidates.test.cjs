const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');
const products=require('../data/catalog-snapshot.json');const mappings=require('../data/model-accessories.json');const evidenceLinks=require('../data/compatibility-evidence.json');

// Load the TypeScript modules the same way tests/catalog.test.cjs does, wiring the "@/" imports by hand.
const load=(file,deps)=>{const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;const mod={exports:{}};new Function('require','module','exports',js)(name=>name in deps?deps[name]:require(name),mod,mod.exports);return mod.exports;};
const compatibility=load('lib/compatibility.ts',{'@/data/model-accessories.json':mappings,'@/data/compatibility-evidence.json':evidenceLinks});
const categories=load('lib/assistant-categories.ts',{'@/lib/compatibility':compatibility});
const fpvSpecs=require('../data/fpv-specs.json');
const flight=load('lib/flight-time.ts',{'@/data/fpv-specs.json':fpvSpecs});
const batteryPlan=load('lib/battery-plan.ts',{});
const {makeCategoryCandidates,makeModelCandidates,splitByBudget,sortByClosestToBudget,findPackages,rankPackages}=load('lib/package-candidates.ts',{'@/lib/compatibility':compatibility,'@/lib/assistant-categories':categories,'@/lib/battery-plan':batteryPlan,'@/lib/flight-time':flight});
const {buildConsultantPrompt,promptOptions}=load('lib/package-prompt.ts',{});

const types=Object.keys(categories.ASSISTANT_CATEGORIES).filter(type=>makeCategoryCandidates(products,type,'').length);

test('every category with reviewed models yields candidates, cheapest first, with unique ids',()=>{
  assert.ok(types.length>=4,types.join(','));
  for(const type of types){const candidates=makeCategoryCandidates(products,type,'');
    for(let i=1;i<candidates.length;i++)assert.ok(candidates[i-1].total<=candidates[i].total,type);
    assert.equal(new Set(candidates.map(c=>c.id)).size,candidates.length,type);
    for(const c of candidates){assert.ok(['CONFIRMED','RULE_DERIVED','CONDITIONAL'].includes(c.compatibility),c.id);assert.equal(c.compatibility==='CONDITIONAL',c.cautions.length>0,c.id);assert.equal(c.total,c.lines.reduce((s,l)=>s+l.price*l.quantity,0),c.id);}}
});

test('budget is an absolute limit: no candidate within the budget costs more than it',()=>{
  for(const type of types){const candidates=makeCategoryCandidates(products,type,'');const totals=candidates.map(c=>c.total);
    for(const budget of [totals[0],Math.round((totals[0]+totals.at(-1))/2),totals.at(-1),totals.at(-1)*10]){
      const {within,cheapest}=splitByBudget(candidates,budget);
      assert.ok(within.length>0,type+' '+budget);
      for(const c of within)assert.ok(c.total<=budget,`${type}: ${c.total} > ${budget}`);
      assert.equal(cheapest.total,totals[0]);}}
});

test('a budget below the cheapest package gives no candidates and reports the minimum price',()=>{
  for(const type of types){const candidates=makeCategoryCandidates(products,type,'');const minimum=candidates[0].total;
    const {within,cheapest}=splitByBudget(candidates,minimum-1);
    assert.deepEqual(within,[]);assert.equal(cheapest.total,minimum);assert.equal(cheapest.id,candidates[0].id);
    assert.equal(splitByBudget(candidates,100).within.length,0,type);}
});

test('subcategory minimum reflects only that subcategory',()=>{
  const cars=products.filter(p=>p.kind==='vehicle'&&p.vehicleType==='car'&&mappings[p.id]);
  const subs=[...new Set(cars.flatMap(v=>categories.getVehicleSubcategories(v,products)))];
  for(const sub of subs){const candidates=makeCategoryCandidates(products,'car',sub);if(!candidates.length)continue;
    for(const c of candidates)assert.ok(categories.getVehicleSubcategories(products.find(p=>p.id===c.vehicleId),products).includes(sub));
    assert.ok(splitByBudget(candidates,0).cheapest.total>=makeCategoryCandidates(products,'car','')[0].total);}
});

test('an empty candidate list has no cheapest package',()=>{assert.deepEqual(splitByBudget([],5000),{within:[],cheapest:undefined});});

test('prompt offers only within-budget packages, one per model, and fits a small browser model',()=>{
  for(const request of [undefined,{batteries:6,minutes:45}])for(const type of types){const candidates=makeCategoryCandidates(products,type,'',request);
    for(const budget of [splitByBudget(candidates,0).cheapest.total,candidates.at(-1).total]){const {within}=splitByBudget(candidates,budget);
      const prompt=buildConsultantPrompt({categoryLabel:'X',subcategory:'',budget,experience:'Nybegynner',ageGroup:'Voksen',needs:'x'.repeat(1000),batteries:request?.batteries,targetMinutes:request?.minutes},promptOptions(within,products));
      const data=JSON.parse(prompt.split('\n\n').at(-1));const ids=data.options.map(o=>o.id);
      assert.ok(ids.length>=1&&ids.length<=7,type);
      for(const id of ids)assert.ok(within.some(c=>c.id===id),type+' '+id);
      assert.equal(new Set(data.options.map(o=>o.model)).size,ids.length,type);
      // ~3 characters per token for Norwegian JSON keeps this well under the 4 096-token window.
      assert.ok(prompt.length<7000,`${type}: ${prompt.length}`);
      assert.doesNotMatch(prompt,/rimeligste alternativet/);}}
});

test('display order puts the package closest to the budget first',()=>{
  const candidates=makeCategoryCandidates(products,'car','');const budget=20000;const {within}=splitByBudget(candidates,budget);
  const sorted=sortByClosestToBudget(within,budget);
  assert.equal(sorted.length,within.length);
  assert.equal(sorted[0].total,Math.max(...within.map(c=>c.total)));
  for(let i=1;i<sorted.length;i++)assert.ok(sorted[i-1].total>=sorted[i].total);
  assert.notStrictEqual(sorted,within);assert.equal(within[0].total,Math.min(...within.map(c=>c.total)),'input is not mutated');
});

test('conditional packages are offered with their open points, after the fully checked ones (FR-19)',()=>{
  const freestyle=makeCategoryCandidates(products,'fpv','Freestyle');
  assert.ok(freestyle.length>0,'freestyle packages');
  for(const c of freestyle){assert.ok(['CONFIRMED','RULE_DERIVED','CONDITIONAL'].includes(c.compatibility));if(c.compatibility==='CONDITIONAL')assert.ok(c.cautions.length>0,c.id);}
  // Cars are fully checked, FPV packages all have open points: a mixed list must show the checked ones first.
  const all=[...makeCategoryCandidates(products,'car',''),...freestyle];
  assert.ok(all.some(c=>c.compatibility!=='CONDITIONAL'),'mixed list');
  const budget=Math.max(...all.map(c=>c.total));
  const sorted=sortByClosestToBudget(all,budget);
  const firstConditional=sorted.findIndex(c=>c.compatibility==='CONDITIONAL');
  assert.ok(firstConditional>0,'checked packages come first');
  assert.ok(sorted.slice(firstConditional).every(c=>c.compatibility==='CONDITIONAL'));
});

test('Tinyhawk III Plus is a whoop, not a 5-inch freestyle (FR-20)',()=>{
  assert.ok(!makeCategoryCandidates(products,'fpv','Freestyle').some(c=>c.vehicleId==='61677'));
  assert.ok(makeCategoryCandidates(products,'fpv','Whoop').some(c=>c.vehicleId==='61677'));
});

test('new FPV models give packages in the right subcategory, with catalog prices only (FR-21)',()=>{
  const byId=Object.fromEntries(products.map(p=>[p.id,p]));
  const freestyle=makeCategoryCandidates(products,'fpv','Freestyle');const whoop=makeCategoryCandidates(products,'fpv','Whoop');
  assert.ok(freestyle.some(c=>c.vehicleId==='67561'));
  for(const id of ['73853','75066'])assert.ok(whoop.some(c=>c.vehicleId===id),id);
  for(const c of [...freestyle,...whoop].filter(c=>['67561','73853','75066'].includes(c.vehicleId)))
    for(const l of c.lines)assert.equal(l.price,byId[l.productId].price,c.id+' '+l.productId);
  assert.ok(whoop.filter(c=>c.vehicleId==='75066').every(c=>c.lines.some(l=>l.productId==='69438')),'XT60 to XT30 cable in every Mobula7 O4 package');
});

// --- T-14: batteries and flight time (FR-23–FR-26) ---
const {parseBatteryRequest,packSize,planBatteries}=batteryPlan;
const byId=Object.fromEntries(products.map(p=>[p.id,p]));
const batteryLine=(c,id)=>c.lines.find(l=>l.productId===id);

test('reads a battery count or a time from the customer\'s own words',()=>{
  assert.deepEqual(parseBatteryRequest('Vil ha 4 batterier'),{batteries:4,minutes:null});
  assert.deepEqual(parseBatteryRequest('3 ekstra batterier og 30 min flytid'),{batteries:3,minutes:30});
  assert.deepEqual(parseBatteryRequest('fly i 1 time'),{batteries:null,minutes:60});
  assert.deepEqual(parseBatteryRequest('en halvtime om gangen'),{batteries:null,minutes:30});
  assert.deepEqual(parseBatteryRequest('3S 2200mAh, budsjett 5000'),{batteries:null,minutes:null});
  assert.equal(parseBatteryRequest('99 batterier').batteries,20);
});

test('pack size comes from Elefun\'s product name',()=>{
  assert.equal(packSize(byId['73773']),4);assert.equal(packSize(byId['74497']),5);assert.equal(packSize(byId['52876']),5);assert.equal(packSize(byId['69200']),1);
});

test('30 min for the Air75 II buys enough 4-packs, and the price includes them (AC-23)',()=>{
  const plain=makeModelCandidates(products,byId['73850']);const asked=makeModelCandidates(products,byId['73850'],{batteries:null,minutes:30});
  const c=asked.find(x=>batteryLine(x,'73773'));const p=plain.find(x=>batteryLine(x,'73773')&&x.lines.length===c.lines.length&&x.lines.every((l,i)=>l.productId===c.lines[i].productId));
  assert.ok(c.batteryPlan.batteries>=4,'at least 4 batteries');
  assert.ok(c.batteryPlan.totalMinutes>=30);
  assert.equal(batteryLine(c,'73773').quantity,c.batteryPlan.units);
  assert.equal(c.total,p.total+(c.batteryPlan.units-1)*byId['73773'].price);
});

test('a battery count rounds up to whole sets for a model that uses two at once (AC-24)',()=>{
  const two=products.find(p=>p.kind==='vehicle'&&p.batteryCount===2&&makeModelCandidates(products,p).length);
  const c=makeModelCandidates(products,two,{batteries:3,minutes:null}).find(x=>x.batteryPlan&&x.batteryPlan.batteries>0);
  assert.equal(c.batteryPlan.batteries%2,0);assert.ok(c.batteryPlan.batteries>=4);
});

test('no time is guessed: without data the package keeps one set and says why (AC-25)',()=>{
  const plane=products.find(p=>p.kind==='vehicle'&&p.vehicleType==='plane'&&makeModelCandidates(products,p).some(c=>c.lines.some(l=>l.kind==='battery')));
  const c=makeModelCandidates(products,plane,{batteries:null,minutes:60}).find(x=>x.lines.some(l=>l.kind==='battery'));
  assert.equal(c.batteryPlan.totalMinutes,null);assert.match(c.batteryPlan.note,/kan ikke anslås/);
  assert.equal(c.batteryPlan.batteries,plane.batteryCount*c.batteryPlan.perUnit);
  const kit=makeModelCandidates(products,byId['61677'],{batteries:4,minutes:null})[0];
  assert.equal(kit.batteryPlan.batteries,0);assert.match(kit.batteryPlan.note,/følger med/);
});

test('the budget limit covers all requested batteries (AC-26)',()=>{
  const plain=makeCategoryCandidates(products,'fpv','Whoop');const asked=makeCategoryCandidates(products,'fpv','Whoop',{batteries:12,minutes:null});
  const budget=plain[0].total;
  assert.ok(splitByBudget(plain,budget).within.length>0);
  for(const c of splitByBudget(asked,budget).within)assert.ok(c.total<=budget);
  assert.ok(splitByBudget(asked,budget).cheapest.total>=budget||splitByBudget(asked,budget).within.every(c=>c.batteryPlan.batteries===0),'minimum price includes the batteries');
});

test('packages that meet the battery request come before those that cannot (FR-25)',()=>{
  const asked=makeCategoryCandidates(products,'fpv','Whoop',{batteries:null,minutes:30});
  const sorted=sortByClosestToBudget(asked,20000);
  const firstUnmet=sorted.findIndex(c=>c.batteryPlan?.note);
  assert.ok(firstUnmet>0,'some packages meet the request and come first');
  assert.ok(sorted.slice(firstUnmet).every(c=>c.batteryPlan?.note));
});

test('with a battery request, the minimum price is for a package that meets it (AC-27)',()=>{
  const request={batteries:null,minutes:30};const asked=makeCategoryCandidates(products,'fpv','Whoop',request);
  const {within,cheapest}=splitByBudget(asked,100);
  assert.deepEqual(within,[]);
  assert.ok(cheapest.batteryPlan.batteries>0&&!cheapest.batteryPlan.note,cheapest.vehicleName);
  // A budget that only covers a kit that cannot get more batteries gives the over-budget notice, not that kit.
  const kitOnly=asked.filter(c=>c.batteryPlan.note).map(c=>c.total).sort((a,b)=>a-b)[0];
  assert.ok(kitOnly<cheapest.total);
  assert.deepEqual(splitByBudget(asked,kitOnly).within,[]);
  assert.ok(splitByBudget(asked,cheapest.total).within.some(c=>!c.batteryPlan.note));
  // When no package can meet the request (no time data), the cheapest package is still offered, with its note.
  const planes=makeCategoryCandidates(products,'plane','',{batteries:null,minutes:60});
  const p=splitByBudget(planes,1e6);assert.ok(p.within.length>0);assert.match(p.cheapest.batteryPlan.note,/kan ikke anslås/);
});

test('the model only chooses among packages that meet the battery request when some do',()=>{
  const asked=makeCategoryCandidates(products,'fpv','Whoop',{batteries:null,minutes:30});
  const {within}=splitByBudget(asked,splitByBudget(asked,0).cheapest.total);
  assert.ok(within.some(c=>c.batteryPlan.note),'a kit that cannot meet it is within the budget');
  for(const o of promptOptions(within,products))assert.ok(!within.find(c=>c.id===o.id).batteryPlan.note,o.id);
});

// --- 006: model type from the description, three ranked packages ---

test('a type written in the description is recognised, and the menu wins (FR-01 in 006)',()=>{
  assert.equal(categories.subcategoryFromText('Jeg vil ha en monstertruck','car'),'Monstertruck');
  assert.equal(categories.subcategoryFromText('en Monster Truck til sønnen','car'),'Monstertruck');
  assert.equal(categories.subcategoryFromText('en liten crawler','car'),'Crawler');
  assert.equal(categories.subcategoryFromText('monstertruck','plane'),'');
  assert.equal(categories.subcategoryFromText('gave til en nybegynner','car'),'');
});

test('«monstertruck» puts the Mini Kraton first and fills up with other cars (AC-01, AC-02, AC-05 in 006)',()=>{
  const found=findPackages(products,{vehicleType:'car',subcategory:'Monstertruck',budget:5000});
  assert.equal(found.status,'ok');
  assert.equal(found.podium.length,3);
  assert.equal(found.podium[0].vehicleId,'72438');
  assert.ok(found.podium.slice(1).every(c=>c.vehicleId!=='72438'));
  assert.match(found.notice,/bare 1 monstertruck-pakke/);
  for(const c of found.podium)assert.ok(c.total<=5000);
  assert.ok(found.podium[1].total<=found.podium[2].total);
});

test('three different models in rising price when enough models fit (AC-04 in 006)',()=>{
  const found=findPackages(products,{vehicleType:'car',subcategory:'',budget:20000});
  assert.equal(found.status,'ok');assert.equal(found.notice,null);
  assert.equal(new Set(found.podium.map(c=>c.vehicleId)).size,3);
  for(let i=1;i<3;i++)assert.ok(found.podium[i-1].total<=found.podium[i].total);
  assert.equal(found.podium[0].total,Math.min(...makeCategoryCandidates(products,'car','').map(c=>c.total)));
});

test('a battery request is kept on the ranked packages and the budget still holds (AC-07 in 006)',()=>{
  const found=findPackages(products,{vehicleType:'fpv',subcategory:'Whoop',budget:20000},{batteries:4,minutes:null});
  assert.equal(found.status,'ok');
  for(const c of found.podium){assert.ok(c.total<=20000);assert.equal(c.total,c.lines.reduce((s,l)=>s+l.price*l.quantity,0));}
  assert.ok(found.podium[0].batteryPlan.batteries>=4);
});

test('over-budget and unknown types still behave (FR-01 in 004, FR-03 in 006)',()=>{
  assert.equal(findPackages(products,{vehicleType:'car',subcategory:'Monstertruck',budget:100}).status,'over-budget');
  const unknown=findPackages(products,{vehicleType:'car',subcategory:'Finnes ikke',budget:20000});
  assert.equal(unknown.status,'ok');assert.match(unknown.notice,/ingen finnes ikke-pakker/);
});

test('rankPackages puts met requests, then checked packages, then the lowest price first',()=>{
  const all=makeCategoryCandidates(products,'fpv','');const ranked=rankPackages(all);
  assert.equal(ranked.length,all.length);
  const keys=ranked.map(c=>[c.batteryPlan?.note?1:0,c.compatibility==='CONDITIONAL'?1:0,c.total]);
  for(let i=1;i<keys.length;i++)assert.ok(keys[i-1][0]<keys[i][0]||keys[i-1][0]===keys[i][0]&&(keys[i-1][1]<keys[i][1]||keys[i-1][1]===keys[i][1]&&keys[i-1][2]<=keys[i][2]));
});

test('«fly langt» gives the long range type, and the level steers the ranking (FR-01, FR-08 in 006)',()=>{
  assert.equal(categories.subcategoryFromText('Jeg vil fly langt','fpv'),'Long range');
  assert.equal(categories.subcategoryFromText('Jeg vil fly langt','car'),'');
  const far=findPackages(products,{vehicleType:'fpv',subcategory:'Long range',budget:20000,experience:'Erfaren'});
  assert.equal(far.status,'ok');
  assert.match(products.find(p=>p.id===far.podium[0].vehicleId).name,/CineLR/);
  assert.equal(findPackages(products,{vehicleType:'fpv',subcategory:'Long range',budget:5000}).status,'over-budget');
  const beginner=findPackages(products,{vehicleType:'fpv',subcategory:'',budget:20000,experience:'Nybegynner'});
  for(const c of beginner.podium)assert.ok(products.find(p=>p.id===c.vehicleId).tags.includes('experience:beginner'),c.vehicleName);
  const expert=findPackages(products,{vehicleType:'car',subcategory:'',budget:20000,experience:'Erfaren'});
  for(const c of expert.podium)assert.ok(products.find(p=>p.id===c.vehicleId).tags.includes('experience:experienced'),c.vehicleName);
});

// --- 007: what a battery choice gives and costs ---
const compare=load('lib/package-compare.ts',{});

test('a model with several batteries lists the others with price and time differences (FR-02 in 007)',()=>{
  const found=findPackages(products,{vehicleType:'fpv',subcategory:'',budget:50000,experience:'Erfaren'},{batteries:null,minutes:null});
  const withOptions=makeCategoryCandidates(products,'car','').filter(c=>c.batteryOptions?.length);
  assert.ok(withOptions.length>0,'some car has more than one battery');
  for(const c of withOptions){
    assert.ok(c.batteryFacts,c.id);
    for(const o of c.batteryOptions){assert.notEqual(o.name,c.batteryFacts.name);assert.equal(o.priceDelta,o.total-c.total);
      if(o.minutesDelta!==null)assert.ok(Number.isFinite(o.minutesDelta));
      assert.ok(compare.optionPoints(o).length>0);}
  }
  assert.equal(found.status,'ok');
});

test('comparison with first place only states facts from the packages (FR-03 in 007)',()=>{
  const found=findPackages(products,{vehicleType:'car',subcategory:'',budget:20000,experience:'Nybegynner'});
  const [first,second]=found.podium;
  assert.deepEqual(compare.compareWithFirst(first,first),[]);
  const points=compare.compareWithFirst(second,first);
  const price=points.find(p=>/dyrere|billigere/.test(p.text));
  assert.ok(price);assert.match(price.text,new RegExp(String(Math.abs(second.total-first.total)).slice(-3)));
  assert.ok(compare.BATTERY_EXPLAINER.length>=3);
  assert.match(compare.batteryLine({name:'x',cells:3,capacityMah:5000,count:2,minutesEach:15,timeWord:'kjøretid'}),/3S 5000 mAh · 2 batterier · ca\. 15 min kjøretid per lading \(anslag\)/);
});
