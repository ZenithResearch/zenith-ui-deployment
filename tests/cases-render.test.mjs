import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as contract from '../dist/Cases/CasesTypes.js';
const source={key:'source-one',label:'Service',kind:'local_intake',state:'fresh',storeId:'store-one',datasetEpoch:'epoch-one'};
const row={id:'case-one',serviceRequestId:'request-one',obligation:'Prepare a quote',state:'open',version:1,createdAt:'2030-01-01T00:00:00Z',updatedAt:'2030-01-01T00:00:00Z',currentPlanRevisionId:null};
const fixture=()=>({sources:[{...source}],scope:{workspaceId:'workspace',sourceKey:source.key,storeId:source.storeId,datasetEpoch:source.datasetEpoch,viewerId:'viewer',authorityEpoch:'authority'},page:{rows:[{...row}],nextCursor:null,visibilityRevision:'visibility',coverage:'authorized_scope',observedAt:row.createdAt},detail:{case:{...row},plan:{state:'none'}}});
// Unit-level JSX tree execution without a browser or a second React renderer.
// This verifies controlled callbacks and accessible names, not DOM layout/focus.
const jsx=(type,props,key)=>({type,props:props||{},key});
const compiled=ts.transpileModule(readFileSync(new URL('../src/Cases/CasesWorkbench.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
const exported={};
vm.runInNewContext(compiled,{exports:exported,require(name){
 if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:Symbol.for('fragment')};
 if(name==='react')return {useId:()=> 'case-test'};
 if(name.endsWith('CasesTypes.ts'))return contract;
 if(name.endsWith('YourHub.tsx'))return {ResourceCanvas:({children})=>children};
 if(name.endsWith('HubNavigation.tsx'))return {HubNavigationLink:props=>jsx('a',props)};
 if(name.endsWith('.css'))return {};
 throw Error('Unexpected dependency '+name);
}});
function flatten(node){if(node==null||typeof node==='boolean')return [];if(Array.isArray(node))return node.flatMap(flatten);if(typeof node!=='object')return [node];if(typeof node.type==='function')return flatten(node.type(node.props));return [node,...flatten(node.props.children)];}
function render(overrides={}){const calls=[];const props={model:fixture(),view:{sourceKey:source.key,selectedCaseId:row.id,stateFilter:'all',section:'overview'},onViewChange:v=>calls.push(v),onRefresh:()=>calls.push('refresh'),onLoadMore:()=>calls.push('more'),...overrides};const nodes=flatten(exported.CasesWorkbench(props));return {nodes,calls,props,text:nodes.filter(n=>typeof n==='string'||typeof n==='number').join(' ')};}
test('Case detail expands inline with named sections and an exact disclosure relationship',()=>{
 const {nodes,text,calls}=render();const rowButton=nodes.find(n=>n.props?.className==='zn-cases__row');
 assert.equal(rowButton.props['aria-expanded'],true);
 assert.ok(nodes.some(n=>n.type==='section'&&n.props.id===rowButton.props['aria-controls']));
 const sectionNames=nodes.filter(n=>n.type==='button'&&n.props['aria-pressed']!==undefined).map(n=>n.props.children);
 assert.deepEqual(sectionNames,['Overview','Progress','Plan','Activity','Evidence']);
 assert.ok(text.includes('Open · no plan yet'));assert.deepEqual(calls,[]);
 assert.ok(nodes.some(n=>n.type==='button'&&n.props['aria-label']==='Refresh Cases'));
});
test('no-plan inspection has no fabricated progress, graph or execution action',()=>{
 const {nodes,text}=render({view:{sourceKey:source.key,selectedCaseId:row.id,stateFilter:'all',section:'plan'}});
 assert.ok(text.includes('No plan yet.'));assert.equal(nodes.some(n=>n.type==='svg'&&n.props.role==='img'),false);
 assert.equal(nodes.some(n=>n.props?.role==='progressbar'),false);
 assert.equal(text.includes('0%'),false);assert.equal(nodes.some(n=>n.type==='button'&&/execute|approve|close Case/i.test(String(n.props.children))),false);
});
test('the proposal slot supplements Plan inspection and receives its admitted Case only',()=>{
 const seen=[],renderPlanProposals=value=>{seen.push(value);return jsx('p',{children:'Retained proposals'});};
 const view={sourceKey:source.key,selectedCaseId:row.id,stateFilter:'all',section:'plan'};
 const plan=render({view,renderPlanProposals});
 assert.ok(plan.text.includes('Retained proposals'));
 assert.ok(plan.text.includes('No plan yet.'));
 assert.equal(seen[0].detail.case.id,row.id);
 assert.equal(seen[0].scope.sourceKey,source.key);
 render({view:{...view,section:'overview'},renderPlanProposals});
 render({view:{...view,sourceKey:'other'},renderPlanProposals});
 assert.equal(seen.length,1);
});
test('source selection clears Case selection without fetching or granting in the component',()=>{
 const {nodes,calls}=render();const select=nodes.find(n=>n.type==='select');select.props.onChange({target:{value:'another-source'}});
 assert.equal(calls.length,1);assert.equal(calls[0].sourceKey,'another-source');assert.equal(calls[0].selectedCaseId,'');assert.equal(calls[0].section,'overview');
});
test('mismatched selected source never exposes another source’s obligation',()=>{
 const model=fixture();model.sources.push({...source,key:'source-two',label:'Other',storeId:'store-two'});
 const view={sourceKey:'source-two',selectedCaseId:row.id,stateFilter:'all',section:'overview'};
 const {text}=render({model,view});assert.equal(text.includes(row.obligation),false);
});
test('denied source and invalid model do not render private content as an empty success',()=>{
 const model=fixture();model.sources[0].state='forbidden';model.page=null;model.detail=null;
 const denied=render({model});assert.ok(denied.text.includes('Reader access denied'));assert.equal(denied.text.includes(row.obligation),false);assert.equal(denied.text.includes('No Cases in this authorized page'),false);
 const bad=fixture();bad.scope.datasetEpoch='replacement';const invalid=render({model:bad});
 assert.ok(invalid.text.includes('Cases data could not be validated'));assert.equal(invalid.text.includes(row.obligation),false);assert.equal(invalid.text.includes('No Case sources are registered'),false);
 const unrelated=render({model:fixture(),view:{sourceKey:'source-one',selectedCaseId:'different',stateFilter:'all',section:'overview'}});
 assert.equal(unrelated.text.includes('Source Request'),false);
});

test('activity cursor copy is direction-neutral and locale timestamps allow hydration variation',()=>{
 const model=fixture();model.detail.activity={state:'available',entries:[{id:'event-one',at:row.createdAt,operation:'case.create'}],nextCursor:'opaque-next'};
 const {text,nodes}=render({model,view:{sourceKey:source.key,selectedCaseId:row.id,stateFilter:'all',section:'activity'}});
 assert.ok(text.includes('More activity remains outside this page.'));assert.equal(text.includes('Earlier activity'),false);
 const times=nodes.filter(n=>n.type==='time');assert.ok(times.length>0);assert.ok(times.every(n=>n.props.suppressHydrationWarning===true&&typeof n.props.dateTime==='string'));
});

test('host section slot receives only admitted detail and activity continuation stays an explicit callback',()=>{
 const seen=[];const slot=render({renderSection:v=>{seen.push(v);return jsx('p',{children:'Connected graph'});}});assert.ok(slot.text.includes('Connected graph'));assert.equal(seen.length,1);assert.equal(seen[0].detail.case.id,row.id);assert.equal(seen[0].scope.sourceKey,source.key);
 render({view:{sourceKey:'other',selectedCaseId:row.id,stateFilter:'all',section:'plan'},renderSection:v=>seen.push(v)});assert.equal(seen.length,1);
 const model=fixture();model.detail.activity={state:'available',entries:[],nextCursor:'next'};let count=0;const out=render({model,view:{sourceKey:source.key,selectedCaseId:row.id,stateFilter:'all',section:'activity'},onLoadMoreActivity:()=>count++});out.nodes.find(n=>n.type==='button'&&n.props.children==='Load next activity page').props.onClick();assert.equal(count,1);
});
