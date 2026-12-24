import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildImportedParts,parseEngineeringFile,IMPORT_LIMITS} from '../src/model-import.mjs';

test('OBJ-style hierarchy becomes separate mesh parts with stable assembly paths',()=>{
  const root=new THREE.Group();root.name='Pump';
  const casing=new THREE.Group();casing.name='Housing';root.add(casing);
  const shell=new THREE.Mesh(new THREE.BoxGeometry(20,10,8),new THREE.MeshStandardMaterial({color:'#336699'}));shell.name='Shell';casing.add(shell);
  const rotor=new THREE.Mesh(new THREE.BoxGeometry(4,4,12),new THREE.MeshStandardMaterial({color:'#999999'}));rotor.name='Rotor';rotor.position.set(20,0,0);casing.add(rotor);
  const parts=buildImportedParts(root,{format:'obj',sourceUnits:'mm',sourceName:'pump.obj'});
  assert.equal(parts.length,2);
  assert.equal(parts[0].shape,'mesh');
  assert.deepEqual(parts[0].assemblyPath,['Housing','Shell']);
  assert.equal(parts[1].assemblyPath.join('/'),'Housing/Rotor');
  assert.ok(parts[1].position[0]>parts[0].position[0]);
  assert.ok(Math.abs(parts[0].size[0]-.4)<1e-6);
  assert.ok(parts[0].geometryData.positions.length>0);
});

test('unit conversion maps centimetres and inches to the 50 mm scene scale',()=>{
  const make=()=>{const root=new THREE.Group();root.add(new THREE.Mesh(new THREE.BoxGeometry(2,2,2)));return root;};
  const cm=buildImportedParts(make(),{sourceUnits:'cm'})[0];
  const inch=buildImportedParts(make(),{sourceUnits:'in'})[0];
  assert.ok(Math.abs(cm.size[0]-.4)<1e-6);
  assert.ok(Math.abs(inch.size[0]-1.016)<1e-9);
});

test('GLB metre coordinates use glTF metre convention',()=>{
  const root=new THREE.Group();root.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1)));
  const part=buildImportedParts(root,{format:'glb',sourceUnits:'m'})[0];
  assert.equal(part.size[0],20);
});

test('invalid and empty model trees are rejected',()=>{
  assert.throws(()=>buildImportedParts(null),/Invalid model root/);
  assert.throws(()=>buildImportedParts(new THREE.Group()),/No renderable mesh/);
});

test('file type and byte limits fail before parsing',async()=>{
  const unsupported={name:'design.step',size:100,arrayBuffer:async()=>new ArrayBuffer(0)};
  await assert.rejects(()=>parseEngineeringFile(unsupported,'mm'),/Supported formats/);
  const oversized={name:'design.stl',size:IMPORT_LIMITS.fileBytes+1,arrayBuffer:async()=>new ArrayBuffer(0)};
  await assert.rejects(()=>parseEngineeringFile(oversized,'mm'),/100 MB/);
});

test('ASCII STL import returns a renderable triangle mesh',async()=>{
  const stl='solid triangle\n facet normal 0 0 1\n  outer loop\n   vertex 0 0 0\n   vertex 10 0 0\n   vertex 0 10 0\n  endloop\n endfacet\nendsolid triangle';
  const file={name:'triangle.stl',size:stl.length,arrayBuffer:async()=>new TextEncoder().encode(stl).buffer};
  const parts=await parseEngineeringFile(file,'mm');
  assert.equal(parts.length,1);
  assert.equal(parts[0].sourceFormat,'stl');
  assert.equal(parts[0].geometryData.positions.length,9);
});

test('OBJ file parsing keeps separate objects and converts declared units',async()=>{
  const obj='o Frame\nv 0 0 0\nv 20 0 0\nv 0 10 0\nf 1 2 3\no Bracket\nv 30 0 0\nv 40 0 0\nv 30 10 0\nf 4 5 6';
  const file={name:'assembly.obj',size:obj.length,arrayBuffer:async()=>new TextEncoder().encode(obj).buffer};
  const parts=await parseEngineeringFile(file,'mm');
  assert.equal(parts.length,2);
  assert.ok(parts.every(part=>part.shape==='mesh'));
  assert.ok(parts.some(part=>part.assemblyPath.includes('Frame')));
});
