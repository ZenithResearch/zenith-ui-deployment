import test from 'node:test';
import assert from 'node:assert/strict';
import {requestPresentation,requestHeadline} from '../dist/Requests/request-presentation.js';
const legacy='Zenith website deployment-map request\n\nSubmission: 8614371c-0187-4744-8563-d4f9f1f04de9\nSource: https://zenith-research.ca · deployment map\nOrganization: "Example Studio"\nSubmitted email: "requests@example.com"\nIndustry: "technology"\nStart preference: "next-available"\nPreferred times: 2030-02-05T09:00, 2030-02-05T10:30 ("America/Vancouver")\n\nSubmitted request\nA quote, please.\nKeep the second line.';
test('every JSON field is routed to a labelled section without creating local status or losing false/null/zero',()=>{
 const value={request:'Quote',organization:'Studio',contact:{email:'example@example.com'},schedule:{times:['2030-02-05T09:00']},submissionId:'external',status:'approved',extra:{zero:0,agreed:false,missing:null}};
 const view=requestPresentation(JSON.stringify(value));assert.equal(view.format,'json');assert.deepEqual(Object.assign({},...view.sections.map(s=>s.value)),value);assert.equal(view.organization,'Studio');assert.equal(view.sections.find(s=>s.title==='Additional information').value.status,'approved');assert.equal(view.status,undefined);
});
test('retained website text becomes organization/contact/scheduling/submission/request sections with values decoded once',()=>{
 const view=requestPresentation(legacy);assert.equal(view.format,'website-text');assert.equal(view.organization,'Example Studio');assert.deepEqual(view.sections.map(s=>s.title),['Request','Organization','Contact','Scheduling','Submission']);assert.equal(view.sections[2].value.email,'requests@example.com');assert.equal(view.sections[3].value.timezone,'America/Vancouver');assert.deepEqual(view.sections[3].value.preferredTimes,['2030-02-05T09:00','2030-02-05T10:30']);assert.equal(view.sections[0].value,'A quote, please.\nKeep the second line.');assert.equal(view.sections[4].value.submissionId,'8614371c-0187-4744-8563-d4f9f1f04de9');
});
test('ambiguous legacy fields stay readable without fabricating structured values',()=>{
 for(const body of [legacy.replace('Industry: "technology"','Industry: nope'),legacy.replace('Industry:', 'Organization:'),legacy.replace('https://zenith-research.ca','https://foreign.example')]){const view=requestPresentation(body);assert.equal(view.format,'text');assert.equal(view.sections[0].value,body);}
});
test('unsafe JSON complexity has a readable fallback; keys cannot mutate parser prototypes',()=>{
 for(const body of ['{"broken":',JSON.stringify(Array.from({length:65},()=>0)),JSON.stringify({a:{a:{a:{a:{a:{a:{a:{a:{a:1}}}}}}}}}),JSON.stringify({n:1}).replace('1','1e999')])assert.equal(requestPresentation(body).format,'text');
 const view=requestPresentation('{"__proto__":{"polluted":true},"constructor":"source data"}');assert.equal(view.format,'json');assert.equal({}.polluted,undefined);assert.equal(view.sections[0].value.constructor,'source data');assert.ok(Object.hasOwn(view.sections[0].value,'__proto__'));
});
test('JSON arrays, primitives and empty objects have explicit content sections',()=>{
 for(const value of [[],{},null,false,0,'plain JSON string']){const view=requestPresentation(JSON.stringify(value));assert.equal(view.format,'json');assert.equal(view.sections.length,1);assert.deepEqual(view.sections[0].value,value);}
});

test('JSON payloads use a display headline without changing the persisted summary',()=>{const body=JSON.stringify({title:'Quote for a studio',status:'approved'});assert.equal(requestHeadline(body,body),'Quote for a studio');assert.equal(requestHeadline('{"other":1}','{"other":1}'),'Submitted request');assert.equal(requestHeadline('Original human summary',body),'Original human summary');});
