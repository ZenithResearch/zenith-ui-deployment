import test from 'node:test';
import assert from 'node:assert/strict';
import {isRequestsModel} from '../dist/Requests/RequestsTypes.js';
const base={accounts:[],inboxes:[],records:[],review:null,legacy:null,operations:[],hasMore:false};
const row={id:'request',inboxId:'inbox',inboxLabel:'Requests',state:'received',receivedAt:'2030-01-01T00:00:00Z',source:{sender:'@sender:example.test',roomId:'!room:example.test',uri:'https://matrix.to/#/room',at:1},command:{payload:{summary:'Quote',details:'Please quote'}}};
test('old receipt-only snapshots remain readable; Case actions need valid optional metadata',()=>{
 assert.equal(isRequestsModel({...base,records:[row]}),true);
 const action={id:'operation',state:'complete',caseId:'case-one',obligation:'Prepare quote',completedSteps:3,totalSteps:3,objectVersion:{objectId:'urn:case:one',objectRevision:1}};
 assert.equal(isRequestsModel({...base,records:[{...row,caseAction:action}]}),true);
 for(const bad of [{...action,completedSteps:'3'},{...action,completedSteps:4},{...action,objectVersion:undefined},{...action,state:'trusted-by-sender'},{...action,objectVersion:{objectId:'urn:case:one',objectRevision:0}}])assert.equal(isRequestsModel({...base,records:[{...row,caseAction:bad}]}),false);
});
test('Case reviews are explicit and readable without software provisioning or execution prerequisites',()=>{
 const review={id:'review',kind:'case',title:'Review Case creation',roomName:'Requests',endpoint:'https://matrix.example.test',userId:'@operator:example.test',deviceId:'DEVICE',expiresAt:Date.now()+10000,permissions:['Accept exact Request'],excluded:['Execution'],authority:'Explicit operator decision',applyLabel:'Create Case'};
 assert.equal(isRequestsModel({...base,caseReview:review}),true);
 assert.equal(isRequestsModel({...base,review}),false);
 assert.equal(isRequestsModel({...base,caseReview:{...review,permissions:['accept',{}]}}),false);
});
