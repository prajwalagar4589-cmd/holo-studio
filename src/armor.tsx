import './style.css';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {parts,joints,wearer} from './armor.mjs';
import {geometry,bend as flexBend} from './armor-geometry.mjs';
import {validateParts} from './scene.mjs';
validateParts(parts);

function Part({p,explode,edges,selected,pick,pose}:any){
    const angle=p.flex?(p.flex==='elbow'?1:-1)*(pose.j[p.joint]?.[0]??0):0;
  const g=useMemo(()=>p.flex?flexBend(geometry(p),p.half,angle):geometry(p),[p,angle]), e=useMemo(()=>new THREE.EdgesGeometry(g,28),[g]);
  const [x,y,z]=p.position, side=p.joint.endsWith('L')?-1:p.joint.endsWith('R')?1:Math.sign(x);
  const lit=p.color==='#7dffd4';
  return <mesh name={p.id} geometry={g} rotation={p.tilt??[0,0,0]}
    position={/^(hand|finger|thumb)/.test(p.joint)?[x,y,z+(p.id.startsWith('palm-back')?1:p.id.startsWith('palm-front')?-1:0)*explode*.2]:p.asm?[x+side*(explode*.45+pose.micro*p.order*.11),y,z]:[x+side*explode*.45,y+y*explode*.45,z+explode*(/back|rear|thruster/.test(p.id)?-.6:z<0?-.5:.5)]}
    onClick={ev=>{ev.stopPropagation();pick(p.id)}}>
    <meshPhysicalMaterial color={p.color} metalness={.75} roughness={.28} clearcoat={.8} side={THREE.DoubleSide}
      emissive={selected?'#ff9d2e':lit?p.color:'#000000'} emissiveIntensity={selected?.7:lit?1.6:0}/>
    {edges&&<lineSegments geometry={e}><lineBasicMaterial color="#05141c" transparent opacity={.65}/></lineSegments>}
  </mesh>;
}
function Joint({name,pose,...rest}:any){
  const [,,pos,rest0]=joints.find(j=>j[0]===name)!;
  const s=name.endsWith('L')?-1:1;
  const [a,b,c]=pose.j[name]??[0,0,0];
  const r=name==='chest'||name==='head'?[a,b,c]:/^(shoulder|hip)/.test(name)?[-a,s*c,s*b]:
    name.startsWith('elbow')?[-a,0,0]:name.startsWith('knee')?[a,0,0]:name.startsWith('hand')?[a,s*b,s*c]:[0,0,0];
  const digit=/^(finger|thumb)/.test(name), q=digit?[pose.grip*(name.startsWith('thumb')?.7:1.35),0,(rest0 as any)?.[2]??0]:r;
  const e=rest.explode, off=name==='head'?[0,e*.7,0]:name.startsWith('shoulder')?[s*e*.6,0,0]:
    name.startsWith('elbow')||name.startsWith('knee')?[0,-e*.5,0]:name.startsWith('hip')?[s*e*.3,-e*.3,0]:name.startsWith('hand')?[s*e*.45,-e*.75,0]:digit?[0,-e*.06,0]:[0,0,0];
  return <group position={(pos as number[]).map((v,i)=>v+off[i]) as any} rotation={q as any}>
    {parts.filter(p=>p.joint===name&&(!rest.only||(p.asm??p.id)===rest.only)).map(p=><Part key={p.id} p={p} {...rest} pose={pose} selected={rest.selected===p.id}/>)}
    {rest.body&&!rest.only&&wearer.filter(w=>w[0]===name).map(([,r,len,at,scale]:any,i:number)=><mesh key={'w'+i} position={at} scale={scale} raycast={()=>null}>
      <capsuleGeometry args={[r,len,8,24]}/><meshStandardMaterial color="#c68a6a" roughness={.9}/></mesh>)}
    {joints.filter(j=>j[1]===name).map(j=><Joint key={j[0] as string} name={j[0]} pose={pose} {...rest}/>)}
  </group>;
}
function Rig({view,focus}:{view:[string,number],focus:string}){
  const {camera,gl,scene}=useThree(); const ref=useRef<OrbitControls>();
  useEffect(()=>{
    const pm=new THREE.PMREMGenerator(gl); scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
    const c=new OrbitControls(camera,gl.domElement); ref.current=c; return()=>{c.dispose();pm.dispose()};
  },[camera,gl,scene]);
  useEffect(()=>{
    const v:any={front:[0,0,9],side:[9,0,0],back:[0,0,-9],iso:[5,2,7]};
    camera.position.set(...(v[view[0]] as [number,number,number])); ref.current?.target.set(0,-.1,0); ref.current?.update();
  },[view,camera]);
  useEffect(()=>{
    const o=focus&&scene.getObjectByName(focus); if(!o) return;
    const at=o.getWorldPosition(new THREE.Vector3()), dir=camera.position.clone().sub(at).normalize();
    camera.position.copy(at).addScaledVector(dir,1.4); ref.current?.target.copy(at); ref.current?.update();
  },[focus,camera,scene]);
  return null;
}
const controls:[string,string,number,number,number][]=[['explode','Explode',0,1,0],['micro','Micro explode',0,1,0],['grip','Grip',0,1,.2]];
type Dof=[string,number,number,number]; // label, min, max, rest (radians)
const limits:Record<string,Dof[]>={
  Neck:[['Nod',-.8,.8,0],['Turn',-1.4,1.4,0],['Tilt',-.6,.6,0]],
  Waist:[['Bend',-.5,1.1,0],['Twist',-.8,.8,0],['Side bend',-.5,.5,0]],
  Shoulder:[['Swing forward',-1,3,0],['Raise sideways',0,2.7,.16],['Twist',-1.5,1.5,0]],
  Elbow:[['Bend',0,2.5,.2]],
  Wrist:[['Flex',-1.2,1.2,0],['Rotate',-1.5,1.5,0],['Side tilt',-.5,.5,0]],
  Hip:[['Swing forward',-.5,2,0],['Spread',0,1,.05],['Twist',-.7,.7,0]],
  Knee:[['Bend',0,2.35,0]]};
const names=(kind:string,side:string)=>kind==='Neck'?['head']:kind==='Waist'?['chest']:
  (side==='Both'?['L','R']:[side==='Left'?'L':'R']).map(n=>(kind==='Wrist'?'hand-':kind.toLowerCase())+n);
const restPose=()=>Object.fromEntries(Object.entries(limits).flatMap(([k,d])=>names(k,'Both').map(n=>[n,d.map(x=>x[3])])));
function App(){
  const [v,setV]=useState<any>(()=>({...Object.fromEntries(controls.map(c=>[c[0],c[4]])),j:restPose()}));
  const [kind,setKind]=useState('Elbow'),[side,setSide]=useState('Both');
  const [view,setView]=useState<[string,number]>(['iso',0]);
  const [only,setOnly]=useState('');
  const [body,setBody]=useState(true);
  const [edges,setEdges]=useState(true),[sel,setSel]=useState('');
  const p=parts.find(q=>q.id===sel);
  return <main>
    <header><h1>Kestrel exosuit</h1><p>{parts.length} parts. Drag to orbit, scroll to zoom, click a part.</p></header>
    <section className="viewport" style={{height:'70vh'}}>
      <Canvas camera={{fov:36,near:.01,position:[5,2,7]}} onPointerMissed={()=>{if(!only)setSel('')}}>
        <Rig view={view} focus={only?sel:''}/><directionalLight position={[4,6,5]} intensity={1.6}/>
        <gridHelper args={[12,24,'#2b5d78','#17364a']} position={[0,-3.05,0]}/>
        <Joint name="pelvis" pose={v} explode={v.explode} edges={edges} body={body} only={only} selected={sel} pick={setSel}/>
      </Canvas>
    </section>
    <p>Design targets (fictional): fits a wearer of about 1.70–1.80 m, suit height 1.95 m, mass 92 kg, elbow bend up to 137°, knee bend up to 103°, titanium and carbon-composite shell, 2.4 kWh battery, 4 h assisted walking, 40 kg lift assist. Flight is not modelled.</p>
    <nav>
      {['iso','front','side','back'].map(n=><button key={n} onClick={()=>setView([n,view[1]+1])}>{n}</button>)}
      <button onClick={()=>setEdges(!edges)}>{edges?'Hide':'Show'} CAD edges</button>
      <button onClick={()=>setBody(!body)}>{body?'Hide':'Show'} wearer</button>
      <button disabled={!sel&&!only} onClick={()=>setOnly(only?'':(p?.asm??sel))}>{only?'Show whole suit':'Isolate selected'}</button>
      <label>Joint <select value={kind} onChange={e=>setKind(e.target.value)}>{Object.keys(limits).map(k=><option key={k}>{k}</option>)}</select></label>
      {kind!=='Neck'&&kind!=='Waist'&&<label>Side <select value={side} onChange={e=>setSide(e.target.value)}>{['Both','Left','Right'].map(k=><option key={k}>{k}</option>)}</select></label>}
      {limits[kind].map(([label,min,max],i)=>{const t=names(kind,side), val=v.j[t[0]][i];
        return <label key={kind+label} style={{width:'100%'}}>{label} <input style={{flex:1}} type="range" min={min} max={max} step=".01" value={val}
          onChange={e=>setV({...v,j:{...v.j,...Object.fromEntries(t.map(n=>[n,v.j[n].map((old:number,k:number)=>k===i?+e.target.value:old)]))}})}/> {Math.round(val*180/Math.PI)}°</label>})}
      <button onClick={()=>setV({...v,j:restPose()})}>Reset pose</button>
      {controls.map(([k,label,min,max])=><label key={k}>{label} <input type="range" min={min} max={max} step=".01"
        value={v[k]} onChange={e=>setV({...v,[k]:+e.target.value})}/></label>)}
    </nav>
    <p role="status">{p?`${p.id}: ${p.size.join(' × ')} units, joint ${p.joint}`:'No part selected.'}</p>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
