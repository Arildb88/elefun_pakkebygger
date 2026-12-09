const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');
const products=require('../data/catalog-snapshot.json');const mappings=require('../data/model-accessories.json');const evidenceLinks=require('../data/compatibility-evidence.json');

// Same loader as tests/package-candidates.test.cjs.
const load=(file,deps)=>{const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;const mod={exports:{}};new Function('require','module','exports',js)(name=>name in deps?deps[name]:require(name),mod,mod.exports);return mod.exports;};
const compatibility=load('lib/compatibility.ts',{'@/data/model-accessories.json':mappings,'@/data/compatibility-evidence.json':evidenceLinks});
const categories=load('lib/assistant-categories.ts',{'@/lib/compatibility':compatibility});
const flight=load('lib/flight-time.ts',{'@/data/fpv-specs.json':require('../data/fpv-specs.json')});const batteryPlan=load('lib/battery-plan.ts',{});
const candidatesLib=load('lib/package-candidates.ts',{'@/lib/compatibility':compatibility,'@/lib/assistant-categories':categories,'@/lib/battery-plan':batteryPlan,'@/lib/flight-time':flight});
const {parseCustomer,parseSuggestionInput,buildSuggestion,parsePatch}=load('lib/package-suggestions.ts',{'@/lib/assistant-categories':categories,'@/lib/package-candidates':candidatesLib,'@/lib/battery-plan':batteryPlan});

const all=candidatesLib.makeCategoryCandidates(products,'car','');
const budget=all[Math.floor(all.length/2)].total;
const within=candidatesLib.splitByBudget(all,budget).within;
const customer={vehicleType:'car',subcategory:'',budget,experience:'Nybegynner',ageGroup:'Voksen',needs:'Gave'};
const aiBody={source:'ai',customer,candidateId:within[0].id,title:'Tittel',summary:'Begrunnelse',model:'qwen'};

test('parseCustomer rejects unknown category and non-positive budget',()=>{
  assert.equal(parseCustomer({...customer,vehicleType:'ufo'}),null);
  assert.equal(parseCustomer({...customer,budget:0}),null);
  assert.equal(parseCustomer(null),null);
  assert.equal(parseCustomer(customer).categoryLabel,categories.ASSISTANT_CATEGORIES.car);
});

test('save input: AI needs title and summary, cart does not, and text is capped',()=>{
  assert.equal(typeof parseSuggestionInput({...aiBody,title:''}),'string');
  assert.equal(typeof parseSuggestionInput({...aiBody,source:'other'}),'string');
  const cart=parseSuggestionInput({source:'cart',customer,candidateId:within[0].id});
  assert.equal(cart.model,'Uten språkmodell');
  const long=parseSuggestionInput({...aiBody,title:'x'.repeat(500),summary:'y'.repeat(5000)});
  assert.equal(long.title.length,120);assert.equal(long.summary.length,1000);
});

test('only a package the server recalculated within the budget is stored, with catalog prices (FR-18, AC-16)',()=>{
  const input=parseSuggestionInput(aiBody);
  const draft=buildSuggestion(input,within,'id-1','2026-12-09T10:00:00.000Z');
  assert.equal(draft.selectedCandidateId,within[0].id);
  assert.equal(draft.addedToCartAt,null);
  for(const c of draft.alternatives)assert.ok(c.total<=budget);
  assert.equal(draft.alternatives.length,within.length);
  const outside=all.find(c=>c.total>budget);
  assert.equal(buildSuggestion({...input,candidateId:outside.id},within,'id-2','now'),null);
  assert.equal(buildSuggestion({...input,candidateId:'pakke-999'},within,'id-3','now'),null);
  const cart=buildSuggestion(parseSuggestionInput({source:'cart',customer,candidateId:within[0].id}),within,'id-4','now');
  assert.equal(cart.addedToCartAt,'now');assert.ok(cart.title.length>0);
});

test('admin changes: only stored alternatives and known statuses',()=>{
  const draft=buildSuggestion(parseSuggestionInput(aiBody),within,'id-1','now');
  assert.deepEqual(parsePatch({status:'approved'},draft),{status:'approved'});
  assert.equal(typeof parsePatch({status:'shipped'},draft),'string');
  assert.equal(typeof parsePatch({selectedCandidateId:'pakke-999'},draft),'string');
  assert.equal(typeof parsePatch({},draft),'string');
  assert.equal(parsePatch({title:'z'.repeat(300)},draft).title.length,120);
});
