// Original exosuit "Kestrel". Parts follow the scene schema (id, size, position, color)
// plus shape, joint, and optional profile/arc. Positions are local to the joint.
const ivory='#d9d6cb', teal='#12606b', steel='#343c45', copper='#b8733f', glow='#7dffd4';
export const joints = [
  ['pelvis', null, [0,0,0]], ['chest','pelvis',[0,.45,0]], ['head','chest',[0,1.38,0]],
  ...[['L',-1],['R',1]].flatMap(([n,s]) => [
    [`shoulder${n}`,'chest',[s*.83,.94,0]], [`elbow${n}`,`shoulder${n}`,[s*.08,-.9,0]],
    [`hip${n}`,'pelvis',[s*.29,-.18,0]], [`knee${n}`,`hip${n}`,[s*.04,-1.14,0]]])
];
export const parts = [];
const add=(id,joint,shape,size,position,color,extra={})=>parts.push({id,joint,shape,size,position,color,...extra});
const front=[-1.25,2.5], back=[1.95,2.4];
// torso
add('waist-core','pelvis','shell',[.6,.55,.42],[0,.22,0],steel,{profile:[1,.82,.95]});
add('pelvis-plate','pelvis','shell',[.86,.38,.58],[0,-.08,0],teal,{profile:[.55,.95,.9]});
[0,1,2].forEach(i=>add(`ab-plate-${i+1}`,'pelvis','shell',[.66+i*.04,.13,.52],[0,.14+i*.15,.01],ivory,{profile:[.93,1,.96],arc:front}));
add('rib-frame','chest','shell',[1.02,.9,.6],[0,.5,0],steel,{profile:[.66,.86,1,.82]});
for (const [n,s] of [['L',-1],['R',1]]) {
  add(`pectoral-${n}`,'chest','box',[.55,.42,.2],[s*.29,.72,.27],ivory,{tilt:[-.08,s*.25,s*.12]});
  add(`flank-${n}`,'chest','box',[.2,.48,.42],[s*.43,.3,.04],teal,{tilt:[0,0,-s*.2]});
  add(`vent-${n}`,'chest','box',[.3,.035,.04],[s*.24,.48,.38],glow,{tilt:[0,s*.2,s*.35]});
}
add('sternum-keel','chest','box',[.1,.66,.12],[0,.52,.35],copper);
add('back-plate','chest','shell',[1.1,.82,.72],[0,.56,-.01],teal,{profile:[.7,.95,1,.8],arc:back});
for (const [n,s] of [['L',-1],['R',1]]) add(`thruster-${n}`,'chest','shell',[.24,.6,.22],[s*.25,.55,-.44],steel,{profile:[1,.75,.9,.45]});
add('collar','chest','shell',[.66,.18,.5],[0,1.03,0],copper,{profile:[1,.82,.65]});
// helmet
add('neck','head','shell',[.23,.3,.23],[0,-.22,0],steel,{profile:[1,.85,1]});
add('helmet-dome','head','shell',[.52,.62,.6],[0,.14,0],ivory,{profile:[.5,.82,1,.98,.82,.5,.04]});
add('visor-band','head','shell',[.545,.1,.625],[0,.17,.004],glow,{profile:[1,1.015,1],arc:[-1.15,2.3]});
add('crest-ridge','head','box',[.07,.09,.46],[0,.44,-.02],teal);
add('chin-guard','head','box',[.26,.13,.14],[0,-.08,.23],teal,{tilt:[.2,0,0]});
for (const [n,s] of [['L',-1],['R',1]]) {
  add(`comms-fin-${n}`,'head','box',[.05,.3,.18],[s*.28,.2,-.06],copper,{tilt:[-.35,0,0]});
  // arms
  const S=`shoulder${n}`, E=`elbow${n}`, H=`hip${n}`, K=`knee${n}`;
  add(`shoulder-joint-${n}`,S,'ball',[.3,.3,.3],[0,0,0],steel);
  add(`pauldron-${n}`,S,'shell',[.56,.44,.6],[s*.07,.03,0],teal,{profile:[1,.98,.82,.52,.06]});
  add(`bicep-core-${n}`,S,'shell',[.22,.7,.22],[s*.05,-.45,0],steel,{profile:[.8,1,.9]});
  add(`bicep-plate-${n}`,S,'shell',[.34,.52,.36],[s*.05,-.46,0],ivory,{profile:[.72,1,.93,.8],arc:front});
  add(`elbow-hinge-${n}`,E,'hinge',[.3,.19,.19],[0,0,0],copper);
  add(`forearm-${n}`,E,'shell',[.36,.68,.38],[0,-.42,0],ivory,{profile:[.54,.72,1,.95,.65]});
  add(`forearm-guard-${n}`,E,'shell',[.43,.46,.45],[0,-.38,0],teal,{profile:[.7,1,.86],arc:s<0?[-2.6,2.1]:[.5,2.1]});
  add(`wrist-${n}`,E,'hinge',[.18,.11,.11],[0,-.8,0],steel);
  add(`palm-${n}`,E,'box',[.2,.2,.11],[0,-.93,0],teal);
  for (let f=0;f<4;f++) [0,1].forEach(j=>add(`finger-${n}${f+1}-${j+1}`,E,'box',[.04,.095,.055],[(f-1.5)*.052,-1.08-j*.1,j*.018],j?steel:ivory));
  add(`thumb-${n}`,E,'box',[.055,.17,.06],[-s*.14,-.98,.02],ivory,{tilt:[0,0,-s*.5]});
  // legs
  add(`hip-joint-${n}`,H,'ball',[.29,.29,.29],[0,0,0],steel);
  add(`thigh-core-${n}`,H,'shell',[.29,.98,.3],[0,-.56,0],steel,{profile:[.68,.9,1]});
  add(`thigh-front-${n}`,H,'shell',[.45,.82,.47],[0,-.54,.01],ivory,{profile:[.62,.86,1,.94],arc:front});
  add(`thigh-rear-${n}`,H,'shell',[.43,.72,.45],[0,-.54,-.01],teal,{profile:[.65,.92,1,.85],arc:back});
  add(`knee-hinge-${n}`,K,'hinge',[.36,.22,.22],[0,0,0],copper);
  add(`knee-cap-${n}`,K,'ball',[.25,.3,.15],[0,.01,.18],teal);
  add(`shin-${n}`,K,'shell',[.4,.94,.44],[0,-.6,0],ivory,{profile:[.55,.66,.98,1,.72]});
  add(`calf-fin-${n}`,K,'box',[.07,.5,.14],[0,-.54,-.22],copper,{tilt:[.12,0,0]});
  add(`ankle-${n}`,K,'hinge',[.27,.14,.14],[0,-1.12,0],steel);
  add(`boot-${n}`,K,'box',[.36,.23,.62],[0,-1.3,.13],teal);
  add(`sole-${n}`,K,'box',[.39,.08,.66],[0,-1.45,.13],steel);
}

// Aerodynamic pass: lofted surfaces replace the simple solids.
// sections = [y, halfWidth, halfDepth, zCentre], bottom to top; size is a nominal envelope.
const drop=/^(pectoral|flank|rib-frame|back-plate|helmet|visor|crest|chin|comms|forearm-|shin|thigh-front|thigh-rear|boot|sole|calf|pauldron|bicep-plate)/;
for (let i=parts.length-1;i>=0;i--) if (drop.test(parts[i].id)) parts.splice(i,1);
function loft(id,joint,color,sections,arc=[-Math.PI,Math.PI*2],position=[0,0,0],sharp=.85){
  const span=k=>Math.max(...sections.map(s=>s[k]))-Math.min(...sections.map(s=>s[k]));
  add(id,joint,'loft',[2*Math.max(...sections.map(s=>s[1])),span(0),2*Math.max(...sections.map(s=>s[2]))],position,color,{sections,arc,sharp});
}
const L=[-1.62,1.59], R=[.03,1.59], rear=[1.68,2.92];
const torso=[[0,.34,.25,.02],[.3,.42,.3,.03],[.68,.62,.39,.05],[.92,.63,.34,.01],[1.06,.38,.23,-.02]];
loft('chest-left','chest',ivory,torso,L); loft('chest-right','chest',ivory,torso,R);
loft('back-shell','chest',teal,torso,rear);
const skull=[[-.16,.1,.12,.08],[-.02,.2,.25,.05],[.15,.26,.31,.01],[.32,.24,.31,-.04],[.45,.12,.2,-.1],[.49,.01,.03,-.16]];
loft('helmet-shell','head',ivory,skull);
loft('visor-blade','head',glow,[[.12,.262,.322,.018],[.19,.264,.324,.008]],[-1.2,2.4]);
loft('jaw-guard','head',teal,[[-.17,.11,.14,.09],[-.03,.215,.265,.055],[.04,.235,.29,.04]],[-1.5,3]);
for (const [n,s] of [['L',-1],['R',1]]) {
  const S=`shoulder${n}`, E=`elbow${n}`, H=`hip${n}`, K=`knee${n}`;
  loft(`pauldron-${n}`,S,teal,[[-.2,.24,.27,0],[0,.29,.31,-.01],[.16,.21,.25,-.05],[.25,.02,.04,-.12]],undefined,[s*.07,.02,0]);
  loft(`bicep-shell-${n}`,S,ivory,[[-.74,.11,.12,0],[-.45,.17,.19,.01],[-.18,.14,.15,0]],undefined,[s*.05,0,0]);
  loft(`forearm-shell-${n}`,E,ivory,[[-.76,.1,.11,0],[-.45,.19,.2,0],[-.2,.18,.19,-.02],[-.08,.11,.12,0]]);
  loft(`thigh-front-${n}`,H,ivory,[[-.98,.15,.16,.01],[-.6,.22,.23,.03],[-.14,.23,.24,0]],[-1.55,3.1]);
  loft(`thigh-rear-${n}`,H,teal,[[-.98,.15,.16,.01],[-.6,.21,.23,-.01],[-.14,.22,.23,0]],[1.65,2.98]);
  loft(`shin-shell-${n}`,K,ivory,[[-1.08,.12,.13,0],[-.75,.15,.17,-.02],[-.38,.22,.24,-.04],[-.1,.17,.19,.01]]);
  loft(`boot-${n}`,K,teal,[[-1.49,.18,.34,.13],[-1.36,.19,.32,.12],[-1.22,.16,.21,.04],[-1.08,.13,.14,0]],undefined,[0,0,0],.7);
  const fin=(id,joint,pts,position,tilt)=>add(id,joint,'fin',[.03,.5,.3],position,copper,{pts,tilt});
  fin(`helmet-fin-${n}`,'head',[[0,0],[.34,.24],[.3,.3],[-.06,.1]],[s*.25,.12,-.04],[0,0,0]);
  fin(`back-fin-${n}`,'chest',[[0,0],[.6,.5],[.52,.58],[-.05,.34]],[s*.27,.55,-.32],[0,s*.35,0]);
  fin(`forearm-fin-${n}`,E,[[0,-.6],[.16,-.14],[.1,-.1],[-.02,-.3]],[s*.16,0,-.08],[0,s*.5,0]);
  fin(`calf-fin-${n}`,K,[[0,-.85],[.22,-.3],[.15,-.25],[-.02,-.45]],[s*.06,0,-.2],[0,0,0]);
  for (const [j,joint,y] of [['elbow',E,-.02],['knee',K,-.02]])
    add(`${j}-piston-${n}`,joint,'box',[.04,.34,.04],[s*.16,y,-.08],steel,{tilt:[.35,0,0]});
}

// Wearable pass: hollow shells, side bearings outside the limbs, overlapping joint lames.
// Scale: 1 unit = 0.38 m. Fit is visual and has not been engineering-checked.
const solid=/^(waist-core|neck|bicep-core|thigh-core|rear|(shoulder|hip)-joint|(elbow|knee)-hinge|wrist|ankle|palm)/;
for (let i=parts.length-1;i>=0;i--) if (solid.test(parts[i].id)) parts.splice(i,1);
const disc=(id,joint,x,d)=>add(id,joint,'hinge',[.06,d,d],[x,0,0],copper);
for (const [n,s] of [['L',-1],['R',1]]) {
  disc(`shoulder-bearing-${n}`,`shoulder${n}`,s*.3,.24);
  disc(`hip-bearing-${n}`,`hip${n}`,s*.27,.26);
  for (const [j,joint,r] of [['elbow',`elbow${n}`,.17],['knee',`knee${n}`,.22]]) {
    [-1,1].forEach(side=>disc(`${j}-bearing-${side<0?'a':'b'}-${n}`,joint,side*r,r));
    [.25,.5,.75].forEach((follow,i)=>loft(`${j}-lame-${i+1}-${n}`,joint,steel,
      [[-.07,r-.02+i*.006,r-.01+i*.006,0],[.07,r-.02+i*.006,r-.01+i*.006,0]],j==='elbow'?rear:[-1.4,2.8]));
    parts.slice(-3).forEach((p,i)=>p.follow=[.25,.5,.75][i]);
  }
}
// Wearer (about 1.75 m): [joint, radius, straight length, position, scale]
export const wearer=[
  ['head',.18,.1,[0,.1,0],[1,1,1.1]],['head',.085,.22,[0,-.24,0],[1,1,1]],
  ['chest',.28,.46,[0,.55,0],[1.3,1,.85]],['pelvis',.22,.34,[0,.2,0],[1.15,1,.85]],['pelvis',.25,.04,[0,-.1,0],[1.3,.8,.9]],
  ...[['L',-1],['R',1]].flatMap(([n,s])=>[
    [`shoulder${n}`,.095,.68,[s*.04,-.45,0],[1,1,1]],[`elbow${n}`,.075,.6,[0,-.4,0],[1,1,1]],[`elbow${n}`,.065,.12,[0,-.93,0],[1.2,1,.7]],
    [`hip${n}`,.14,.86,[0,-.57,0],[1,1,1]],[`knee${n}`,.1,.92,[0,-.6,0],[1,1,1]],[`knee${n}`,.09,.24,[0,-1.34,.1],[1.2,.8,2]]])
];

// Game pass: load-bearing frame, jet backpack with control flaps, backup battery.
const bar=(id,joint,size,position,color=steel,tilt=[0,0,0])=>add(id,joint,'box',size,position,color,{tilt});
bar('spine-strut','chest',[.09,.95,.08],[0,.45,-.39]);
bar('jet-pack','chest',[.5,.5,.2],[0,.62,-.53],teal);
bar('backup-battery','pelvis',[.34,.2,.14],[0,.05,-.36],copper);
for (const [n,s] of [['L',-1],['R',1]]) {
  loft(`jet-nozzle-${n}`,'chest',steel,[[-.2,.12,.12,0],[.05,.08,.08,0]],undefined,[s*.17,.3,-.57]);
  bar(`jet-glow-${n}`,'chest',[.13,.025,.13],[s*.17,.1,-.57],glow);
  bar(`air-flap-${n}`,'chest',[.2,.42,.03],[s*.4,.6,-.55],ivory,[.15,s*.45,s*.25]);
  bar(`thigh-strut-${n}`,`hip${n}`,[.05,1,.07],[s*.27,-.57,-.03]);
  bar(`shin-strut-${n}`,`knee${n}`,[.05,1.05,.07],[s*.23,-.58,-.04]);
}

// Gap cover pass
const ring=(id,joint,color,y0,y1,rx,rz,pos=[0,0,0])=>loft(id,joint,color,[[y0,rx[0],rz[0],0],[y1,rx[1],rz[1],0]],undefined,pos);
ring('gorget','head',steel,-.37,-.13,[.25,.15],[.22,.15]);
ring('waist-wrap','pelvis',steel,.04,.5,[.36,.35],[.27,.27]);
add('codpiece','pelvis','box',[.3,.34,.16],[0,-.25,.24],teal,{tilt:[.15,0,0]});
add('seat-plate','pelvis','box',[.62,.34,.16],[0,-.18,-.24],teal);
for (const [n,s] of [['L',-1],['R',1]]) {
  add(`shoulder-yoke-${n}`,'chest','hinge',[.34,.32,.36],[s*.66,.92,0],steel);
  add(`elbow-cover-${n}`,`elbow${n}`,'ball',[.27,.34,.29],[0,0,0],teal);
  add(`knee-cover-${n}`,`knee${n}`,'ball',[.38,.42,.4],[0,0,0],teal);
  ring(`wrist-cuff-${n}`,`elbow${n}`,copper,-.9,-.73,[.11,.12],[.09,.12]);
  add(`hand-guard-${n}`,`elbow${n}`,'box',[.22,.24,.15],[0,-.94,0],teal);
  ring(`ankle-ring-${n}`,`knee${n}`,steel,-1.16,-1.02,[.15,.14],[.17,.15]);
  ring(`hip-ring-${n}`,`hip${n}`,steel,-.2,-.02,[.23,.2],[.24,.2]);
}

// Continuous-limb pass: flexing sleeves, split panels, micro-level joint drives.
const old=/^((elbow|knee)-(cover|lame)|(elbow|knee)-bearing-[ab]|(shoulder|hip)-bearing)/;
for (let i=parts.length-1;i>=0;i--) {
  const p=parts[i];
  if (old.test(p.id) && !/bearing-a/.test(p.id)) parts.splice(i,1);
  else if (/^(shin-shell|bicep-shell|forearm-shell)/.test(p.id)) {
    const half=(tag,arc)=>({...p,id:p.id.replace('shell',tag),arc});
    parts.splice(i,1,half('front',[-1.55,3.1]),half('rear',[1.6,3.08]));
  }
}
for (const [n,s] of [['L',-1],['R',1]]) {
  for (const [j,joint,r,h,x] of [['elbow',`elbow${n}`,.172,.23,.22],['knee',`knee${n}`,.222,.25,.27],['shoulder',`shoulder${n}`,0,0,.31],['hip',`hip${n}`,0,0,.29]]) {
    if (h) add(`${j}-flex-sleeve-${n}`,joint,'loft',[2*r,2*h,2*r],[0,0,0],teal,{sharp:.9,arc:[-Math.PI,Math.PI*2],flex:j,half:h,
      sections:[[-h,r*.93,r,0],[0,r*1.04,r*1.1,0],[h,r*.9,r*.96,0]]});
    const asm=`${j}-drive-${n}`;
    const bit=(name,shape,size,order,color,y=0,z=0)=>add(`${asm}-${name}`,joint,shape,size,[s*(x+order*.012),y,z],color,{asm,order});
    bit('stator','torus',[.02,.15,.15],0,steel);
    for (let k=0;k<6;k++) { const a=k*Math.PI/3;
      bit(`winding-${k+1}`,'box',[.025,.03,.03],1,copper,.052*Math.cos(a),.052*Math.sin(a));
      bit(`screw-${k+1}`,'hinge',[.03,.014,.014],7,ivory,.066*Math.cos(a),.066*Math.sin(a)); }
    bit('rotor','torus',[.02,.08,.08],2,copper);
    bit('sun-gear','gear',[.018,.05,.05],3,ivory);
    for (let k=0;k<3;k++) { const a=k*Math.PI*2/3; bit(`planet-gear-${k+1}`,'gear',[.018,.042,.042],3,steel,.047*Math.cos(a),.047*Math.sin(a)); }
    bit('race','torus',[.014,.13,.13],4,steel);
    for (let k=0;k<8;k++) { const a=k*Math.PI/4; bit(`ball-${k+1}`,'ball',[.018,.018,.018],5,ivory,.056*Math.cos(a),.056*Math.sin(a)); }
    bit('cover','hinge',[.012,.16,.16],6,teal);
  }
}

// Glove pass: hollow hands sized around an adult hand, three joints per finger.
for (let i=parts.length-1;i>=0;i--) if (/^(finger|thumb|palm|hand-guard)-/.test(parts[i].id)) parts.splice(i,1);
for (let i=wearer.length-1;i>=0;i--) if (wearer[i][1]===.065) wearer.splice(i,1);
for (const [n,s] of [['L',-1],['R',1]]) {
  const hand=`hand-${n}`;
  joints.push([hand,`elbow${n}`,[0,-.88,0]]);
  const tube=(id,joint,color,len,r0,r1,arc,pos=[0,0,0])=>{
    loft(id,joint,color,[[-len,r1,r1*.95,0],[0,r0,r0*.95,0]],arc,pos,.8);
    parts.at(-1).asm=hand;
  };
  loft(`palm-back-${n}`,hand,teal,[[-.22,.122,.062,0],[-.1,.118,.068,0],[0,.092,.072,0]],[-1.6,3.2]);
  loft(`palm-front-${n}`,hand,steel,[[-.22,.122,.058,0],[-.1,.118,.064,0],[0,.092,.07,0]],[1.62,3.04]);
  parts.slice(-2).forEach(p=>p.asm=hand);
  wearer.push([hand,.055,.08,[0,-.11,0],[1.55,1,.65]]);
  const digit=(name,base,lens,rest)=>{
    let parent=hand;
    lens.forEach((len,k)=>{
      const joint=`${name}-${k+1}`, r=.029-k*.0025;
      joints.push([joint,parent,k?[0,-lens[k-1],0]:base,k?[0,0,0]:rest]);
      tube(`${joint}-shell`,joint,k%2?steel:ivory,len-.012,r,r-.003,undefined,[0,-.006,0]);
      add(`${joint}-knuckle`,joint,'hinge',[r*2.1,.024,.024],[0,0,0],copper,{asm:hand});
      wearer.push([joint,r-.009,len-.02,[0,-len/2,0],[1,1,1]]);
      parent=joint;
    });
  };
  [.9,1,.94,.76].forEach((f,i)=>digit(`finger-${n}${i+1}`,[s*(i-1.5)*.061,-.225,0],[.095*f,.07*f,.058*f],[0,0,0]));
  digit(`thumb-${n}`,[-s*.108,-.07,-.015],[.09,.072],[0,0,-s*.6]);
}
