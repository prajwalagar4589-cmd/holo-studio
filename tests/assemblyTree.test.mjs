import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAssemblyTree } from '../src/domain/assembly/assemblyTree.mjs';

const entity = (id, kind = 'part', parentId) => ({
  id, kind, name: id, ...(parentId ? { parentId } : {})
});

test('builds nested assembly and subassembly tree in source order', () => {
  const entities = [
    entity('root', 'assembly'),
    entity('cover', 'part', 'root'),
    entity('module', 'assembly', 'root'),
    entity('spring', 'part', 'module'),
    entity('tip', 'part', 'module')
  ];
  const [root] = buildAssemblyTree(entities);
  assert.equal(root.entity.id, 'root');
  assert.deepEqual(root.children.map(node => node.entity.id), ['cover', 'module']);
  assert.deepEqual(root.children[1].children.map(node => node.entity.id), ['spring', 'tip']);
});

test('supports multiple top-level assemblies without flattening them', () => {
  const tree = buildAssemblyTree([entity('a', 'assembly'), entity('b', 'assembly'), entity('p', 'part', 'b')]);
  assert.deepEqual(tree.map(node => node.entity.id), ['a', 'b']);
  assert.equal(tree[1].children[0].entity.id, 'p');
});

test('rejects duplicate IDs and unresolved parent references', () => {
  assert.throws(() => buildAssemblyTree([entity('a'), entity('a')]), /duplicate/);
  assert.throws(() => buildAssemblyTree([entity('a', 'part', 'missing')]), /missing parent/);
});

test('rejects cyclic or unreachable hierarchies instead of silently dropping parts', () => {
  assert.throws(() => buildAssemblyTree([entity('a', 'assembly', 'b'), entity('b', 'assembly', 'a')]), /cycle|unreachable/);
});
