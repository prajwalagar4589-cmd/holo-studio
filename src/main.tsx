import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as THREE from 'three';
import { parseEngineeringFile } from './model-import.mjs';
import { pen, explodedPosition, applyEdit, validateParts, billOfMaterials, makePartFromPrompt } from './scene.mjs';
import './style.css';

function CameraControls(){
  const {camera,gl}=useThree();
  useEffect(()=>{const controls=new OrbitControls(camera,gl.domElement);controls.enableDamping=true;controls.dampingFactor=.08;controls.screenSpacePanning=true;return()=>controls.dispose();},[camera,gl]);
  return null;
}
function Helix({part,position,selected,onClick}:any) {
  const geometry=useMemo(()=>{
    const points:THREE.Vector3[]=[];
    for(let i=0;i<=100;i++){const t=i/100,a=t*Math.PI*12;points.push(new THREE.Vector3(Math.cos(a)*part.size[0]*.42,(t-.5)*part.size[1],Math.sin(a)*part.size[2]*.42));}
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),120,.018,7,false);
  },[part.size]);
  return <mesh geometry={geometry} position={position} onClick={onClick}><meshStandardMaterial color={selected?'#ffce61':part.color} metalness={.72} roughness={.28}/></mesh>;
}
function PartMesh({part,position,selected,onClick}:any) {
  const common={position,onClick,castShadow:true,receiveShadow:true};
  const importedGeometry=useMemo(()=>{
    if(part.shape!=='mesh'||!part.geometryData)return null;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(part.geometryData.positions,3));
    if(part.geometryData.indices)geometry.setIndex(part.geometryData.indices);
    if(part.geometryData.normals)geometry.setAttribute('normal',new THREE.Float32BufferAttribute(part.geometryData.normals,3));
    else geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  },[part.shape,part.geometryData]);
  if(part.shape==='mesh'&&importedGeometry)return <mesh {...common} geometry={importedGeometry}><meshStandardMaterial color={selected?'#ffce61':part.color} metalness={.28} roughness={.58} side={THREE.DoubleSide}/></mesh>;
  if(part.shape==='helix')return <Helix part={part} position={position} selected={selected} onClick={onClick}/>;
  return <mesh {...common}>
    {part.shape==='box'?<boxGeometry args={part.size as [number,number,number]}/>:part.shape==='sphere'?<sphereGeometry args={[part.size[0]/2,24,16]}/>:part.shape==='cone'?<coneGeometry args={[part.size[0]/2,part.size[1],24]}/>:part.shape==='torus'?<torusGeometry args={[part.size[0]/2,part.size[1]/2,12,32]}/>:<cylinderGeometry args={[part.size[0]/2,part.size[2]/2,part.size[1],32]}/>}
    <meshStandardMaterial color={selected?'#ffce61':part.color} metalness={part.material?.includes('steel') ? .72 : .22} roughness={.34} transparent={part.id==='barrel'} opacity={part.id==='barrel'?.42:1}/>
  </mesh>;
}
function App(){
  const [history,setHistory]=useState<any[][]>([[...pen]]);
  const [selected,setSelected]=useState('barrel');
  const [prompt,setPrompt]=useState('');
  const [status,setStatus]=useState('Engineering workspace ready. Dimensions and costing are illustrative until calibrated against verified CAD.');
  const [explode,setExplode]=useState(0);
  const [panel,setPanel]=useState<'inspector'|'bom'|'checks'>('inspector');
  const [measureFrom,setMeasureFrom]=useState<string|null>(null);
  const [measurement,setMeasurement]=useState<number|null>(null);
  const [variantA,setVariantA]=useState<any>(null);
  const [variantB,setVariantB]=useState<any>(null);
  const [showSteps,setShowSteps]=useState(false);
  const [step,setStep]=useState(0);
  const [mode,setMode]=useState<'rnd'|'reality'>('rnd');
  const [fileInputKey,setFileInputKey]=useState(0);
  const [modelFileInputKey,setModelFileInputKey]=useState(0);
  const [modelUnits,setModelUnits]=useState('mm');
  const [modelImportMode,setModelImportMode]=useState<'replace'|'add'>('replace');
  const parts=history[history.length-1];
  const current=parts.find(p=>p.id===selected)||null;
  const bom=useMemo(()=>billOfMaterials(parts),[parts]);
  const totals=useMemo(()=>({mass:bom.reduce((s:number,p:any)=>s+(p.massG??0),0),cost:bom.reduce((s:number,p:any)=>s+(p.materialCost??0),0)}),[bom]);
  const visibleExplosion=showSteps?Math.min(1,step/Math.max(parts.length,1)):explode/100;
  function commit(next:any[],message:string){validateParts(next);setHistory(h=>[...h,next]);setStatus(message);}
  function updateSelected(patch:Record<string,any>){if(selected)commit(applyEdit(parts,{type:'update',id:selected,patch}),'Part properties updated. Change is undoable.');}
  function addPart(){try{const p=makePartFromPrompt(prompt,parts);commit(applyEdit(parts,{type:'add',part:p}),`${p.label} added from the local component library. No hosted AI call was made.`);setSelected(p.id);setPrompt('');setPanel('inspector');}catch(e){setStatus((e as Error).message);}}
  function selectPart(id:string){
    if(measureFrom&&id!==measureFrom){const a=parts.find(p=>p.id===measureFrom),b=parts.find(p=>p.id===id);if(a&&b)setMeasurement(Math.hypot(...a.position.map((v:number,i:number)=>(v-b.position[i])*50)));setMeasureFrom(null);setStatus('Centre-to-centre estimate recorded. This is not a surface measurement.');}
    setSelected(id);
  }
  function saveVariant(which:'A'|'B'){const snapshot={parts:structuredClone(parts),mass:bom.every((p:any)=>p.massG!==null)?totals.mass:null,cost:bom.every((p:any)=>p.materialCost!==null)?totals.cost:null};if(which==='A'){setVariantA(snapshot);setVariantB(null);setStatus('Variant A saved. Make a design change, then save Variant B.');}else{setVariantB(snapshot);setStatus('Variant B saved. Compare the estimated mass and material cost below.');}}
  function download(name:string,content:string,type:string){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
  function exportScene(){download('holo-studio-scene.json',JSON.stringify({schemaVersion:2,units:{name:'scene-unit',millimetresPerUnit:50,calibration:'demo default; imported files retain source-unit provenance'},parts},null,2),'application/json');}
  function exportCsv(){const rows:(string|number)[][]=[['Part','X mm','Y mm','Z mm','Mass g (estimate)','Material','Material cost (estimate)'],...bom.map((p:any)=>[p.label,...p.dimensionsMm.map((n:number)=>n.toFixed(1)),p.massG===null?'':p.massG.toFixed(2),p.material,p.materialCost===null?'':p.materialCost.toFixed(2)])];download('holo-studio-bom.csv',rows.map((r:(string|number)[])=>r.map((v:string|number)=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n'),'text/csv');}
  async function importScene(file?:File){if(!file)return;try{const data=JSON.parse(await file.text());if(data.schemaVersion!==undefined&&![1,2].includes(data.schemaVersion))throw new Error('Unsupported scene schema version.');const imported=Array.isArray(data)?data:data.parts;validateParts(imported);commit(imported,`Imported ${imported.length} scene parts from ${file.name}.`);setSelected(imported[0].id);setFileInputKey(k=>k+1);}catch(e){setStatus(`Import rejected: ${(e as Error).message}`);}}
  async function importModel(file?:File){
    if(!file)return;
    try{
      const imported=await parseEngineeringFile(file,modelUnits);
      let next=imported;
      if(modelImportMode==='add'){
        const right=Math.max(...parts.map((p:any)=>p.position[0]+p.size[0]/2));
        const left=Math.min(...imported.map((p:any)=>p.position[0]-p.size[0]/2));
        const shift=right+1-left;
        const prefix='import-'+Date.now().toString(36);
        next=[...parts,...imported.map((p:any)=>({...p,id:prefix+'-'+p.id,position:[p.position[0]+shift,p.position[1],p.position[2]],notes:p.notes+' Added as a separate assembly.'}))];
      }
      commit(next,'Imported '+imported.length+' mesh component(s) from '+file.name+'. Source units: '+(file.name.toLowerCase().endsWith('.glb')?'metres (glTF)':modelUnits)+'. Mesh hierarchy and source provenance retained; volume/mass/cost are not inferred.');
      setSelected(next[modelImportMode==='replace'?0:parts.length].id);
      setPanel('inspector');setExplode(0);setShowSteps(false);setModelFileInputKey(k=>k+1);
    }catch(e){setStatus('Model import rejected: '+(e as Error).message);setModelFileInputKey(k=>k+1);}
  }
  const extents=useMemo(()=>{const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];parts.forEach(p=>p.position.forEach((v:number,i:number)=>{lo[i]=Math.min(lo[i],v-p.size[i]/2);hi[i]=Math.max(hi[i],v+p.size[i]/2);}));return hi.map((v,i)=>(v-lo[i])*50);},[parts]);
  const thinParts=bom.filter((p:any)=>Math.min(...p.dimensionsMm)<1);
  return <main className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">H</div><div><h1>HOLO STUDIO</h1><span>AI-assisted engineering workspace</span></div></div><div className="mode-switch"><button className={mode==='rnd'?'active':''} onClick={()=>setMode('rnd')}>R&amp;D WORKSPACE</button><button className={mode==='reality'?'active':''} onClick={()=>{setMode('reality');setStatus('Real-estate walkthrough prototype is a migration target. See the Reality Studio notes in the product roadmap.');}}>REALITY STUDIO</button></div><div className="top-status"><i/> LOCAL WORKSPACE</div></header>
    {mode==='reality'?<section className="reality-notice"><div className="eyebrow">SECOND PRODUCT TRACK</div><h2>Holo Reality</h2><p>The earlier prototype explored furnished apartment scenes, room checks, flooring changes, first-person walkthroughs, blueprint-to-plan experiments and glasses-style split view. These capabilities remain in scope and will be migrated as a separate product surface after the manufacturing workbench foundation.</p><button onClick={()=>setMode('rnd')}>Return to R&amp;D workspace</button></section>:<>
      <div className="workspace-heading"><div><div className="eyebrow">MANUFACTURING · PRODUCT DEVELOPMENT</div><h2>Assembly intelligence</h2><p>Inspect, refine and document a multi-part concept before handing it to specialist CAD, simulation and costing tools.</p></div><div className="heading-actions"><button className="ghost" onClick={()=>setHistory(h=>h.length>1?h.slice(0,-1):h)} disabled={history.length<2}>↶ Undo</button><button className="ghost" onClick={()=>{setHistory([[...pen]]);setSelected('barrel');setExplode(0);setStatus('Demo assembly reset.');}}>Reset demo</button><button className="primary" onClick={exportScene}>Export scene ↗</button></div></div>
      <section className="workspace-grid">
        <aside className="left-panel"><div className="panel-title"><span>01 / ASSEMBLY</span><b>{parts.length} PARTS</b></div><div className="part-list">{parts.map((p,i)=><button key={p.id} className={`part-row ${selected===p.id?'selected':''}`} onClick={()=>selectPart(p.id)}><span className="part-index">{String(i+1).padStart(2,'0')}</span><span className="part-swatch" style={{background:p.color}}/><span className="part-name">{p.label||p.id}<small>{p.material||'Unspecified material'}</small></span><span className="chevron">›</span></button>)}</div>
          <div className="add-part"><label htmlFor="part-prompt">REFINE THE CONCEPT</label><textarea id="part-prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Add a compression spring, pocket clip, clicker…" rows={3}/><button className="primary full" onClick={addPart} disabled={!prompt.trim()}>＋ Add component</button><small>Local component library · hosted generative AI is not connected yet.</small></div>
          <div className="panel-foot"><button onClick={()=>{setMeasureFrom(selected||null);setMeasurement(null);setStatus('Select another part to estimate centre-to-centre distance from the current selection.');}}>⌖ Measure between parts</button>{measurement!==null&&<strong>{measurement.toFixed(1)} mm <small>centre distance</small></strong>}</div>
        </aside>
        <section className="viewport-panel"><div className="viewport-top"><div><span className="live-dot"/> LIVE MODEL VIEW</div><div className="view-tools"><span>ORTHOGRAPHIC PREVIEW</span><button onClick={()=>{setShowSteps(v=>!v);setStep(0);}}>{showSteps?'Exit steps':'Assembly steps'}</button><button onClick={()=>setExplode(v=>v===100?0:100)}>{explode===100?'Assemble':'Explode'}</button></div></div>
          <div className="canvas-wrap"><Canvas camera={{position:[Math.max(3.7,Math.max(...extents)/50*1.7),Math.max(2.4,Math.max(...extents)/50*1.1),Math.max(6.4,Math.max(...extents)/50*2.2)],fov:38}} shadows onPointerMissed={()=>setSelected('')}><CameraControls/><color attach="background" args={['#09131d']}/><ambientLight intensity={.72}/><directionalLight position={[4,6,5]} intensity={2.2} castShadow/><pointLight position={[-4,1,-3]} intensity={1} color="#1a8db7"/><gridHelper args={[12,24,'#21445a','#132a3a']} position={[0,-2.2,0]}/><axesHelper args={[.8]}/>{parts.map((p,i)=><PartMesh key={p.id} part={p} position={explodedPosition(p,i,parts.length,visibleExplosion>0,visibleExplosion) as [number,number,number]} selected={selected===p.id} onClick={(e:any)=>{e.stopPropagation();selectPart(p.id);}}/>)}</Canvas><div className="canvas-hint">DRAG TO ORBIT · SELECT A PART TO INSPECT</div><div className="model-label"><b>{current?.label||'Assembly'}</b><span>{current?.material||'Multi-material concept'}</span></div></div>
          <div className="explode-control"><div><span>EXPLODED VIEW</span><b>{Math.round(showSteps?visibleExplosion*100:explode)}%</b></div><input aria-label="Exploded view amount" type="range" min="0" max="100" value={showSteps?Math.round(visibleExplosion*100):explode} onChange={e=>{setShowSteps(false);setExplode(Number(e.target.value));}}/></div>
          {showSteps&&<div className="step-control"><button onClick={()=>setStep(s=>Math.max(0,s-1))}>← Previous</button><span>STEP {Math.min(step+1,parts.length)} / {parts.length}</span><button onClick={()=>setStep(s=>Math.min(parts.length,s+1))}>Next →</button></div>}
          <div className="metrics-strip"><div><small>COMPONENTS</small><b>{parts.length}</b></div><div><small>KNOWN EST. MASS</small><b>{bom.every((p:any)=>p.massG!==null)?totals.mass.toFixed(1):'—'} <em>g</em></b></div><div><small>KNOWN MATERIAL</small><b>{bom.every((p:any)=>p.materialCost!==null)?'₹'+totals.cost.toFixed(2):'—'}</b></div><div><small>SCENE SCALE</small><b>50 <em>mm / unit</em></b></div></div>
        </section>
        <aside className="right-panel"><div className="tabs"><button className={panel==='inspector'?'active':''} onClick={()=>setPanel('inspector')}>INSPECTOR</button><button className={panel==='bom'?'active':''} onClick={()=>setPanel('bom')}>BOM</button><button className={panel==='checks'?'active':''} onClick={()=>setPanel('checks')}>CHECKS</button></div>
          {panel==='inspector'&&<div className="inspector-content">{current?<><div className="selected-part"><span className="part-swatch large" style={{background:current.color}}/><div><small>SELECTED COMPONENT</small><h3>{current.label||current.id}</h3><span>{current.id}</span></div></div>{current.sourceFormat&&<div className="source-meta"><small>IMPORTED SOURCE</small><span>{current.sourceName} · {String(current.sourceFormat).toUpperCase()} · {current.sourceUnits}</span>{current.assemblyPath?.length>0&&<><small>ASSEMBLY PATH</small><span>{current.assemblyPath.join(' / ')}</span></>}</div>}<label>Component name<input value={current.label||''} onChange={e=>updateSelected({label:e.target.value})}/></label><label>Material<input value={current.material||''} onChange={e=>updateSelected({material:e.target.value})}/></label><div className="field-label">DIMENSIONS · SCENE UNITS</div><div className="triple-input">{['X','Y','Z'].map((axis,i)=><label key={axis}>{axis}<input type="number" min=".01" step=".01" value={current.size[i]} onChange={e=>updateSelected({size:current.size.map((v:number,j:number)=>j===i?Math.max(.01,Number(e.target.value)):v)})}/></label>)}</div><label>Engineering notes<textarea rows={3} value={current.notes||''} onChange={e=>updateSelected({notes:e.target.value})} placeholder="Add review notes…"/></label><div className="inspector-estimate"><div><small>EST. MASS</small><b>{bom.find((p:any)=>p.id===current.id)?.massG===null?'—':(bom.find((p:any)=>p.id===current.id)?.massG??0).toFixed(2)+' g'}</b></div><div><small>EST. MATERIAL COST</small><b>{bom.find((p:any)=>p.id===current.id)?.materialCost===null?'—':'₹'+(bom.find((p:any)=>p.id===current.id)?.materialCost??0).toFixed(2)}</b></div></div><button className="danger-ghost" onClick={()=>{if(parts.length<=1)return;commit(applyEdit(parts,{type:'remove',id:selected}),`${current.label} removed. Undo is available.`);setSelected(parts.find(p=>p.id!==selected)?.id||'');}}>Remove component</button></>:<p className="empty-state">Select a component to inspect its properties.</p>}</div>}
          {panel==='bom'&&<div className="bom-content"><div className="panel-title"><span>ESTIMATED BILL OF MATERIALS</span></div>{bom.map((p:any)=><div className="bom-row" key={p.id}><b>{p.label}</b><span>{p.massG===null?'—':p.massG.toFixed(1)+' g'}</span><small>{p.dimensionsMm.map((n:number)=>n.toFixed(1)).join(' × ')} mm · {p.massG===null?'mass/cost unavailable':p.massG.toFixed(1)+' g · ₹'+p.materialCost.toFixed(2)}</small></div>)}<div className="bom-total"><span>{bom.every((p:any)=>p.massG!==null)?'Total estimate':'Known primitive subset only'}</span><b>{bom.every((p:any)=>p.massG!==null)?totals.mass.toFixed(1)+' g · ₹'+totals.cost.toFixed(2):'Imported mesh totals unavailable'}</b></div><button className="primary full" onClick={exportCsv}>Export BOM CSV</button><p className="fine-print">Primitive demo parts use rough volume estimates. Imported triangle meshes show bounding dimensions only; volume, mass and cost are deliberately left blank until a validated solid-volume method and material assignment exist.</p></div>}
          {panel==='checks'&&<div className="checks-content"><div className="panel-title"><span>PROTOTYPE SCREENING</span></div><div className="check-card"><span className="check-icon">▦</span><div><b>3D printer envelope</b><p>{extents.map((n:number)=>n.toFixed(1)).join(' × ')} mm estimated bounding box.</p><small>{extents[0]<=220&&extents[1]<=250&&extents[2]<=220?'Fits a nominal 220 × 220 × 250 mm envelope.':'Exceeds the nominal 220 × 220 × 250 mm envelope.'}</small></div></div><div className="check-card"><span className="check-icon">⌁</span><div><b>Thin feature scan</b><p>{thinParts.length?thinParts.length+' part(s) below 1 mm minimum dimension.':'No part below 1 mm in the current estimates.'}</p><small>{thinParts.length?thinParts.map((p:any)=>p.label).join(', '):'This is only a bounding-dimension check.'}</small></div></div><div className="warning-card"><b>Not a manufacturability validation</b><p>These checks use approximate primitive bounds. They do not verify wall thickness, tolerances, holes, clearances, material process limits or structural performance.</p></div></div>}
          <div className="variant-box"><div className="panel-title"><span>DESIGN VARIANTS</span></div><div className="variant-actions"><button onClick={()=>saveVariant('A')}>Save A</button><button onClick={()=>saveVariant('B')} disabled={!variantA}>Save B</button></div>{variantA&&<div className="variant-line"><span>A</span><b>{variantA.mass===null?'—':variantA.mass.toFixed(1)+' g'}</b><small>{variantA.cost===null?'—':'₹'+variantA.cost.toFixed(2)}</small></div>}{variantB&&<div className="variant-line"><span>B</span><b>{variantB.mass===null?'—':variantB.mass.toFixed(1)+' g'}</b><small>{variantB.cost===null?'—':'₹'+variantB.cost.toFixed(2)}</small></div>}{variantA&&variantB&&<p className="delta">{variantA.mass===null||variantB.mass===null||variantA.cost===null||variantB.cost===null?'Comparison unavailable: imported mesh volume is unknown.':`Δ ${(variantB.mass-variantA.mass).toFixed(1)} g · Δ ₹${(variantB.cost-variantA.cost).toFixed(2)}`}</p>}</div>
        </aside>
      </section>
      <div className="bottom-bar"><div className="bottom-tools"><label className="file-button">＋ Import scene JSON<input key={fileInputKey} type="file" accept=".json,application/json" onChange={e=>importScene(e.target.files?.[0])}/></label>
        <label className="file-button">＋ Import STL / OBJ / GLB<input key={modelFileInputKey} type="file" accept=".stl,.obj,.glb,model/stl,model/obj,model/gltf-binary" onChange={e=>importModel(e.target.files?.[0])}/></label>
        <select aria-label="Model import mode" value={modelImportMode} onChange={e=>setModelImportMode(e.target.value as 'replace'|'add')}><option value="replace">Replace assembly</option><option value="add">Add beside current</option></select>
        <select aria-label="STL and OBJ source units" value={modelUnits} onChange={e=>setModelUnits(e.target.value)}><option value="mm">STL/OBJ: mm</option><option value="cm">STL/OBJ: cm</option><option value="m">STL/OBJ: m</option><option value="in">STL/OBJ: inches</option></select><button onClick={()=>{setShowSteps(true);setStep(0);}}>▶ Assembly sequence</button><button onClick={()=>{setMeasureFrom(selected||null);setMeasurement(null);setStatus('Now select another part to measure centre-to-centre distance.');}}>⌖ Measure</button></div><div className="status-message"><span className="status-dot"/>{status}</div></div>
      <footer><span>HOLO STUDIO · ENGINEERING PREVIEW</span><span>STEP/CAD-kernel support, hosted AI and live camera tracking are not yet connected. Imported mesh BOM values remain unknown.</span></footer>
    </>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
