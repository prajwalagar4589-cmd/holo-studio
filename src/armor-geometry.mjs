import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export function geometry(p){
  const [w,h,d]=p.size;
  if(p.shape==='torus') return new THREE.TorusGeometry(h/2-w/2,w/2,12,40).rotateY(Math.PI/2);
  if(p.shape==='gear'){
    const s=new THREE.Shape();
    for(let i=0;i<48;i++){const a=i*Math.PI/24,r=i%4<2?h/2:h*.38;s[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));}
    return new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:false}).translate(0,0,-w/2).rotateY(Math.PI/2);
  }
  if(p.shape==='box') return new RoundedBoxGeometry(w,h,d,4,Math.min(w,h,d)*.3);
  if(p.shape==='ball') return new THREE.SphereGeometry(.5,32,20).scale(w,h,d);
  if(p.shape==='hinge') return new THREE.CylinderGeometry(h/2,d/2,w,32).rotateZ(Math.PI/2);
  if(p.shape==='fin') return new THREE.ExtrudeGeometry(
    new THREE.Shape(p.pts.map(([back,up])=>new THREE.Vector2(back,up))),
    {depth:.025,bevelSize:.008,bevelThickness:.008}).rotateY(Math.PI/2);
  if(p.shape==='loft'){
    const curve=new THREE.CatmullRomCurve3(p.sections.map((q)=>new THREE.Vector3(q[1],q[0],q[2])));
    const zc=new THREE.SplineCurve(p.sections.map((q,i)=>new THREE.Vector2(i,q[3])));
    const rows=32,cols=48,pos=[],idx=[],pow=(v)=>Math.sign(v)*Math.abs(v)**p.sharp;
    for(let i=0;i<=rows;i++){
      const c=curve.getPoint(i/rows), z=zc.getPoint(i/rows).y;
      for(let j=0;j<=cols;j++){
        const a=p.arc[0]+p.arc[1]*j/cols;
        pos.push(c.x*pow(Math.sin(a)),c.y,z+c.z*pow(Math.cos(a)));
      }
    }
    for(let i=0;i<rows;i++) for(let j=0;j<cols;j++){
      const a=i*(cols+1)+j,b=a+1,c=a+cols+1;
      idx.push(a,b,c,b,c+1,c);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const n=p.profile.length-1;
  const curve=new THREE.SplineCurve(p.profile.map((r,i)=>new THREE.Vector2(r/2,i/n-.5)));
  const [start,len]=p.arc??[0,Math.PI*2];
  return new THREE.LatheGeometry(curve.getPoints(28),48,start,len).scale(w,h,d);
}

// Bends a sleeve smoothly: the top follows the parent limb, the bottom the child.
export function bend(g,half,angle){
  const pos=g.attributes.position, v=new THREE.Vector3(), axis=new THREE.Vector3(1,0,0);
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    const t=THREE.MathUtils.smoothstep((half-v.y)/(2*half),0,1);
    v.applyAxisAngle(axis,(1-t)*angle); pos.setXYZ(i,v.x,v.y,v.z);
  }
  g.computeVertexNormals(); return g;
}
