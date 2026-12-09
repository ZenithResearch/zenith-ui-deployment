import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as graph from '../dist/Cases/CaseGraphTypes.js';
import * as content from '../dist/Cases/CasePlanContentTypes.js';

const owner=JSON.parse(readFileSync(new URL('./fixtures/case-initial-release.fixture.json',import.meta.url),'utf8'));
const jsx=(type,props,key)=>({type,props:props||{},key});
const source=readFileSync(new URL('../src/Cases/CaseInitialReleaseReview.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
const exported={};
vm.runInNewContext(compiled,{exports:exported,require(name){
  if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:Symbol.for('fragment')};
  if(name.endsWith('CaseGraphTypes.ts'))return graph;
  if(name.endsWith('CasePlanContentTypes.ts'))return content;
  if(name.endsWith('CasePlanContent.tsx'))return {CasePlanDocument:props=>jsx('proposal-document',props)};
  if(name.endsWith('.css'))return {};
  throw Error('Unexpected dependency '+name);
}});

function reference(ref){
  return {
    storeId:ref.store_id,datasetEpoch:ref.dataset_epoch,objectId:ref.object_id,objectRevision:ref.object_revision,sha256:ref.sha256,
    schema:{id:ref.schema_id,sha256:ref.schema_sha256},definitionSetDigest:ref.definition_set_digest,
    definitions:[{id:ref.context_id,sha256:ref.context_sha256},{id:ref.profile_id,sha256:ref.profile_sha256}],
  };
}

const scope={workspaceId:'test-workspace',sourceKey:'intake',storeId:owner.proposalRef.store_id,datasetEpoch:owner.proposalRef.dataset_epoch,viewerId:'operator',authorityEpoch:'current'};
const current={caseVersion:owner.proposalContent.case_ref.canonical_version,requestId:owner.proposalContent.request_ref.canonical_id,requestVersion:owner.proposalContent.request_ref.canonical_version,selectedPlanId:null};
const model=()=>({scope:{...scope},caseId:owner.caseId,proposal:{reference:reference(owner.proposalRef),content:structuredClone(owner.proposalContent)},action:{state:'reviewable',policyRef:reference(owner.policyRef),reviewRefs:owner.reviewRefs.map(reference)}});
function flatten(node){
  if(node==null||typeof node==='boolean')return [];
  if(Array.isArray(node))return node.flatMap(flatten);
  if(typeof node!=='object')return [node];
  if(typeof node.type==='function')return flatten(node.type(node.props));
  return [node,...flatten(node.props.children)];
}
function render(overrides={}){
  const calls=[];
  const props={model:model(),expectedScope:{...scope},caseId:owner.caseId,current:{...current},
    onReviewRelease:intent=>calls.push(['release',intent]),onReviewDecline:intent=>calls.push(['decline',intent]),onRecoverResult:intent=>calls.push(['recover',intent]),...overrides};
  const nodes=flatten(exported.CaseInitialReleaseReview(props)),buttons=nodes.filter(node=>node.type==='button');
  return {buttons,calls,nodes,props,text:nodes.filter(node=>typeof node==='string'||typeof node==='number').join(' ')};
}
const plain=value=>JSON.parse(JSON.stringify(value));

test('proposal chooser retains exact links and requests another page only on click',()=>{
  const href='/hub/cases/intake/'+owner.caseId+'?proposal=exact-owner-ref';
  const proposal={href,reference:reference(owner.proposalRef),procedureId:'reviewed',processVersion:'review-v1',initialReleaseCandidate:true};
  let requests=0;
  const view=flatten(exported.CaseGeneratedProposals({rows:[proposal],selectedSha256:proposal.reference.sha256,busy:false,onNext:()=>requests++}));
  const link=view.find(node=>node.type==='a');
  assert.equal(link.props.href,href);
  assert.equal(link.props['aria-current'],'true');
  assert.ok(view.includes(' · Ready for release review'));
  assert.equal(requests,0);
  view.find(node=>node.type==='button').props.onClick();
  assert.equal(requests,1);
});

test('preparing a release and applying its sealed review require separate actions',()=>{
  const calls=[],props={reason:'Approved scope',busy:false,onReasonChange:()=>{},
    onPrepare:()=>calls.push('prepare'),onApply:()=>calls.push('apply'),onDecline:()=>calls.push('decline')};
  const unprepared=flatten(exported.CaseReleaseConfirmation({...props,prepared:null}));
  assert.deepEqual(unprepared.filter(node=>node.type==='button').map(node=>node.props.children),['Prepare review']);
  assert.deepEqual(calls,[]);
  unprepared.find(node=>node.type==='button').props.onClick();
  const prepared=flatten(exported.CaseReleaseConfirmation({...props,prepared:{reviewId:'review-one',expiresAt:1900000000000,
    original:owner.original,reason:props.reason}}));
  assert.ok(prepared.includes(owner.original.commandDigest));
  assert.deepEqual(calls,['prepare']);
  prepared.find(node=>node.type==='button'&&node.props.children==='Apply initial release').props.onClick();
  assert.deepEqual(calls,['prepare','apply']);
});

test('replacement inspection exposes unresolved effects without treating a cancelled run as settled',()=>{
  const component=readFileSync(new URL('../src/Cases/CaseReplacementReview.tsx',import.meta.url),'utf8');
  const replacement={};
  vm.runInNewContext(ts.transpileModule(component,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,
    {exports:replacement,require(name){if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:Symbol.for('fragment')};return name.endsWith('.css')?{}:graph;}});
  const model={scope,caseId:owner.caseId,oldReleaseId:'old-release',oldPlanId:'old-plan',oldRunId:'old-run',dispositions:['cancel_then_replace'],
    intent:{id:'replacement-one',state:'blocked_effects',disposition:'cancel_then_replace',uncertain:true,
      retirement:null,settlement:{complete:true,settled:false,effects:1}}};
  const nodes=flatten(replacement.CaseReplacementReview({model,scope,caseId:owner.caseId,selected:'cancel_then_replace',onSelect:()=>{},onReview:()=>{}}));
  assert.ok(nodes.includes('Previous effects remain unresolved'));
  assert.ok(nodes.includes('Pending verification'));
  assert.equal(nodes.find(node=>node.type==='button').props.disabled,true);
  assert.equal(replacement.CaseReplacementReview({model,scope,caseId:'foreign'}),null);
});

test('abandonment is a separate sealed decision and discarding its local review only discards',()=>{
  const source=readFileSync(new URL('../src/Cases/CaseReplacementReview.tsx',import.meta.url),'utf8');
  const replacement={};
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,
    {exports:replacement,require(name){if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:Symbol.for('fragment')};return name.endsWith('.css')?{}:graph;}});
  const calls=[];
  const actions=flatten(replacement.CaseReplacementIntentActions({actions:['reauthorize','abandon'],busy:false,onReview:action=>calls.push(action)}));
  actions.find(node=>node.props?.children==='Review abandonment').props.onClick();
  const props={action:'abandon',intentId:'intent-a',intentVersion:3,reason:'Retain the original plan',busy:false,
    onReasonChange:()=>{},onPrepare:()=>calls.push('prepare'),onApply:()=>calls.push('apply'),onDiscard:()=>calls.push('discard')};
  const draft=flatten(replacement.CaseReplacementIntentConfirmation({...props,review:null}));
  assert.ok(draft.includes('intent-a'));
  assert.ok(draft.includes(3));
  assert.equal(draft.some(node=>node.props?.children==='Abandon replacement intent'),false);
  draft.find(node=>node.props?.children==='Prepare review').props.onClick();
  const review={action:'abandon',intentId:props.intentId,intentVersion:3,reason:props.reason,expiresAt:1900000000000,original:owner.original};
  assert.equal(replacement.CaseReplacementIntentConfirmation({...props,review:{...review,intentVersion:2}}),null);
  const sealed=flatten(replacement.CaseReplacementIntentConfirmation({...props,review}));
  assert.ok(sealed.includes(owner.original.commandDigest));
  const reauthorized=flatten(replacement.CaseReplacementIntentConfirmation({...props,action:'reauthorize',
    review:{...review,action:'reauthorize',oldRunVersion:17}}));
  assert.ok(reauthorized.includes('Previous run version'));
  assert.ok(reauthorized.includes(17));
  sealed.find(node=>node.props?.children==='Discard local review').props.onClick();
  assert.deepEqual(calls,['abandon','prepare','discard']);
  sealed.find(node=>node.props?.children==='Abandon replacement intent').props.onClick();
  assert.deepEqual(calls,['abandon','prepare','discard','apply']);
});

test('retained proposer content and exact snapshots render without invoking an intent',()=>{
  const view=render(),document=view.nodes.find(node=>node.type==='proposal-document');
  assert.equal(document.props.content,view.props.model.proposal.content);
  assert.deepEqual(document.props.content,owner.proposalContent);
  assert.ok(view.text.includes(owner.proposalRef.object_id));
  assert.ok(view.text.includes(owner.proposalRef.sha256));
  assert.ok(view.text.includes(owner.policyRef.sha256));
  assert.ok(view.text.includes('Case snapshot'));
  assert.ok(view.text.includes('Request snapshot'));
  assert.ok(view.nodes.some(node=>node.type==='section'&&node.props['aria-label']==='Initial release review'));
  assert.deepEqual(view.calls,[]);
});

test('release and supported decline emit the same reviewed proposal identity only after a click',()=>{
  const view=render(),[release,decline]=view.buttons;
  assert.equal(release.props.children,'Review initial release');
  assert.equal(decline.props.children,'Review decline');
  assert.equal(release.props.type,'button');
  release.props.onClick();
  decline.props.onClick();
  const expected={scope,caseId:owner.caseId,proposalRef:reference(owner.proposalRef),caseVersion:current.caseVersion,requestId:current.requestId,requestVersion:current.requestVersion,policyRef:reference(owner.policyRef),reviewRefs:[]};
  assert.deepEqual(plain(view.calls),[['release',expected],['decline',expected]]);
  assert.deepEqual(render({onReviewDecline:undefined}).buttons.map(button=>button.props.children),['Review initial release']);
  const busy=render({busy:true});
  for(const button of busy.buttons){assert.ok(button.props.disabled);button.props.onClick();}
  assert.deepEqual(busy.calls,[]);
});

test('read-only, stale snapshots, selected plans and foreign policy never offer release or decline',()=>{
  const inspectOnly=model();inspectOnly.action={state:'inspect-only'};
  assert.deepEqual(render({model:inspectOnly}).buttons,[]);
  assert.deepEqual(render({current:null}).buttons,[]);
  for(const changed of [{caseVersion:2},{requestId:'other-request'},{requestVersion:8},{selectedPlanId:'approved-plan'}]){
    const outcome=render({current:{...current,...changed}});
    assert.deepEqual(outcome.buttons,[]);
    assert.ok(outcome.text.includes('Initial release review is unavailable'));
  }
  const mismatched=model();mismatched.action.policyRef.storeId='foreign-store';
  const outcome=render({model:mismatched});
  assert.deepEqual(outcome.buttons,[]);
  assert.ok(outcome.text.includes(owner.proposalRef.sha256));
  assert.equal(outcome.text.includes(owner.policyRef.sha256),false);
});

test('a mismatched Case, source, viewer or authority hides the proposal and its controls',()=>{
  const foreignContent=model();foreignContent.proposal.content.case_ref.canonical_id='other-case';
  const foreignReference=model();foreignReference.proposal.reference.storeId='other-store';
  for(const props of [{caseId:'other-case'}, {expectedScope:{...scope,sourceKey:'other-inbox'}}, {expectedScope:{...scope,viewerId:'other-viewer'}}, {expectedScope:{...scope,authorityEpoch:'new'}}, {model:foreignContent}, {model:foreignReference}]){
    const view=render(props);
    assert.ok(view.text.includes('Proposal evidence is unavailable'));
    assert.equal(view.nodes.some(node=>node.type==='proposal-document'),false);
    assert.equal(view.text.includes(owner.proposalRef.sha256),false);
    assert.deepEqual(view.buttons,[]);
    assert.deepEqual(view.calls,[]);
  }
});

test('an unknown outcome exposes only the original recovery correlation even after versions advance',()=>{
  const unknown=model();unknown.action={state:'outcome-unknown',original:{...owner.original}};
  const view=render({model:unknown,current:{...current,caseVersion:2,selectedPlanId:'possibly-committed'}});
  assert.deepEqual(view.calls,[]);
  assert.ok(view.text.includes('The original release outcome is unknown.'));
  assert.ok(view.text.includes(owner.original.requestId));
  assert.ok(view.text.includes(owner.original.commandDigest));
  assert.deepEqual(view.buttons.map(button=>button.props.children),['Recover original release result']);
  view.buttons[0].props.onClick();
  assert.deepEqual(plain(view.calls),[['recover',{scope,caseId:owner.caseId,proposalRef:reference(owner.proposalRef),original:owner.original}]]);
  unknown.action.original.commandDigest='unverified';
  assert.deepEqual(render({model:unknown}).buttons,[]);
});
