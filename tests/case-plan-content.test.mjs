import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as types from '../dist/Cases/CasePlanContentTypes.js';
import * as graphTypes from '../dist/Cases/CaseGraphTypes.js';
import {scope} from './fixtures/case-graph.fixture.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/handling-plan-content.fixture.json', import.meta.url), 'utf8'));
const jsx = (type, props, key) => ({type, props: props || {}, key});
const compiled = ts.transpileModule(readFileSync(new URL('../src/Cases/CasePlanContent.tsx', import.meta.url), 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022}}).outputText;
function harness(overrides = {}) {
  const hookStates = new Map();
  let active;
  const exported = {};
  vm.runInNewContext(compiled, {exports: exported, require(name) {
    if (name === 'react/jsx-runtime') return {jsx, jsxs: jsx, Fragment: Symbol.for('fragment')};
    if (name === 'react') return {useId: () => 'content-' + active.path, useState(initial) {
      const frame = active, index = frame.index++;
      if (!(index in frame.states)) frame.states[index] = typeof initial === 'function' ? initial() : initial;
      return [frame.states[index], value => {frame.states[index] = typeof value === 'function' ? value(frame.states[index]) : value;}];
    }};
    if (name.endsWith('CasePlanContentTypes.ts')) return types;
    if (name.endsWith('CaseGraphTypes.ts')) return graphTypes;
    if (name.endsWith('.css')) return {};
    throw Error('Unexpected dependency ' + name);
  }});
  const calls = [];
  const props = {model: {scope: {...scope}, caseId: 'case-one', casePlanId: 'plan-one', state: 'available', content: fixture.content}, expectedScope: {...scope}, caseId: 'case-one', casePlanId: 'plan-one', onRead: () => calls.push(['read']), onReadNextChunk: cursor => calls.push(['next', cursor]), ...overrides};
  function flatten(node, path = 'root') {
    if (node == null || typeof node === 'boolean') return [];
    if (Array.isArray(node)) return node.flatMap((item, index) => flatten(item, path + '/' + (item?.key ?? index)));
    if (typeof node !== 'object') return [node];
    path += ':' + (node.key ?? '');
    if (typeof node.type === 'function') {
      const key = path + '/' + node.type.name;
      if (!hookStates.has(key)) hookStates.set(key, []);
      const prior = active;
      active = {path: key, index: 0, states: hookStates.get(key)};
      const rendered = node.type(node.props);
      active = prior;
      return flatten(rendered, key);
    }
    return [node, ...flatten(node.props.children, path)];
  }
  function render() {
    const nodes = flatten(jsx(exported.CasePlanContent, props));
    return {nodes, text: nodes.filter(n => typeof n === 'string' || typeof n === 'number').join(' ').replace(/\s+/g, ' ').trim()};
  }
  return {render, calls, props};
}
function binding(state, rest = {}) {return {scope: {...scope}, caseId: 'case-one', casePlanId: 'plan-one', state, ...rest};}
const pointer = (path, key) => path + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
function leaves(value, path = '', result = new Map()) {
  if (value && typeof value === 'object' && Object.keys(value).length) for (const [key, item] of Object.entries(value)) leaves(item, pointer(path, key), result);
  else result.set(path, {type: types.casePlanJsonType(value), value});
  return result;
}
function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node !== 'object') return String(node);
  return textOf(node.props.children);
}
function inspectEveryPage(ui) {
  const seen = new Map();
  for (let step = 0; step < 3000; step++) {
    const out = ui.render();
    const closed = out.nodes.find(node => node.type === 'details' && !node.props.open);
    if (closed) {closed.props.onToggle({currentTarget: {open: true}}); continue;}
    for (const node of out.nodes) if (typeof node === 'object' && node.props['data-json-type'] && node.type !== 'details') {
      const kind = node.props['data-json-type'];
      seen.set(node.props['data-json-path'], {type: kind, text: textOf(node)});
    }
    const next = out.nodes.findLast(node => node.type === 'button' && !node.props.disabled && /^Next (items|fields)$/.test(textOf(node)));
    if (next) {next.props.onClick(); continue;}
    return seen;
  }
  throw Error('Content navigation did not terminate');
}

test('synthetic retained handling content preserves every original JSON leaf and reference pin across disclosure and pagination', () => {
  assert.equal(fixture.provenance.kind, 'synthetic-disposable-owner-fixture');
  const expected = leaves(fixture.content);
  const ui = harness();
  const seen = inspectEveryPage(ui);
  assert.equal(seen.size, expected.size);
  for (const [path, item] of expected) {
    assert.ok(seen.has(path), 'Missing ' + path);
    assert.equal(seen.get(path).type, item.type, path);
    if (item.type === 'string') assert.equal(seen.get(path).text, item.value, path);
    if (item.type === 'number' || item.type === 'boolean') assert.equal(seen.get(path).text, String(item.value), path);
  }
  assert.deepEqual(ui.calls, []);
  const all = [...seen.values()].map(v => v.text).join(' ');
  assert.ok(all.includes('d5358ba194381f86378875ec815e032a19f97a72ad78aed6e9381158cb8414cb'));
  assert.ok(all.includes('b74b7352f30f8219daefad80233e4c51e93ebaa022b5918270f7ade23016d454'));
});

test('known handling sections preserve unknown keys and arbitrary nested arrays/objects', () => {
  const content = {...fixture.content.value, extension: {enabled: false, zero: 0, nothing: null, emptyText: '', emptyArray: [], emptyObject: {}, 'slash/~': ['last', {nested: true}]}};
  const sections = types.casePlanContentSections(content);
  assert.deepEqual(sections.map(s => s.label), ['Plan identity', 'Instructions and obligation', 'Case, request and source references', 'Inputs', 'Constraints', 'Review requirements', 'Runtime binding', 'Declared handling graph', 'Additional fields']);
  const fields = sections.flatMap(s => s.fields);
  assert.equal(fields.length, Object.keys(content).length);
  assert.equal(new Set(fields.map(f => f.key)).size, fields.length);
  const seen = inspectEveryPage(harness({model: binding('available', {content})}));
  assert.equal(seen.size, leaves(content).size);
  assert.equal(seen.get('/extension/emptyText').type, 'string');
  assert.equal(seen.get('/extension/zero').text, '0');
  assert.equal(seen.get('/extension/enabled').text, 'false');
  assert.equal(seen.get('/extension/nothing').text, 'null');
  assert.equal(seen.get('/extension/slash~1~0/1/nested').text, 'true');
});

test('pagination reaches every array item and object field without changing the complete value', () => {
  const content = {items: Array.from({length: 121}, (_, i) => 'item-' + i), fields: Object.fromEntries(Array.from({length: 121}, (_, i) => ['field-' + i, i]))};
  const before = JSON.stringify(content);
  const seen = inspectEveryPage(harness({model: binding('available', {content}), pageSize: 7}));
  assert.equal(seen.size, 242);
  assert.equal(seen.get('/items/120').text, 'item-120');
  assert.equal(seen.get('/fields/field-120').text, '120');
  assert.equal(JSON.stringify(content), before);
  assert.equal(types.casePlanContentPage(content.items, 99, 500).pageSize, 50);
  assert.equal(types.casePlanContentPage(content.items, -2, 7).page, 0);
  assert.equal(types.casePlanContentPage(content.items, NaN, NaN).pageSize, 12);
});

test('all root JSON types, empty collections, negative zero, long strings and injection-looking text stay typed and literal', () => {
  const literal = '<img src=x onerror="alert(1)"><script>fetch("/private")</script> javascript:alert(1) https://example.invalid/context';
  for (const content of [null, true, false, 0, -0, '', [], {}, literal, 'x'.repeat(70000)]) {
    const ui = harness({model: binding('available', {content})});
    let out = ui.render();
    const closed = out.nodes.find(n => n.type === 'details' && !n.props.open);
    if (closed) {closed.props.onToggle({currentTarget: {open: true}}); out = ui.render();}
    const node = out.nodes.find(n => typeof n === 'object' && n.type !== 'details' && n.props['data-json-path'] === '');
    assert.equal(node.props['data-json-type'], types.casePlanJsonType(content));
    if (typeof content === 'string' && content.length) assert.equal(textOf(node), content);
    if (Object.is(content, -0)) assert.equal(textOf(node), '-0');
    assert.equal(out.nodes.some(n => ['a', 'img', 'script', 'iframe', 'pre', 'code'].includes(n.type)), false);
    assert.equal(out.nodes.some(n => typeof n === 'object' && n.props.dangerouslySetInnerHTML), false);
  }
});

test('scope, viewer, authority, Case and plan changes hide private content and suppress read callbacks', () => {
  for (const key of ['workspaceId', 'sourceKey', 'storeId', 'datasetEpoch', 'viewerId', 'authorityEpoch']) {
    const ui = harness({expectedScope: {...scope, [key]: 'different'}});
    const out = ui.render();
    assert.ok(out.text.includes('does not match'));
    assert.equal(out.text.includes('Inspect and prepare'), false);
    assert.equal(out.nodes.some(n => n.type === 'details' || n.type === 'button'), false);
    assert.deepEqual(ui.calls, []);
  }
  for (const overrides of [{caseId: 'another'}, {casePlanId: 'another'}, {casePlanId: null}, {expectedScope: null}]) {
    assert.ok(harness(overrides).render().text.includes('does not match'));
  }
  const ui = harness();
  assert.ok(ui.render().text.includes('Inspect and prepare a quote'));
  ui.props.casePlanId = 'replacement-plan';
  assert.equal(ui.render().nodes.some(n => n.props?.['data-json-path'] !== undefined), false);
  ui.props.casePlanId = 'plan-one';
  ui.props.model = binding('forbidden');
  assert.equal(ui.render().text.includes('Inspect and prepare a quote'), false);
});

test('idle reads, bounded chunk continuation and loading progress are explicit host callbacks with no partial display', () => {
  let ui = harness({model: binding('idle')});
  assert.deepEqual(ui.calls, []);
  ui.render().nodes.find(n => n.type === 'button').props.onClick();
  assert.deepEqual(ui.calls, [['read']]);
  ui = harness({model: binding('limited', {progress: {receivedBytes: 512, totalBytes: 2048, receivedChunks: 2}, nextCursor: 'opaque-next'})});
  let out = ui.render();
  assert.ok(out.text.includes('512 of 2048 bytes read'));
  assert.equal(out.nodes.some(n => n.props?.['data-json-path'] !== undefined), false);
  out.nodes.find(n => n.type === 'button').props.onClick();
  assert.deepEqual(ui.calls, [['next', 'opaque-next']]);
  ui = harness({model: binding('loading', {progress: {receivedBytes: 512}})});
  out = ui.render();
  assert.equal(out.nodes.find(n => n.type === 'section').props['aria-busy'], true);
  assert.equal(out.nodes.some(n => n.type === 'button'), false);
  assert.deepEqual(ui.calls, []);
});

test('denied, unavailable, invalid and malformed reads never render stale content', () => {
  for (const state of ['idle', 'loading', 'limited', 'forbidden', 'unavailable', 'invalid']) {
    const model = binding(state, {content: {secret: 'PRIVATE'}});
    assert.equal(types.isCasePlanContentModel(model), false);
    const out = harness({model}).render();
    assert.equal(out.text.includes('PRIVATE'), false);
    assert.equal(out.nodes.some(n => n.type === 'button'), false);
  }
  const out = harness({model: binding('forbidden', {message: 'PRIVATE'})}).render();
  assert.ok(out.text.includes('access denied'));
  assert.equal(out.text.includes('PRIVATE'), false);
  assert.equal(out.nodes.some(n => n.type === 'button'), false);
  for (const content of [undefined, NaN, Infinity, new Date(), {bad: undefined}, new Array(2), {fn() {}}]) assert.equal(types.isCasePlanJsonValue(content), false);
  const cycle = {}; cycle.self = cycle; assert.equal(types.isCasePlanJsonValue(cycle), false);
  let calls = 0; const getter = Object.defineProperty({}, 'secret', {enumerable: true, get() {calls++; return 'PRIVATE';}});
  assert.equal(types.isCasePlanJsonValue(getter), false); assert.equal(calls, 0);
  assert.equal(types.isCasePlanJsonValue(JSON.parse('{"__proto__":{"safe":true}}')), true);
  assert.equal(types.isCasePlanContentModel(binding('available', {content: null})), true);
  assert.equal(types.isCasePlanContentModel(binding('limited', {nextCursor: 'n', progress: {receivedBytes: 3, totalBytes: 2}})), false);
});
