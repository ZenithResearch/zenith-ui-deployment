import assert from 'node:assert/strict';
import test from 'node:test';
import {
  editableObjectSchema, editableSop, emptySopContent, hasSopSchemaIssues, newPropertyIssue,
  schemaIssue, updateSchemaProperty, updateSopFields,
} from '../dist/Procedures/SopContent.js';

test('structured input edits retain expert schema keywords and a boolean outcome', () => {
  const input = {
    type: 'object',
    properties: {
      request: {$ref: '#/$defs/request', description: 'Original'},
      optional: {type: ['string', 'null'], default: null},
    },
    required: ['request', 'required-by-other-keywords'],
    additionalProperties: {$ref: '#/$defs/request'},
    $defs: {request: {type: 'string', minLength: 1}},
    allOf: [{if: {required: ['optional']}, then: {maxProperties: 2}}],
    'x-owner-annotation': {literal: true},
  };
  const original = updateSopFields(emptySopContent, {inputSchema: input, outcomes: false});
  const editable = editableObjectSchema(editableSop(original).inputSchema);
  assert.ok(editable);
  const edit = updateSchemaProperty(editable, 'request', {...editable.properties.request, description: 'Revised'});
  const result = editableSop(updateSopFields(original, {inputSchema: edit}));
  assert.deepEqual(result.inputSchema, {
    ...input, properties: {...input.properties, request: {...input.properties.request, description: 'Revised'}},
  });
  assert.deepEqual(editableSop(original).inputSchema, input);
  assert.equal(result.outcomes, false);
  assert.equal(hasSopSchemaIssues(JSON.stringify(result)), false);
});

test('property additions respect literal names and removal drops only the matching required field', () => {
  const original = {type: 'object', properties: {previous: true}, required: ['previous', 'provided-by-expert-schema']};
  assert.equal(newPropertyIssue(original, '  '), 'Enter a field name.');
  assert.equal(newPropertyIssue(original, 'previous'), 'This field name already exists.');
  assert.equal(newPropertyIssue(original, '__proto__'), undefined);
  const added = updateSchemaProperty(original, '__proto__', {type: 'integer'});
  assert.equal(Object.getPrototypeOf(added.properties), Object.prototype);
  assert.deepEqual(added.properties.__proto__, {type: 'integer'});
  assert.equal(Object.hasOwn(added.properties, '__proto__'), true);
  const removed = updateSchemaProperty(added, 'previous', undefined);
  assert.equal(Object.hasOwn(removed.properties, 'previous'), false);
  assert.deepEqual(removed.required, ['provided-by-expert-schema']);
  assert.deepEqual(original.properties, {previous: true});
});

test('valid expert-only shapes stay readable without coercion', () => {
  for (const value of [true, false, {}, {type: ['object', 'null'], propertyNames: {pattern: '^x-'}}]) {
    assert.equal(schemaIssue(value), undefined);
    assert.equal(editableObjectSchema(value), null);
  }
});

test('review catches malformed JSON and common schema keywords without validating cases against the schema', () => {
  assert.equal(hasSopSchemaIssues('{'), true);
  assert.equal(hasSopSchemaIssues(updateSopFields(emptySopContent, {outcomes: null})), true);
  assert.equal(hasSopSchemaIssues(updateSopFields(emptySopContent, {inputSchema: {required: ['a', 'a']}})), true);
  assert.equal(hasSopSchemaIssues(updateSopFields(emptySopContent, {inputSchema: {properties: {a: 'string'}}})), true);
  assert.equal(hasSopSchemaIssues(updateSopFields(emptySopContent, {inputSchema: {type: 'object', additionalProperties: {type: 'number'}}})), false);
});
