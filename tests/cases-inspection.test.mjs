import test from 'node:test';
import assert from 'node:assert/strict';
import {isCasesModel,isCasesView,safeCaseHref} from '../dist/Cases/CasesTypes.js';
export const source={key:'source-one',label:'Service',kind:'local_intake',state:'fresh',storeId:'store-one',datasetEpoch:'epoch-one'};
export const row={id:'case-one',serviceRequestId:'request-one',obligation:'Prepare a quote',state:'open',version:1,createdAt:'2030-01-01T00:00:00Z',updatedAt:'2030-01-01T00:00:00Z',currentPlanRevisionId:null};
export function fixture(){return {sources:[{...source}],scope:{workspaceId:'workspace',sourceKey:source.key,storeId:source.storeId,datasetEpoch:source.datasetEpoch,viewerId:'viewer',authorityEpoch:'authority'},page:{rows:[{...row}],nextCursor:null,visibilityRevision:'visibility',coverage:'authorized_scope',observedAt:'2030-01-01T00:00:00Z'},detail:{case:{...row},plan:{state:'none'}}};}
test('an unplanned owner Case needs neither Runtime nor a Matrix receipt',()=>{
 assert.equal(isCasesModel(fixture()),true);
 const model=fixture();model.detail.source={id:row.serviceRequestId,summary:'Quote',details:'Complete original text'};
 assert.equal(isCasesModel(model),true);
 assert.equal(isCasesModel({sources:[],scope:null,page:null,detail:null}),true);
});
test('scope must resolve the registered logical store and dataset before data can hydrate',()=>{
 for(const field of ['sourceKey','storeId','datasetEpoch']){const model=fixture();model.scope[field]='another';assert.equal(isCasesModel(model),false,field);}
 const noScope=fixture();noScope.scope=null;assert.equal(isCasesModel(noScope),false);
 const unknown=fixture();unknown.sources[0].storeId=null;unknown.sources[0].datasetEpoch=null;assert.equal(isCasesModel(unknown),false);
 const half=fixture();half.sources[0].datasetEpoch=null;assert.equal(isCasesModel(half),false);
});
test('denied, unavailable and unsupported sources cannot carry stale private content',()=>{
 for(const state of ['needs-access','forbidden','identity-mismatch','unavailable','unsupported']){
  const model=fixture();model.sources[0].state=state;assert.equal(isCasesModel(model),false,state);
  model.page=null;model.detail=null;assert.equal(isCasesModel(model),true,state+' directory');
 }
 for(const state of ['fresh','checking','stale']){const model=fixture();model.sources[0].state=state;assert.equal(isCasesModel(model),true,state);}
});
test('a creation receipt cannot substitute for an owner row or a compatible plan observation',()=>{
 for(const change of [{version:2},{state:'closed'},{obligation:'Different obligation'},{serviceRequestId:'other'},{currentPlanRevisionId:'new-plan'}]){
  const model=fixture();Object.assign(model.detail.case,change);assert.equal(isCasesModel(model),false,JSON.stringify(change));
 }
 const receipt=fixture();receipt.page.rows=[{caseId:row.id,state:'complete'}];assert.equal(isCasesModel(receipt),false);
 const plan=fixture();plan.detail.plan={state:'retained',revisionId:'plan-one',scopeText:'Exact text'};assert.equal(isCasesModel(plan),false);
 plan.detail.case.currentPlanRevisionId='plan-one';plan.page.rows[0].currentPlanRevisionId='plan-one';assert.equal(isCasesModel(plan),true);
 plan.detail.plan.revisionId='plan-two';assert.equal(isCasesModel(plan),false);
});
test('source request identity, unsafe navigation and denied activity fail closed',()=>{
 const model=fixture();model.detail.source={id:'another-request'};assert.equal(isCasesModel(model),false);
 model.detail.source={id:row.serviceRequestId,matrixHref:'javascript:alert(1)'};assert.equal(isCasesModel(model),false);
 delete model.detail.source;model.detail.activity={state:'forbidden',entries:[{id:'event',at:row.createdAt,operation:'case.create'}]};assert.equal(isCasesModel(model),false);
 model.detail.activity.entries=[];assert.equal(isCasesModel(model),true);
 for(const bad of ['javascript:alert(1)','data:text/html,hi','//example.test/path','/\\evil.test','https://user:pass@example.test/','https://example.test/space here'])assert.equal(safeCaseHref(bad),null,bad);
 for(const safe of ['/hub/requests?selected=one','https://matrix.to/#/room'])assert.equal(safeCaseHref(safe),safe);
});
test('bounds, duplicate rows and malformed observations are rejected',()=>{
 const model=fixture();model.page.rows=Array.from({length:101},(_,i)=>({...row,id:'case-'+i}));assert.equal(isCasesModel(model),false);
 model.page.rows=[row,row];assert.equal(isCasesModel(model),false);
 model.page.rows=[row];model.sources.push({...source});assert.equal(isCasesModel(model),false);
 const missing=fixture();delete missing.page.observedAt;assert.equal(isCasesModel(missing),false);
 const unsafe=fixture();unsafe.detail.case.obligation='x\u0000y';assert.equal(isCasesModel(unsafe),false);
});
test('restored view selection is presentation state only and uses known sections',()=>{
 const view={sourceKey:source.key,selectedCaseId:row.id,stateFilter:'all',section:'plan'};
 assert.equal(isCasesView(view),true);
 for(const bad of [{...view,section:'execute'},{...view,stateFilter:'successful'},{...view,sourceKey:undefined}])assert.equal(isCasesView(bad),false);
});
