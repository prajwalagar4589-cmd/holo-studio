// Writes kestrel.glb: named joint nodes, one mesh per part, a looping Walk clip.
import {writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {parts,joints,wearer} from '../src/armor.mjs';
import {geometry,bend} from '../src/armor-geometry.mjs';
globalThis.FileReader=class{readAsArrayBuffer(b){b.arrayBuffer().then(r=>{this.result=r;this.onloadend?.()})}};
const root=new THREE.Group(); root.name='Kestrel';
const nodes={}, mats={};
for (const [name,parent,pos,rot] of joints) {
  const g=nodes[name]=new THREE.Group(); g.name=name; g.position.set(...pos); if(rot) g.rotation.set(...rot);
  (parent?nodes[parent]:root).add(g);
}
for (const p of parts) {
  const m=mats[p.color]??=new THREE.MeshStandardMaterial({color:p.color,metalness:.7,roughness:.32,side:THREE.DoubleSide,
    emissive:p.color==='#7dffd4'?p.color:'#000000'});
  const geo=geometry(p), ref=p.flex==='knee'?-.7:.45;
  if(p.flex) geo.morphAttributes.position=[bend(geometry(p),p.half,ref).attributes.position];
  const mesh=new THREE.Mesh(geo,m); mesh.name=p.id;
  mesh.position.set(...p.position); if(p.tilt) mesh.rotation.set(...p.tilt);
  nodes[p.joint].add(mesh);
}
const skin=new THREE.MeshStandardMaterial({color:'#c68a6a',roughness:.9});
wearer.forEach(([joint,r,len,pos,scale],i)=>{
  const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,8,20),skin);
  mesh.name=`wearer_${i}`; mesh.position.set(...pos); mesh.scale.set(...scale); nodes[joint].add(mesh);
});
root.scale.setScalar(.38); root.position.y=2.81*.38; // metres, feet on the ground
const times=Array.from({length:17},(_,i)=>i/16*1.2);
const track=(name,angle)=>new THREE.QuaternionKeyframeTrack(`${name}.quaternion`,times,times.flatMap(t=>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(angle(t/1.2*Math.PI*2),0,0)).toArray()));
const tracks=[['L',0],['R',Math.PI]].flatMap(([n,o])=>[
  track(`hip${n}`,a=>-.45*Math.sin(a+o)), track(`knee${n}`,a=>.7*Math.max(0,Math.cos(a+o))),
  track(`shoulder${n}`,a=>.3*Math.sin(a+o)), track(`elbow${n}`,a=>-.3-.15*Math.sin(a+o+Math.PI))]);
for(const [n,o] of [['L',0],['R',Math.PI]]){
  const w=(joint,f)=>tracks.push(new THREE.NumberKeyframeTrack(`${joint}-flex-sleeve-${n}.morphTargetInfluences`,times,times.map(t=>f(t/1.2*Math.PI*2+o))));
  w('knee',a=>Math.max(0,Math.cos(a)));
  w('elbow',a=>(.3+.15*Math.sin(a+Math.PI))/.45);
}
const glb=await new GLTFExporter().parseAsync(root,{binary:true,animations:[new THREE.AnimationClip('Walk',1.2,tracks)]});
writeFileSync(process.argv[2]??'kestrel.glb',Buffer.from(glb));
