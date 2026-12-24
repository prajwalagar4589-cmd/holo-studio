import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const IMPORT_LIMITS = Object.freeze({ fileBytes: 100 * 1024 * 1024, meshes: 500, verticesPerMesh: 300_000, totalVertices: 1_000_000 });
const UNIT_MM = Object.freeze({ mm: 1, cm: 10, m: 1000, in: 25.4 });
const slug = value => String(value || 'part').normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,48) || 'part';

function meshMaterialColor(material) {
  const candidate = Array.isArray(material) ? material.find(item => item?.color) : material;
  return candidate?.color?.isColor ? `#${candidate.color.getHexString()}` : '#8aa9bc';
}

function validateSelfContainedGlb(buffer) {
  if(buffer.byteLength<20)throw new Error('GLB file is truncated.');
  const view=new DataView(buffer);
  if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==buffer.byteLength)throw new Error('Invalid GLB header or declared file length.');
  const jsonLength=view.getUint32(12,true),jsonType=view.getUint32(16,true);
  if(jsonType!==0x4e4f534a||20+jsonLength>buffer.byteLength)throw new Error('GLB JSON chunk is missing or invalid.');
  let document;
  try{document=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)).trimEnd());}
  catch{throw new Error('GLB JSON chunk could not be parsed.');}
  if(!document||typeof document!=='object')throw new Error('GLB JSON root must be an object.');
  const external=[...(document.buffers||[]),...(document.images||[])].some(item=>item.uri&&!item.uri.startsWith('data:'));
  if(external)throw new Error('This GLB references external files. Use a self-contained GLB with embedded buffers and images.');
}

function parseGltf(buffer) {
  return new Promise((resolve,reject) => {
    new GLTFLoader().parse(buffer, '', gltf => resolve(gltf.scene), reject);
  });
}

export async function parseEngineeringFile(file, sourceUnits = 'mm') {
  if (!file || typeof file.name !== 'string') throw new Error('Choose an STL, OBJ or GLB file.');
  if (file.size > IMPORT_LIMITS.fileBytes) throw new Error('Model exceeds the 100 MB import limit.');
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (!['stl','obj','glb'].includes(ext)) throw new Error('Supported formats: STL, OBJ and binary GLB. STEP and external-resource glTF are not supported yet.');
  if (ext !== 'glb' && !Object.hasOwn(UNIT_MM,sourceUnits)) throw new Error('Choose the source units for this STL/OBJ file.');
  const buffer = await file.arrayBuffer();
  let root;
  if (ext === 'stl') {
    const geometry = new STLLoader().parse(buffer);
    const mesh = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#8aa9bc'}));
    mesh.name = file.name.replace(/\.stl$/i,'');
    root = new THREE.Group();
    root.add(mesh);
  } else if (ext === 'obj') {
    root = new OBJLoader().parse(new TextDecoder().decode(buffer));
  } else {
    validateSelfContainedGlb(buffer);
    root = await parseGltf(buffer);
  }
  return buildImportedParts(root,{format:ext,sourceUnits:ext==='glb'?'m':sourceUnits,sourceName:file.name});
}

export function buildImportedParts(root,{format='obj',sourceUnits='mm',sourceName='Imported model'}={}) {
  if (!root?.traverse || !Object.hasOwn(UNIT_MM,sourceUnits)) throw new Error('Invalid model root or source units.');
  root.updateMatrixWorld(true);
  const factor=UNIT_MM[sourceUnits]/50;
  const imported=[];
  let totalVertices=0;
  root.traverse(object=>{
    if(!object.isMesh || !object.geometry?.attributes?.position) return;
    if(object.isSkinnedMesh || object.geometry.morphAttributes?.position?.length) throw new Error('Skinned or morph-animated meshes are not supported yet. Export a static mesh before importing.');
    const source=object.geometry;
    const vertexCount=source.attributes.position.count;
    if(vertexCount<3) return;
    if(vertexCount>IMPORT_LIMITS.verticesPerMesh) throw new Error(`Mesh "${object.name||'unnamed'}" exceeds the per-part vertex limit.`);
    totalVertices+=vertexCount;
    if(totalVertices>IMPORT_LIMITS.totalVertices) throw new Error('Model exceeds the 1,000,000 total vertex import limit.');
    if(imported.length>=IMPORT_LIMITS.meshes) throw new Error('Model exceeds the 500 mesh assembly limit.');
    const geometry=source.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.scale(factor,factor,factor);
    geometry.computeBoundingBox();
    const bounds=geometry.boundingBox;
    if(!bounds || !Number.isFinite(bounds.min.x)) throw new Error('A mesh contains invalid geometry bounds.');
    const center=bounds.getCenter(new THREE.Vector3());
    const dimensions=bounds.getSize(new THREE.Vector3());
    if(Math.max(dimensions.x,dimensions.y,dimensions.z)>2000) throw new Error('Model dimensions exceed the safe 100,000 mm import envelope.');
    geometry.translate(-center.x,-center.y,-center.z);
    const position=Array.from(geometry.attributes.position.array);
    const indices=geometry.index?Array.from(geometry.index.array):null;
    const normals=geometry.attributes.normal?Array.from(geometry.attributes.normal.array):null;
    const rawName=object.name||`Part ${imported.length+1}`;
    const path=[];
    let node=object;
    while(node&&node!==root){if(node.name)path.unshift(node.name);node=node.parent;}
    const idBase=slug(rawName),id=`${idBase}-${imported.length+1}`;
    const outward=new THREE.Vector3(center.x,center.y,center.z);
    if(outward.lengthSq()<1e-8) outward.set(0,1,0);
    outward.normalize().multiplyScalar(.35);
    imported.push({
      id,label:rawName,shape:'mesh',
      size:[Math.max(dimensions.x,.001),Math.max(dimensions.y,.001),Math.max(dimensions.z,.001)],
      position:[center.x,center.y,center.z],color:meshMaterialColor(object.material),
      material:'Imported material (unverified)',density:0,costPerCm3:0,
      explode:[outward.x,outward.y,outward.z],
      notes:`Imported from ${sourceName}. Geometry preserved as a triangle mesh; dimensions converted from ${sourceUnits} to 50 mm scene units.`,
      sourceFormat:format,sourceUnits,sourceName,sourceNodeName:rawName,
      assemblyPath:path,geometryData:{positions:position,indices,normals}
    });
  });
  if(!imported.length) throw new Error('No renderable mesh geometry was found in this file.');
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  imported.forEach(part=>part.position.forEach((value,axis)=>{min[axis]=Math.min(min[axis],value-part.size[axis]/2);max[axis]=Math.max(max[axis],value+part.size[axis]/2);}));
  const center=min.map((value,axis)=>(value+max[axis])/2);
  imported.forEach(part=>{
    part.position=part.position.map((value,axis)=>value-center[axis]);
    const outward=new THREE.Vector3(...part.position);
    if(outward.lengthSq()<1e-8)outward.set(0,1,0);
    outward.normalize().multiplyScalar(.35);
    part.explode=[outward.x,outward.y,outward.z];
  });
  return imported;
}
