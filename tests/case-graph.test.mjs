import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {isCaseGraphModel,isDeclaredCaseGraph,isCaseGraphEvidenceRef,layoutDeclaredGraph,sameCasesScope} from '../dist/Cases/CaseGraphTypes.js';
import {model,graph,evidence,entity,digest,scope,largeGraph} from './fixtures/case-graph.fixture.mjs';
test('declared handling and pinned Runtime execution remain explicitly distinct',()=>{
 const value=model();assert.equal(isCaseGraphModel(value),true);
 value.execution={state:'available',reference:{...evidence('urn:runtime:graph'),storeId:'runtime-store',datasetEpoch:'runtime-epoch'},runtimePin:{runtimeStoreId:'runtime-store',datasetEpoch:'runtime-epoch',processId:'process',versionId:'version',compilationHash:digest,runId:'run'},graph:{nodes:[{id:'step',label:'Compiled step',kind:'runtime-step',execution:{state:'active',freshness:'fresh'}}],edges:[],coverage:{complete:true,totalNodes:1,totalEdges:0,nextCursor:null}}};
 assert.equal(isCaseGraphModel(value),true);value.execution.runtimePin.datasetEpoch='replacement';assert.equal(isCaseGraphModel(value),false);
});
test('mechanical success is not a review acceptance; a decision requires exact evidence and Entity metadata',()=>{
 const value=model();value.mapping={state:'matching',reference:evidence('urn:example:mapping')};
 value.handling.graph.nodes[1].execution={state:'succeeded',freshness:'fresh'};assert.equal(isCaseGraphModel(value),true);
 for(const bad of [{state:'accepted'},{state:'accepted',evidence:evidence(),observedAt:'2030-01-01T00:00:00Z',freshness:'fresh'},{state:'succeeded',evidence:evidence(),reviewer:entity('zn:Person'),observedAt:'2030-01-01T00:00:00Z',freshness:'fresh'}]){value.handling.graph.nodes[1].review=bad;assert.equal(isCaseGraphModel(value),false);}
 for(const type of ['zn:Entity','zn:Person','zn:Agent']){value.handling.graph.nodes[1].review={state:'accepted',evidence:evidence('urn:example:review'),reviewer:entity(type),observedAt:'2030-01-01T00:00:00Z',freshness:'fresh'};assert.equal(isCaseGraphModel(value),true,type);}
 value.handling.graph.nodes[1].review.evidence.objectRevision=0;assert.equal(isCaseGraphModel(value),false);
});
test('delivery, recipient response and dispatch cannot substitute for each other or review evidence',()=>{
 const value=model();value.handling.graph.nodes[0].dispatch={state:'dispatched',observedAt:'2030-01-01T00:00:00Z',evidence:evidence('urn:dispatch')};assert.equal(isCaseGraphModel(value),true);
 value.handling.graph.nodes[0].delivery={state:'dispatched',observedAt:'2030-01-01T00:00:00Z',evidence:evidence()};assert.equal(isCaseGraphModel(value),false);
 value.handling.graph.nodes[0].delivery={state:'delivered'};assert.equal(isCaseGraphModel(value),false);
 value.handling.graph.nodes[0].delivery={state:'delivered',observedAt:'2030-01-01T00:00:00Z',evidence:evidence('urn:delivery')};assert.equal(isCaseGraphModel(value),true);
});
test('DAG validation rejects real dependency cycles and unresolved nodes without a sequential fallback',()=>{
 const value=graph();value.edges.push({id:'cycle',from:'prepare',to:'review',kind:'depends_on'});value.coverage.totalEdges++;
 assert.equal(isDeclaredCaseGraph(value),false);assert.equal(layoutDeclaredGraph(value),null);
 value.edges[1].kind='references';assert.equal(isDeclaredCaseGraph(value),true);
 value.edges[0].kind='references';value.edges[1].kind='references';assert.equal(isDeclaredCaseGraph(value),true);
 value.edges[0].to='unknown-node';assert.equal(isDeclaredCaseGraph(value),false);
});
test('independent prerequisites share a layout level; no extra ordering or graph is inferred from prose',()=>{
 const value=graph();const layout=layoutDeclaredGraph(value);assert.equal(layout.positions.get('prepare').x,layout.positions.get('reply').x);assert.ok(layout.positions.get('review').x>layout.positions.get('prepare').x);
 const textOnly=model();textOnly.handling={state:'text-only',reference:evidence(),retainedText:'First prepare then review then reply.'};assert.equal(isCaseGraphModel(textOnly),true);assert.equal(textOnly.handling.graph,undefined);
 textOnly.handling.graph=graph();assert.equal(isCaseGraphModel(textOnly),false);
});
test('mapping and retained content stay tied to their owner store and schema/definition pins',()=>{
 const value=model();value.handling.graph.nodes[0].execution={state:'succeeded',freshness:'fresh'};assert.equal(isCaseGraphModel(value),false);
 value.mapping={state:'matching',reference:evidence('urn:mapping')};assert.equal(isCaseGraphModel(value),true);
 value.mapping.reference.storeId='other-store';assert.equal(isCaseGraphModel(value),false);
 for(const change of [{sha256:'bad'},{objectRevision:0},{schema:undefined},{definitions:[{id:'urn:def',sha256:'bad'}]}])assert.equal(isCaseGraphEvidenceRef({...evidence(),...change}),false);
 assert.equal(sameCasesScope(scope,{...scope,authorityEpoch:'revoked'}),false);
});
test('denied observations cannot carry private graph/text; invalid graph state can retain permitted text separately',()=>{
 const value=model();value.handling.state='forbidden';assert.equal(isCaseGraphModel(value),false);
 value.handling={state:'forbidden'};assert.equal(isCaseGraphModel(value),true);
 value.handling={state:'invalid',retainedText:'Owner-retained content remains readable.',reference:evidence()};assert.equal(isCaseGraphModel(value),true);
});
test('maximum bounded fixture is valid, larger pages fail visibly, and a final bounded page can be partial without a continuation',()=>{
 const value=largeGraph();const started=performance.now();assert.equal(isDeclaredCaseGraph(value),true);assert.equal(layoutDeclaredGraph(value).positions.size,500);const elapsed=performance.now()-started;
 console.info('500 nodes / 2000 edges validation and layout: '+elapsed.toFixed(1)+'ms');
 value.coverage={complete:false,totalNodes:1000,totalEdges:4000,nextCursor:'next-page'};assert.equal(isDeclaredCaseGraph(value),true);
 value.coverage.nextCursor=null;assert.equal(isDeclaredCaseGraph(value),true);
 value.nodes.push({id:'extra',label:'Extra',kind:'task'});value.coverage.nextCursor='next';assert.equal(isDeclaredCaseGraph(value),false);
});

test('execution retained content requires a matching Runtime pin and handling content cannot masquerade as that pin',()=>{
 const value=model();value.execution={state:'text-only',retainedText:'Exact compiled content',reference:{...evidence('urn:runtime:graph'),storeId:'runtime-store',datasetEpoch:'runtime-epoch'}};
 assert.equal(isCaseGraphModel(value),false);value.execution.runtimePin={runtimeStoreId:'runtime-store',datasetEpoch:'runtime-epoch',processId:'process',versionId:'version',compilationHash:digest};assert.equal(isCaseGraphModel(value),true);
 value.handling.runtimePin=value.execution.runtimePin;assert.equal(isCaseGraphModel(value),false);
});

test('current scope keeps exact owner-admitted historical reference epochs unchanged',()=>{
 const value=model();value.handling.reference.datasetEpoch='historical-epoch';assert.equal(isCaseGraphModel(value),true);
 value.mapping={state:'matching',reference:{...evidence('urn:mapping'),datasetEpoch:'historical-epoch'}};assert.equal(isCaseGraphModel(value),true);
 value.handling.reference.storeId='other-store';assert.equal(isCaseGraphModel(value),false);
 assert.equal(sameCasesScope(scope,{...scope,datasetEpoch:'restored'}),false);
});

test('Service-retained execution evidence and live Runtime observations preserve their distinct owners',()=>{
 const value=model(),pin={runtimeStoreId:'runtime-store',datasetEpoch:'runtime-epoch',processId:'process',versionId:'version',compilationHash:digest};
 const runtimeObservation={storeId:'runtime-store',datasetEpoch:'runtime-epoch',activationId:'runtime-activation',observedAt:'2030-01-01T00:00:00Z',sourceRevision:1,graphSha256:digest};
 const runtimeGraph={nodes:[{id:'STEP:ONE',label:'Compiled step',kind:'runtime-step'}],edges:[],coverage:{complete:true,totalNodes:1,totalEdges:0,nextCursor:null}};
 value.mapping={state:'matching',reference:evidence('urn:mapping')};value.execution={state:'available',reference:evidence('urn:saved-runtime-graph'),referenceRole:'retained-runtime-graph',runtimeObservation,runtimePin:pin,graph:runtimeGraph};assert.equal(isCaseGraphModel(value),true);
 value.execution.reference.datasetEpoch='historical-service-epoch';assert.equal(isCaseGraphModel(value),true);
 value.execution.reference.storeId='unrelated';assert.equal(isCaseGraphModel(value),false);
 delete value.execution.reference;value.execution.referenceRole='runtime-graph-observation';value.mapping={state:'absent'};assert.equal(isCaseGraphModel(value),true);
 value.execution.runtimeObservation.datasetEpoch='other';assert.equal(isCaseGraphModel(value),false);
});
