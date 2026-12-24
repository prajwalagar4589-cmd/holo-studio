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
  assert.ok(Math.abs(inch.size[0]-1.016)<1e-6);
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

test('binary GLB parser imports a triangle using glTF metre units',async()=>{
  const positions=Buffer.alloc(36);[0,0,0,1,0,0,0,1,0].forEach((n,i)=>positions.writeFloatLE(n,i*4));
  const indices=Buffer.alloc(6);[0,1,2].forEach((n,i)=>indices.writeUInt16LE(n,i*2));
  const binary=Buffer.concat([positions,indices,Buffer.alloc(2)]);
  const json=Buffer.from(JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Triangle',mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},{bufferView:1,componentType:5123,count:3,type:'SCALAR'}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:6}],buffers:[{byteLength:42}]}));
  const jsonPadding=(4-json.length%4)%4,binPadding=(4-binary.length%4)%4;
  const jsonChunk=Buffer.concat([json,Buffer.alloc(jsonPadding,0x20)]);
  const binChunk=Buffer.concat([binary,Buffer.alloc(binPadding)]);
  const total=12+8+jsonChunk.length+8+binChunk.length;
  const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(total,8);
  const jsonHeader=Buffer.alloc(8);jsonHeader.writeUInt32LE(jsonChunk.length,0);jsonHeader.writeUInt32LE(0x4e4f534a,4);
  const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(binChunk.length,0);binHeader.writeUInt32LE(0x004e4942,4);
  const bytes=Buffer.concat([header,jsonHeader,jsonChunk,binHeader,binChunk]);
  const file={name:'triangle.glb',size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
  const parts=await parseEngineeringFile(file);
  assert.equal(parts.length,1);
  assert.equal(parts[0].sourceFormat,'glb');
  assert.equal(parts[0].sourceUnits,'m');
  assert.ok(Math.abs(parts[0].size[0]-20)<1e-6);
});

test('GLB with external resource references is rejected without fetching',async()=>{
  const json=Buffer.from(JSON.stringify({asset:{version:'2.0'},buffers:[{uri:'https://example.invalid/remote.bin',byteLength:4}]}));
  const padding=(4-json.length%4)%4,chunk=Buffer.concat([json,Buffer.alloc(padding,0x20)]);
  const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(20+chunk.length,8);
  const chunkHeader=Buffer.alloc(8);chunkHeader.writeUInt32LE(chunk.length,0);chunkHeader.writeUInt32LE(0x4e4f534a,4);
  const bytes=Buffer.concat([header,chunkHeader,chunk]);
  const file={name:'external.glb',size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
  await assert.rejects(()=>parseEngineeringFile(file),/references external files/);
});

test('skinned and morph-target geometry is rejected instead of silently flattened',()=>{
  const root=new THREE.Group();const geometry=new THREE.BoxGeometry(1,1,1);
  geometry.morphAttributes.position=[geometry.attributes.position.clone()];
  root.add(new THREE.Mesh(geometry));
  assert.throws(()=>buildImportedParts(root),/morph-animated meshes are not supported/);
});
