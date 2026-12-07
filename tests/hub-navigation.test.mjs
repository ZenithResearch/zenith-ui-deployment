import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const jsx=(type,props,key)=>({type,props:props||{},key});
function load(file){const out={};const compiled=ts.transpileModule(fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(compiled,{exports:out,require(name){
 if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:Symbol.for('fragment')};
 if(name==='react')return {useId:()=>file,useEffect:()=>{},useRef:()=>({current:null}),useState:v=>[typeof v==='function'?v():v,()=>{}]};
 if(name.endsWith('HubNavigation.tsx'))return {HubNavigationLink:props=>jsx('a',props)};
 if(name.endsWith('YourHub.tsx'))return {ResourceCanvas:({children})=>children};
 if(name.endsWith('ZenithCloudScene.tsx'))return {ZenithCloudScene:()=>jsx('div',{'data-clouds':true})};
 if(name.endsWith('reply-timing.ts')||name.endsWith('HermesModeDial.tsx')||name.endsWith('ProviderSignInPanel.tsx')||name.endsWith('.css'))return {};
 throw Error(name);
 }});return out;}
function flat(n){if(n==null||typeof n==='boolean')return [];if(Array.isArray(n))return n.flatMap(flat);if(typeof n!=='object')return [n];if(typeof n.type==='function')return flat(n.type(n.props));return [n,...flat(n.props.children)];}
const nav=load('MainHub/HubSidebar.tsx'),dashboard=load('MainHub/HubDashboard.tsx'),welcome=load('HubSetup/HubSetup.tsx');
test('route matching separates home, Processes, SOP documents and exact Case descendants',()=>{
 assert.equal(nav.hubRouteActive('/hub/requests','/hub'),false);assert.equal(nav.hubRouteActive('/workspace/procedures','/workspace'),false);assert.equal(nav.hubRouteActive('/workspace/procedures','/workspace/procedures'),true);assert.equal(nav.hubRouteActive('/hub/cases/source-one/case-one','/hub/cases'),true);assert.equal(nav.hubRouteActive('/settings/hermes','/settings'),false);
});
test('the shared shell exposes distinct operational routes and bottom settings without changing Case URLs',()=>{
 const calls=[],nodes=flat(nav.HubSidebar({path:'/hub/cases/service/case-1',children:'Owned Case',onNavigate:h=>calls.push(h)}));
 for(const href of ['/hub','/hub/requests','/hub/cases','/workspace','/workspace/procedures','/hub/projects','/workspace/knowledge','/workspace/rolodex','/workspace/wiki','/settings'])assert.ok(nodes.some(n=>n.type==='a'&&n.props.href===href),href);
 const active=nodes.filter(n=>n.props?.['aria-current']==='page');assert.equal(active.length,1);assert.equal(active[0].props.href,'/hub/cases');
 assert.ok(nodes.some(n=>n.type==='button'&&n.props['aria-controls']&&n.props['aria-expanded']===true));assert.ok(nodes.some(n=>n.type==='button'&&String(n.props.children).includes('Menu')));assert.deepEqual(calls,[]);
});
test('Settings provides the existing Hermes configuration route under profile navigation',()=>{
 const nodes=flat(nav.HubSidebar({path:'/settings/hermes',children:'Settings',onNavigate:()=>{}}));const active=nodes.filter(n=>n.props?.['aria-current']==='page');assert.equal(active.length,1);assert.equal(active[0].props.href,'/settings/hermes');assert.ok(nodes.some(n=>n.type==='nav'&&n.props['aria-label']==='Hub settings'));
});
test('Dashboard keeps a successful Requests panel while Cases is unavailable and does not invent zero Cases',()=>{
 const model={state:'available',items:[{id:'req',title:'Retained request',href:'/hub/requests?request=req',context:'Requests',state:'received',at:'2030-01-01T00:00:00Z'}]};
 const nodes=flat(dashboard.HubDashboard({requests:model,cases:{state:'unavailable',items:[],note:'Cases could not be checked.'},busy:false,onRefresh:()=>{},onNavigate:()=>{}}));const text=nodes.filter(n=>typeof n==='string').join(' ');
 assert.match(text,/Retained request/);assert.match(text,/Cases could not be checked/);assert.doesNotMatch(text,/No open Cases|0 Cases/);assert.equal(nodes.filter(n=>n.type==='a'&&n.props.href==='/hub/requests?request=req').length,1);
});
test('work entry is enabled even while optional Hermes is checking',()=>{
 let opens=0;const nodes=flat(welcome.HermesSetupLanding({state:'checking',continueDisabled:true,onContinue:()=>{},onOpenHub:()=>opens++}));const open=nodes.find(n=>n.type==='button'&&n.props.children==='Open Hub');assert.ok(open);assert.notEqual(open.props.disabled,true);open.props.onClick();assert.equal(opens,1);assert.ok(nodes.some(n=>n.props?.['data-clouds']));
});
test('Configure Hermes is independent of Requests preparation while its own operation can lock it',()=>{
 let opened=0;const props={state:'configure',continueDisabled:true,onContinue:()=>assert.fail('Must not enter Requests'),onConfigure:()=>opened++,onOpenHub:()=>{}};
 const button=flat(welcome.HermesSetupLanding(props)).find(n=>n.type==='button'&&n.props.children==='Configure Hermes');
 assert.notEqual(button.props.disabled,true);button.props.onClick({currentTarget:{}});assert.equal(opened,1);
 const locked=flat(welcome.HermesSetupLanding({...props,configurationBusy:true})).find(n=>n.type==='button'&&n.props.children==='Configure Hermes');assert.equal(locked.props.disabled,true);
});
test('saved Hermes summary exposes the host supplied connection action without starting it on render',()=>{
 const component=load('HubSetup/HermesWelcome.tsx');let starts=0;
 const nodes=flat(component.HermesConfigurationSummary({connection:'Stopped',provider:'Existing',model:'Saved',onDone:()=>{},connectionAction:{label:'Start Hermes',onClick:()=>starts++}}));
 assert.equal(starts,0);const start=nodes.find(n=>n.type==='button'&&n.props.children==='Start Hermes');assert.ok(start);start.props.onClick();assert.equal(starts,1);
 assert.doesNotMatch(nodes.filter(n=>typeof n==='string').join(' '),/No additional setup is required/);
});
test('Settings refresh preserves navigation while an active mutation locks selection',()=>{
 const component=load('YourHub/ConfigurationOverview.tsx'),apps=[{id:'hermes',label:'Hermes',description:'Agent',entries:[{key:'one',kind:'instance',identity:'one',checks:[{id:'health',label:'Health',value:'Checking',detail:'Retained',tone:'neutral'}]}]}];
 const props={apps,selectedKey:'one',onSelect:()=>{},onRefresh:()=>{},onTaskChange:()=>{},refreshing:true,busy:true};
 const nodes=flat(component.ConfigurationOverview(props));assert.notEqual(nodes.find(n=>n.type==='select').props.disabled,true);
 assert.notEqual(nodes.find(n=>n.type==='button'&&n.props['aria-controls']).props.disabled,true);
 assert.equal(nodes.find(n=>n.type==='button'&&n.props['aria-label']==='Refresh apps and services').props.disabled,true);
 const locked=flat(component.ConfigurationOverview({...props,selectionLocked:true}));assert.equal(locked.find(n=>n.type==='select').props.disabled,true);
});
