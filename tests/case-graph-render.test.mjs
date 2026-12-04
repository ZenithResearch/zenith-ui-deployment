import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as contract from '../dist/Cases/CaseGraphTypes.js';
import {model,evidence,scope,largeGraph} from './fixtures/case-graph.fixture.mjs';
const jsx=(type,props,key)=>({type,props:props||{},key});
const compiled=ts.transpileModule(readFileSync(new URL('../src/Cases/CaseGraphInspector.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
const exported={};vm.runInNewContext(compiled,{exports:exported,require(name){if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:Symbol.for('fragment')};if(name==='react')return {useId:()=> 'graph-test'};if(name.endsWith('CaseGraphTypes.ts'))return contract;if(name.endsWith('.css'))return {};throw Error('Unexpected dependency '+name);}});
function flatten(n){if(n==null||typeof n==='boolean')return [];if(Array.isArray(n))return n.flatMap(flatten);if(typeof n!=='object')return [n];if(typeof n.type==='function')return flatten(n.type(n.props));return [n,...flatten(n.props.children)];}
function render(overrides={}){const calls=[];const props={model:model(),expectedScope:{...scope},caseId:'case-one',casePlanId:'plan-one',mode:'handling',selectedNodeId:'review',nodePage:0,onModeChange:v=>calls.push(['mode',v]),onSelectNode:v=>calls.push(['node',v]),onNodePageChange:v=>calls.push(['page',v]),onLoadMore:(m,c)=>calls.push(['load',m,c]),...overrides};const nodes=flatten(exported.CaseGraphInspector(props));return {nodes,calls,text:nodes.filter(n=>typeof n==='string'||typeof n==='number').join(' ').replace(/\s+/g,' ').trim()};}
test('Case plan and Runtime execution are separate controlled modes with no automatic business action',()=>{
 const {nodes,text,calls}=render();assert.ok(text.includes('Case plan'));assert.ok(text.includes('Runtime execution'));assert.ok(text.includes('Nodes and dependencies'));assert.deepEqual(calls,[]);
 const modes=nodes.filter(n=>n.type==='button'&&n.props['aria-pressed']!==undefined);modes.find(n=>n.props.children==='Runtime execution').props.onClick();assert.deepEqual(calls,[['mode','execution']]);
 assert.equal(nodes.some(n=>n.type==='button'&&/send|execute|grant|approve|close Case/i.test(String(n.props.children))),false);
});
test('mechanically successful review still shows no review decision without independent decision evidence',()=>{
 const value=model();value.mapping={state:'matching',reference:evidence('urn:mapping')};value.handling.graph.nodes[1].execution={state:'succeeded',freshness:'fresh'};
 const {text}=render({model:value});assert.ok(text.includes('succeeded · fresh'));assert.ok(text.includes('Review decision Not observed'));assert.ok(text.includes('Mechanical success does not establish review acceptance'));assert.equal(text.includes('accepted'),false);
});
test('source, authority, Case and selected immutable plan changes hide old graph content',()=>{
 for(const override of [{expectedScope:{...scope,sourceKey:'another'}},{expectedScope:{...scope,datasetEpoch:'replacement'}},{expectedScope:{...scope,authorityEpoch:'revoked'}},{caseId:'another-case'},{casePlanId:'new-plan'}]){
  const {text,nodes}=render(override);assert.equal(text.includes('Complete retained plan instructions.'),false);assert.equal(nodes.some(n=>n.type==='svg'),false);assert.ok(text.includes('could not be validated'));
 }
});
test('no-plan and text-only observations render retained content without synthesizing nodes',()=>{
 const value=model();value.casePlanId=null;value.handling={state:'none'};let out=render({model:value,casePlanId:null});assert.ok(out.text.includes('No plan yet'));assert.equal(out.nodes.some(n=>n.type==='svg'),false);
 value.casePlanId='plan-one';value.handling={state:'text-only',reference:evidence(),retainedText:'Detailed instructions with no declared graph.'};out=render({model:value});assert.ok(out.text.includes('Detailed instructions'));assert.equal(out.nodes.some(n=>n.type==='svg'),false);
});
test('bounded graph page stays explicit and list pagination/continuation remain read callbacks',()=>{
 const value=model();value.handling.graph=largeGraph();value.handling.graph.coverage={complete:false,totalNodes:1000,totalEdges:4000,nextCursor:'opaque-next'};value.handling.state='limited';
 const {nodes,text,calls}=render({model:value,selectedNodeId:''});assert.ok(text.includes('Limited graph page'));assert.ok(text.includes('500 of 1000 nodes'));assert.ok(text.includes('2000 of 4000 edges'));assert.ok(text.includes('Page 1 of 20'));
 const listed=nodes.filter(n=>n.type==='button'&&n.props.children?.[0]?.type==='strong');assert.equal(listed.length,25);
 nodes.find(n=>n.type==='button'&&n.props.children==='Next nodes').props.onClick();nodes.find(n=>n.type==='button'&&n.props.children==='Load next graph page').props.onClick();assert.deepEqual(calls,[['page',1],['load','handling','opaque-next']]);
});

test('concurrent active nodes are shown concurrently without turning mechanical state into a review result',()=>{
 const value=model();value.mapping={state:'matching',reference:evidence('urn:mapping')};
 for(const node of value.handling.graph.nodes.slice(0,2))node.execution={state:'active',freshness:'fresh'};
 const {text,nodes}=render({model:value});assert.equal(nodes.filter(n=>n.type==='span'&&n.props.children?.[0]==='Execution: ').length,2);
 assert.ok(text.includes('Review: not observed'));assert.equal(text.includes('Review: accepted'),false);
});

test('a declared self-reference is visible as a loop and as an accessible reference, not treated as a dependency cycle',()=>{
 const value=model();value.handling.graph.edges.push({id:'self-reference',from:'prepare',to:'prepare',kind:'references'});value.handling.graph.coverage.totalEdges++;
 const {nodes,text}=render({model:value});assert.ok(nodes.some(n=>n.type==='path'&&n.key==='self-reference'&&n.props.d.includes('C')));assert.ok(text.includes('references'));
});

test('complete selected-node instructions and review requirements render without summary truncation and hide on scope change',()=>{
 const instructions='Complete instructions. '+ 'x'.repeat(12000)+' End of full node';
 const nodeContent={scope:{...scope},caseId:'case-one',casePlanId:'plan-one',nodeId:'review',instructions,evidenceRequirements:['Full evidence requirement'],contentReferences:[evidence('urn:full-content')],reviewRequirements:[{id:'quality-review',description:'Check the complete result',reviewerEntities:[{iri:'urn:person:reviewer',type:'zn:Person'},{iri:'urn:agent:reviewer',type:'zn:Agent'}],evidenceSchema:{id:'urn:review-schema',sha256:'a'.repeat(64)},maxAgeSeconds:3600,nodeIds:['review']}]};
 let out=render({nodeContent});assert.ok(out.text.includes(instructions));assert.ok(out.text.includes('Full evidence requirement'));assert.ok(out.text.includes('urn:person:reviewer'));assert.ok(out.text.includes('urn:agent:reviewer'));assert.ok(out.text.includes('urn:full-content'));
 out=render({nodeContent:{...nodeContent,scope:{...scope,authorityEpoch:'other'}}});assert.equal(out.text.includes('End of full node'),false);
 out=render({nodeContent:{...nodeContent,casePlanId:'another-plan'}});assert.equal(out.text.includes('End of full node'),false);
});

test('mapping selection and observation availability are controlled read-only UI',()=>{
 let picked='',next='';const out=render({mappingOptions:[{id:'exact-map',label:'Exact retained map'}],selectedMappingId:'',onMappingChange:id=>picked=id,mappingNextCursor:'opaque-next',onLoadMoreMappings:c=>next=c,liveStatus:'Live Runtime unavailable; saved graph is retained.'});
 out.nodes.find(n=>n.type==='select'&&n.props['aria-label']==='Execution mapping').props.onChange({target:{value:'exact-map'}});assert.equal(picked,'exact-map');
 out.nodes.find(n=>n.type==='button'&&n.props.children==='Load next mapping page').props.onClick();assert.equal(next,'opaque-next');assert.ok(out.text.includes('Live Runtime unavailable'));
});

test('complete content slot is restricted to the admitted Case handling mode and hides on denial or binding changes',()=>{
 const contentPanel=jsx('div',{children:'PRIVATE COMPLETE CONTENT'});
 assert.ok(render({contentPanel}).text.includes('PRIVATE COMPLETE CONTENT'));
 for(const override of [{mode:'execution'},{caseId:'another'},{casePlanId:'another'},{expectedScope:{...scope,viewerId:'another'}},{expectedScope:{...scope,authorityEpoch:'revoked'}}])assert.equal(render({contentPanel,...override}).text.includes('PRIVATE COMPLETE CONTENT'),false);
 const value=model();value.handling={state:'forbidden'};assert.equal(render({model:value,contentPanel}).text.includes('PRIVATE COMPLETE CONTENT'),false);
 value.handling={state:'none'};value.casePlanId=null;assert.equal(render({model:value,casePlanId:null,contentPanel}).text.includes('PRIVATE COMPLETE CONTENT'),false);
});
