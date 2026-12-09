const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');
const products=require('../data/catalog-snapshot.json');const mappings=require('../data/model-accessories.json');const evidenceLinks=require('../data/compatibility-evidence.json');

// Load the TypeScript modules the same way tests/catalog.test.cjs does, wiring the "@/" imports by hand.
const load=(file,deps)=>{const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;const mod={exports:{}};new Function('require','module','exports',js)(name=>name in deps?deps[name]:require(name),mod,mod.exports);return mod.exports;};
const compatibility=load('lib/compatibility.ts',{'@/data/model-accessories.json':mappings,'@/data/compatibility-evidence.json':evidenceLinks});
const categories=load('lib/assistant-categories.ts',{'@/lib/compatibility':compatibility});
const {makeCategoryCandidates,splitByBudget,sortByClosestToBudget}=load('lib/package-candidates.ts',{'@/lib/compatibility':compatibility,'@/lib/assistant-categories':categories});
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
  for(const type of types){const candidates=makeCategoryCandidates(products,type,'');
    for(const budget of [candidates[0].total,candidates.at(-1).total]){const {within}=splitByBudget(candidates,budget);
      const prompt=buildConsultantPrompt({categoryLabel:'X',subcategory:'',budget,experience:'Nybegynner',ageGroup:'Voksen',needs:'x'.repeat(1000)},promptOptions(within,products));
      const data=JSON.parse(prompt.split('\n\n').at(-1));const ids=data.options.map(o=>o.id);
      assert.ok(ids.length>=1&&ids.length<=8,type);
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
