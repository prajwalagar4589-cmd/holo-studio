const part = (id, label, shape, size, position, color, material, density, costPerCm3, explode, notes = '') => ({ id, label, shape, size, position, color, material, density, costPerCm3, explode, notes });

export const pen = [
  part('barrel','Outer barrel','cylinder',[.30,2.80,.30],[0,.02,0],'#2678a8','ABS plastic',1.04,.18,[0,1.2,0],'Main structural shell.'),
  part('grip','Grip sleeve','cylinder',[.34,.72,.34],[0,-.62,0],'#173f59','TPU rubber',1.20,.42,[-.5,-.25,0],'Textured grip zone; surface texture is not modelled yet.'),
  part('cap','Top cap','cylinder',[.29,.38,.29],[0,1.61,0],'#3b9ac8','ABS plastic',1.04,.18,[0,.9,0],'Removable top cap.'),
  part('clicker','Click button','cylinder',[.14,.22,.14],[0,1.91,0],'#d8a94c','POM plastic',1.41,.32,[.55,1.35,0],'Button travel and ratchet geometry are illustrative.'),
  part('clip','Pocket clip','box',[.075,1.10,.12],[.19,1.03,0],'#b9c7d0','Stainless steel',7.90,1.80,[.75,.75,0],'Spring clip geometry simplified to a plate.'),
  part('refill','Ink refill','cylinder',[.075,2.30,.075],[0,-.08,0],'#d9e8ef','Polypropylene',.90,.16,[-.9,0,0],'Inner refill tube.'),
  part('reservoir','Ink reservoir','cylinder',[.055,1.62,.055],[0,-.17,0],'#75b9d4','Polypropylene',.90,.16,[.9,-.05,0],'Ink reservoir represented as a solid tube.'),
  part('spring','Return spring','helix',[.19,.42,.19],[0,1.23,0],'#e8bd68','Spring steel',7.85,1.55,[0,.55,.5],'Coil is a visual approximation, not a spring specification.'),
  part('tip','Writing tip','cone',[.13,.36,.13],[0,-1.62,0],'#aab8c2','Stainless steel',7.90,1.80,[0,-1.1,0],'Tip geometry is illustrative.')
];

export function validateParts(parts) {
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > 1000) throw new Error('A scene must contain 1–1000 parts');
  const ids = new Set();
  for (const p of parts) {
    if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id)) throw new Error('Invalid or duplicate part ID');
    ids.add(p.id);
    for (const key of ['size','position']) if (!Array.isArray(p[key]) || p[key].length !== 3 || !p[key].every(Number.isFinite)) throw new Error(`Invalid ${key} for ${p.id}`);
    if (p.size.some(n => n <= 0) || p.size.some(n => n > 2000)) throw new Error('Part dimensions must be positive and bounded');
    if (p.shape === 'mesh') {
      const g=p.geometryData;
      if (!g || !Array.isArray(g.positions) || g.positions.length < 9 || g.positions.length > 3_000_000 || g.positions.length % 3 !== 0 || !g.positions.every(Number.isFinite)) throw new Error(`Invalid mesh positions for ${p.id}`);
      if (g.indices !== null && g.indices !== undefined && (!Array.isArray(g.indices) || g.indices.length % 3 !== 0 || !g.indices.every(n=>Number.isInteger(n)&&n>=0&&n<g.positions.length/3))) throw new Error(`Invalid mesh indices for ${p.id}`);
      if (g.normals && (!Array.isArray(g.normals) || g.normals.length !== g.positions.length || !g.normals.every(Number.isFinite))) throw new Error(`Invalid mesh normals for ${p.id}`);
      if (p.assemblyPath && (!Array.isArray(p.assemblyPath) || p.assemblyPath.some(v=>typeof v!=='string'))) throw new Error(`Invalid assembly path for ${p.id}`);
    }
    if (typeof p.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Invalid part colour');
    if (p.explode && (!Array.isArray(p.explode) || p.explode.length !== 3 || !p.explode.every(Number.isFinite))) throw new Error('Invalid explode vector');
  }
  return parts;
}

export function applyEdit(parts, edit) {
  validateParts(parts);
  const next = structuredClone(parts);
  if (edit?.type === 'add') next.push(structuredClone(edit.part));
  else if (edit?.type === 'move') {
    const target = next.find(p => p.id === edit.id);
    if (!target) throw new Error('Unknown part');
    target.position = structuredClone(edit.position);
  } else if (edit?.type === 'scale') {
    const target = next.find(p => p.id === edit.id);
    if (!target) throw new Error('Unknown part');
    target.size = target.size.map(n => n * edit.factor);
  } else if (edit?.type === 'remove') {
    const index = next.findIndex(p => p.id === edit.id);
    if (index < 0) throw new Error('Unknown part');
    next.splice(index,1);
  } else if (edit?.type === 'update') {
    const target = next.find(p => p.id === edit.id);
    if (!target) throw new Error('Unknown part');
    Object.assign(target,structuredClone(edit.patch));
  } else throw new Error('Unsupported edit');
  return validateParts(next);
}

export function explodedPosition(part,index,count,exploded,amount=1) {
  const vector = part.explode || [0,((count-1)/2-index)*.85,0];
  return part.position.map((n,axis)=>n+(exploded?vector[axis]*amount:0));
}

export function partVolume(part) {
  const [w,h,d]=part.size;
  if(part.shape==='box') return w*h*d;
  if(part.shape==='sphere') return (4/3)*Math.PI*Math.pow(w/2,3);
  if(part.shape==='cone') return Math.PI*Math.pow(w/2,2)*h/3;
  if(part.shape==='torus') return 2*Math.PI*Math.PI*(w/2)*Math.pow(d/2,2);
  if(part.shape==='helix') {
    const turns=6, coilRadius=(w+d)*.21, wireRadius=.018;
    const wireLength=turns*Math.sqrt(Math.pow(2*Math.PI*coilRadius,2)+Math.pow(h/turns,2));
    return Math.PI*wireRadius*wireRadius*wireLength;
  }
  const top=w/2,bottom=d/2;
  return Math.PI*h*(top*top+top*bottom+bottom*bottom)/3;
}

// 50 mm per scene unit is the current demo calibration (not a measured pen dimension).
export function billOfMaterials(parts,mmPerUnit=50) {
  return parts.map(p=>{
    const dimensionsMm=p.size.map(n=>n*mmPerUnit);
    const volumeCm3=p.shape==='mesh'?null:partVolume(p)*Math.pow(mmPerUnit,3)/1000;
    const massG=volumeCm3===null?null:volumeCm3*(p.density||1);
    const materialCost=volumeCm3===null?null:volumeCm3*(p.costPerCm3||0);
    return {id:p.id,label:p.label||p.id,dimensionsMm,volumeCm3,massG,material:p.material||'Unspecified',materialCost,notes:p.notes||''};
  });
}

export function makePartFromPrompt(prompt,existingParts) {
  const q=String(prompt||'').trim().toLowerCase();
  if(!q) throw new Error('Describe the component you want to add.');
  const templates=[
    ['spring','Compression spring','helix',[.18,.42,.18],'#e8bd68','Spring steel',7.85,1.55],
    ['clicker','Click button','cylinder',[.14,.22,.14],'#d8a94c','POM plastic',1.41,.32],
    ['clip','Pocket clip','box',[.075,1.10,.12],'#b9c7d0','Stainless steel',7.90,1.80],
    ['grip','Grip sleeve','cylinder',[.34,.72,.34],'#173f59','TPU rubber',1.20,.42],
    ['button','Auxiliary button','cylinder',[.16,.12,.16],'#d8a94c','POM plastic',1.41,.32],
    ['washer','Washer','torus',[.24,.08,.24],'#aab8c2','Stainless steel',7.90,1.80],
    ['housing','Auxiliary housing','box',[.35,.45,.28],'#2678a8','ABS plastic',1.04,.18]
  ];
  const t=templates.find(([key])=>q.includes(key)||(key==='housing'&&q.includes('case')));
  if(!t) throw new Error('Local component library supports spring, clicker, clip, grip, button, washer and housing. Hosted AI generation is not connected yet.');
  const [key,label,shape,size,color,material,density,costPerCm3]=t;
  let n=1;while(existingParts.some(p=>p.id===`${key}-${n}`))n++;
  const y=key==='spring'?1.23:key==='clicker'||key==='button'?1.91:key==='clip'?1.03:key==='grip'?-.62:0;
  return {id:`${key}-${n}`,label:`${label} ${n}`,shape,size:[...size],position:[key==='clip'?.2:0,y,key==='washer'?.2:0],color,material,density,costPerCm3,explode:[.65,.4,0],notes:`Added from local component library in response to: ${prompt}`};
}
