import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

// Exercise the source JSX's native controls and controlled callbacks without launching a browser.
const jsx = (type, props) => ({type, props: props || {}});
const exports = {};
let ids = 0;
const source = readFileSync(new URL('../src/Cases/CasePlanningEvidencePicker.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022},
}).outputText;
vm.runInNewContext(compiled, {exports, require(name) {
  if (name === 'react/jsx-runtime') return {jsx, jsxs: jsx};
  if (name === 'react') return {useId: () => 'picker-' + ++ids};
  throw Error('Unexpected dependency ' + name);
}});

const reference = (name, revision) => ({
  store_id: 'owner-store', dataset_epoch: 'owner-dataset', object_id: 'urn:private:object:' + name, object_revision: revision,
  sha256: name.padEnd(64, '0'), opaque: 'private-' + name,
});
const directory = {ref: reference('directory', 2), directory_id: 'review-team', entity_count: 2, role_count: 1, route_count: 0};
const role = {ref: reference('role', 1), source_kind: 'sop', role_id: 'reviewer', step_id: 'check-file'};
const ready = (rows, nextCursor = null, extra = {}) => ({state: 'ready', rows, nextCursor, ...extra});

function flatten(value) {
  if (value == null || typeof value === 'boolean') return [];
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (typeof value !== 'object') return [value];
  if (typeof value.type === 'function') return flatten(value.type(value.props));
  return [value, ...flatten(value.props.children)];
}

function render(overrides = {}) {
  const calls = [];
  const props = {
    directories: ready([directory], 'opaque-directory-cursor'),
    roles: ready([role], 'opaque-role-cursor'),
    selectedDirectory: null, selectedRole: null,
    onDirectory: ref => calls.push(['directory', ref]),
    onRole: ref => calls.push(['role', ref]),
    onNextDirectories: cursor => calls.push(['directories-next', cursor]),
    onNextRoles: cursor => calls.push(['roles-next', cursor]),
    ...overrides,
  };
  const nodes = flatten(exports.CasePlanningEvidencePicker(props));
  const text = nodes.filter(node => typeof node === 'string').join(' ');
  const button = label => nodes.find(node => node.type === 'button' && node.props.children === label);
  const controls = nodes.filter(node => node.type === 'select');
  return {calls, nodes, text, controls, button};
}

test('ordinary Case selectors have native labeled controls and return the exact opaque references', () => {
  const {calls, text, nodes, controls, button} = render();
  assert.equal(controls.length, 2);
  assert.deepEqual(nodes.filter(node => node.type === 'label').map(node => node.props.children[0]),
    ['Recipient directory', 'Role evidence']);
  for (const node of nodes.filter(node => node.type === 'section')) {
    assert.ok(nodes.some(heading => heading.props?.id === node.props['aria-labelledby']));
  }
  assert.match(text, /review-team · Revision 2 · 2 entities · 1 role · 0 routes/);
  assert.match(text, /reviewer · Step check-file · SOP evidence · Revision 1/);
  assert.doesNotMatch(text, /urn:private|private-role|owner-store|opaque-role-cursor/);
  for (const option of nodes.filter(node => node.type === 'option')) assert.match(option.props.value, /^(?:|0)$/);
  assert.deepEqual(calls, []);
  controls[0].props.onChange({target: {value: '0'}});
  controls[1].props.onChange({target: {value: '0'}});
  controls[1].props.onChange({target: {value: 'unknown'}});
  controls[0].props.onChange({target: {value: ''}});
  assert.equal(calls[0][1], directory.ref);
  assert.equal(calls[1][1], role.ref);
  assert.deepEqual(calls[2], ['directory', null]);
  button('Load more recipient directories').props.onClick();
  button('Load more role evidence').props.onClick();
  assert.deepEqual(calls.slice(3), [['directories-next', 'opaque-directory-cursor'], ['roles-next', 'opaque-role-cursor']]);
  assert.ok(nodes.filter(node => node.type === 'button').every(node => node.props.type === 'button'));
});

test('denied, loading, absent, and read-only evidence have distinct states', () => {
  const blocked = render({
    directories: {state: 'blocked', reason: 'access-required'}, roles: {state: 'loading'}, selectedRole: role.ref,
    roleAdmission: {ref: role.ref, state: 'current'},
  });
  assert.match(blocked.text, /owner has not granted access/);
  assert.match(blocked.text, /Reading owner evidence/);
  assert.doesNotMatch(blocked.text, /No authored role evidence|current admission for this role|check-file/);
  assert.equal(blocked.controls.length, 0);
  assert.equal(blocked.button('Load more role evidence'), undefined);

  const empty = render({directories: ready([]), roles: ready([])});
  assert.match(empty.text, /No current recipient directories were found/);
  assert.match(empty.text, /No authored role evidence matches this Case and SOP publication/);
  const display = render({readOnly: true, selectedDirectory: directory.ref});
  assert.match(display.text, /Evidence selection is read-only/);
  assert.match(display.text, /review-team.*Selected/);
  assert.equal(display.controls.length, 0);
  display.button('Load more role evidence').props.onClick();
  assert.deepEqual(display.calls, [['roles-next', 'opaque-role-cursor']]);
});

test('only a matching independent observation reports current role admission', () => {
  const matching = render({selectedRole: {...role.ref}, roleAdmission: {ref: {...role.ref}, state: 'current'}});
  assert.equal(matching.controls[1].props.value, '0');
  assert.match(matching.text, /owner confirmed current admission for this role evidence/);
  const unrelated = render({
    selectedRole: role.ref, roleAdmission: {ref: {...role.ref, dataset_epoch: 'different-epoch'}, state: 'current'},
  });
  assert.match(unrelated.text, /Current role admission has not been checked/);
  const stale = render({selectedRole: role.ref, roleAdmission: {ref: role.ref, state: 'not-current'}});
  assert.match(stale.text, /role evidence has no current owner admission/);
  const cleared = render({selectedRole: role.ref, roleAdmission: {ref: role.ref, state: 'current'}, roles: ready([])});
  assert.doesNotMatch(cleared.text, /owner confirmed current admission/);
});

test('indistinguishable evidence stays unselected and pending pages cannot be requested twice', () => {
  const distinct = {ref: reference('other-role', 2), source_kind: 'manifest', role_id: 'intake', step_id: 'check-file'};
  const ambiguous = render({
    roles: ready([role, {...role, ref: reference('same-label', 1)}, distinct, {...distinct, ref: {...distinct.ref}}]),
    selectedRole: role.ref, roleAdmission: {ref: role.ref, state: 'current'},
  });
  assert.match(ambiguous.text, /Ask the owner to distinguish them/);
  assert.match(ambiguous.text, /intake · Step check-file · Manifest evidence · Revision 2/);
  assert.doesNotMatch(ambiguous.text, /reviewer · Step|owner confirmed current admission/);
  assert.equal(ambiguous.controls[1].props.value, '');
  ambiguous.controls[1].props.onChange({target: {value: '0'}});
  assert.equal(ambiguous.calls[0][1], distinct.ref);

  const pending = render({roles: ready([role], 'opaque-role-cursor', {loadingMore: true})});
  assert.match(pending.text, /Reading the next evidence page/);
  assert.equal(pending.controls[1].props.disabled, true);
  assert.equal(pending.button('Load more role evidence').props.disabled, true);
  pending.controls[1].props.onChange({target: {value: '0'}});
  pending.button('Load more role evidence').props.onClick();
  assert.deepEqual(pending.calls, []);
});
