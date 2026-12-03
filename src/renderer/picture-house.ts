import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Piece-built theatre fittings. Batch the static parts by finish to limit draw calls.
export interface DressOptions { tier?: 'standard' | 'low'; projector?: boolean }

export function dressTheatre(scene: T.Scene, options: DressOptions = {}) {
  const lowTier = options.tier === 'low';
  const withProjector = options.projector !== false;
  const brass = new T.MeshStandardMaterial({color:0xad7843,metalness:.5,roughness:.42});
  const iron = new T.MeshStandardMaterial({color:0x252828,metalness:.38,roughness:.6});
  const lacquer = new T.MeshStandardMaterial({color:0x572929,roughness:.34});
  const velvet = new T.MeshStandardMaterial({color:0x641724,roughness:.96,side:T.DoubleSide});
  const glass = new T.MeshStandardMaterial({color:0xffcc93,emissive:0xff9951,emissiveIntensity:.8});
  const steel = new T.MeshStandardMaterial({color:0x708480,metalness:.4,roughness:.64});
  const batches = new Map<T.Material,T.BufferGeometry[]>();
  function place(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,rx=0,ry=0,rz=0) {
    const transform = new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
    g.applyMatrix4(transform);
    const list = batches.get(m) ?? [];
    list.push(g.index ? g.toNonIndexed() : g);
    if(g.index) g.dispose();
    batches.set(m,list);
  }
  function bar(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number) {
    place(new T.BoxGeometry(w,h,d),m,x,y,z);
  }
  function rod(m:T.Material,x:number,y:number,z:number,r:number,h:number) {
    place(new T.CylinderGeometry(r,r,h,14),m,x,y,z);
  }
  function cable(points:number[][], radius:number, m:T.Material) {
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    place(new T.TubeGeometry(curve,16,radius,7,false),m,0,0,0);
  }
  function poster(title:string, variant:number) {
    const c=document.createElement('canvas'); c.width=256;c.height=410;
    const ctx=c.getContext('2d')!;
    ctx.fillStyle=variant?'#c9b68c':'#162d30';ctx.fillRect(0,0,256,410);
    ctx.save();ctx.beginPath();ctx.rect(12,12,232,286);ctx.clip();
    ctx.fillStyle=variant?'#313d36':'#c15a43';ctx.beginPath();ctx.arc(variant?160:124,128,86,0,Math.PI*2);ctx.fill();
    for(let i=0;i<11;i++) {
      ctx.fillStyle=i%2?'#bda37a':'#242f2d';
      ctx.beginPath();ctx.moveTo(-40+i*23,285);ctx.lineTo(72+i*14,123-i*2);
      ctx.lineTo(94+i*14,124-i*2);ctx.lineTo(-16+i*23,285);ctx.fill();
    }
    ctx.fillStyle=variant?'#6c202b':'#142021';ctx.beginPath();ctx.moveTo(23,319);ctx.lineTo(116,147);ctx.lineTo(142,155);ctx.lineTo(194,319);ctx.fill();
    ctx.beginPath();ctx.arc(129,136,17,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.fillStyle=variant?'#281e1e':'#f4ddad';ctx.textAlign='center';ctx.font='italic bold 32px Georgia';ctx.fillText(title,128,345,226);
    ctx.font='13px monospace';ctx.fillText('THE ORPHEUM',128,379);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    return new T.MeshStandardMaterial({map,roughness:.87});
  }
  const posterMaterials=[poster('Last Showing',0),poster('The Usher',1)];
  for(const side of [-1,1]) {
    // Gathered fabric: taper the middle toward the tieback and vary each pleat.
    const drape=new T.PlaneGeometry(1,1,72,28);
    const p=drape.attributes.position!;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getY(i)+.5;
      const width=.53+.95*Math.pow(Math.abs(v-.32),.75);
      p.setXYZ(i,side*(5.01-u*width),v*3.93+.08+.03*Math.cos(u*45)*(1-v),-.65+.11*Math.cos(u*46)+.08*v);
    }
    drape.computeVertexNormals();place(drape,velvet,0,0,0);
    bar(brass,side*4.75,1.34,-.48,.58,.055,.08);
    for(const y of [.65,.72,2.93,3.0,3.61,3.7]) bar(brass,side*4.3,y,-2.69,2.1,.026,.055);
    for(let j=0;j<4;j++) bar(brass,side*(3.28+j*.059),1.67,-2.63,.026,3.26,.07);
    const px=side*4.04;
    bar(brass,px,1.97,-2.64,.94,1.48,.14);
    bar(posterMaterials[side===1?1:0]!,px,1.97,-2.54,.84,1.37,.03);
    for(const z of [0,2.3,4.6]) {
      const x=side*5.23;
      rod(brass,x,2.3,z,.16,.075);
      place(new T.LatheGeometry([new T.Vector2(.08,0),new T.Vector2(.14,.1),new T.Vector2(.12,.4),new T.Vector2(.065,.49)],16),glass,x,2.33,z);
      for(let i=0;i<3;i++) rod(brass,x,2.45+i*.12,z,.143,.016);
    }
    // Velvet queue ropes with weighted brass stanchions.
    for(const z of [.4,2.1,3.8]){
      const x=side*3.65;
      rod(iron,x,.055,z,.21,.105);rod(brass,x,.53,z,.042,.88);
      place(new T.SphereGeometry(.096,14,9),brass,x,1,z);
      if(z<3) cable([[x,.95,z],[x,.71,z+.85],[x,.95,z+1.7]],.035,velvet);
    }
  }
  for(const x of [-2.38,0,2.38]) {
    for(const dx of [-.78,.78]) bar(brass,x+dx,1.28,-2.5,.032,2.60,.05);
    for(let i=0;i<3;i++) bar(brass,x,2.65+i*.045,-2.55,1.76-i*.12,.023,.07);
  }
  // Upstage fly pipes, flanges and suspension hangers.
  for(let i=0;i<3;i++){
    const x=-4.84+i*.19;
    place(new T.CylinderGeometry(.06,.06,10,12),steel,x,3.51,1.9,Math.PI/2);
    for(const z of [-1.9,.3,2.5,4.7]) place(new T.CylinderGeometry(.087,.087,.07,12),iron,x,3.51,z,Math.PI/2);
  }
  // 35 mm projector on a wheeled stand. Reels rotate around their actual axles.
  const wheels:T.Group[]=[];
  let filmLight:T.Mesh<T.ConeGeometry,T.MeshBasicMaterial>|null=null;
  if(withProjector){
    const projector=new T.Group();projector.position.set(3.72,0,-1.23);scene.add(projector);
    const housing=new T.Mesh(new T.BoxGeometry(.83,.45,.43),iron);housing.position.y=1.12;projector.add(housing);
    for(const dx of [-.31,.31]) for(const dz of [-.15,.15]) bar(steel,3.72+dx,.51,-1.23+dz,.047,1,.047);
    for(const x of [-.30,.30]){
      const wheel=new T.Group();wheel.position.set(x,1.59,.12);projector.add(wheel);wheels.push(wheel);
      wheel.add(new T.Mesh(new T.TorusGeometry(.247,.022,7,32),brass));
      for(let i=0;i<3;i++){const spoke=new T.Mesh(new T.BoxGeometry(.48,.034,.028),brass);spoke.rotation.z=i*Math.PI/3;wheel.add(spoke);}
      const hub=new T.Mesh(new T.CylinderGeometry(.067,.067,.11,12),iron);hub.rotation.x=Math.PI/2;wheel.add(hub);
    }
    for(let i=0;i<6;i++)bar(brass,3.43+i*.068,1.15,-.998,.018,.17,.015);
    place(new T.CylinderGeometry(.11,.14,.28,16),iron,3.25,1.16,-1.21,0,0,Math.PI/2);

    filmLight = new T.Mesh(new T.ConeGeometry(1.04,5.8,20,1,true),
      new T.MeshBasicMaterial({color:0xffdfab,transparent:true,opacity:.035,side:T.DoubleSide,depthWrite:false}));
    filmLight.rotation.z=-Math.PI/2;filmLight.position.set(.32,1.16,-1.21);scene.add(filmLight);
  }
  // The foyer marquee has a stepped pelmet, opal bulbs and two fan-shaped sconces.
  for(let i=0;i<3;i++) bar(brass,0,3.44+i*.05,-2.59,3.72-i*.27,.035,.15);
  const bulbGeometry = new T.SphereGeometry(.045,8,6);
  const bulbs = new T.InstancedMesh(bulbGeometry,glass,24);
  for(let i=0;i<24;i++) bulbs.setMatrixAt(i,new T.Matrix4().makeTranslation(-1.66+i*.145,3.45,-2.47));
  scene.add(bulbs);
  for(const x of [-1.19,1.19]) {
    const holderMat=new T.MeshStandardMaterial({color:0x824425,metalness:.64,roughness:.3});
    rod(holderMat,x,1.65,-2.52,.12,.16);
    place(new T.LatheGeometry([new T.Vector2(.045,0),new T.Vector2(.075,.08),new T.Vector2(.18,.30),new T.Vector2(.18,.35)],12),glass,x,1.73,-2.54);
    for(const tilt of [-.34,0,.34]) place(new T.BoxGeometry(.018,.38,.026),brass,x+tilt*.20,1.89,-2.38,0,0,-tilt);
    if(!lowTier){const light=new T.PointLight(0xffa767,1.2,2.3);light.position.set(x,1.96,-2.18);scene.add(light);}
  }
  // Low raking light lets mouldings cast readable shadows across the plaster.
  if(!lowTier){
    const key=new T.SpotLight(0xffc084,65,16,.96,.58,2);
    key.position.set(-3.05,3.49,1.4);key.target.position.set(.8,1.05,-2.7);
    key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0015;
    key.shadow.normalBias=.018;scene.add(key,key.target);
  }
  const wash=new T.PointLight(0xab5862,6.5,8);wash.position.set(3.75,1.35,-.16);scene.add(wash);

  // Change the actual set between floors. Archive shelves and pipework share their metalwork.
  const sets = new Map<string,T.Group>();
  function batchInto(parent:T.Object3D) {
    for(const [material,geometries] of batches){
      const geometry=mergeGeometries(geometries);
      if(geometry) {const mesh=new T.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);}
      geometries.forEach(g=>g.dispose());
    }
    batches.clear();
  }
  batchInto(scene);
  for(const theme of ['lobby','security','stairwell']){
    const set=new T.Group();sets.set(theme,set);scene.add(set);
    if(theme==='lobby'){
      // Ticket wicket with a scalloped grille and a shallow writing ledge.
      bar(lacquer,-4.06,.65,-1.95,1.26,1.24,.62);
      bar(brass,-4.06,1.32,-1.89,1.42,.07,.8);
      for(const dx of [-.57,-.38,-.19,0,.19,.38,.57]){
        rod(brass,-4.06+dx,1.78,-1.69,.018,.84);
        bar(brass,-4.06+dx,.63,-1.61,.018,.98,.024);
      }
      for(const y of [1.50,2.17]) bar(brass,-4.06,y,-1.69,1.20,.030,.034);
      for(const side of [-1,1]) {
        // Ceiling corbels and carved backplate.
        for(let j=0;j<4;j++) bar(brass,side*(4.66-j*.12),3.52+j*.075,-2.49,.26,.075,.38);
      }
    } else if(theme==='security'){
      for(const x of [-4.0,4.25]){
        for(const y of [.17,.69,1.21,1.73]) {
          bar(steel,x,y,-2.03,1.04,.05,.52);
          for(let i=0;i<3;i++) for(let k=0;k<3;k++){
            rod(i%2?lacquer:iron,x-.31+i*.31,y+.06+k*.085,-2.03,.15,.078);
          }
        }
        for(const dx of [-.50,.50]) bar(iron,x+dx,.91,-1.8,.035,1.86,.035);
      }
    } else {
      for(const x of [-4.0,4.18]){
        for(let i=0;i<3;i++) {
          rod(steel,x+i*.22,1.70,-2.25,.072,3.40);
          for(const y of [.35,1.13,2.82])rod(brass,x+i*.22,y,-2.25,.095,.065);
        }
        place(new T.TorusGeometry(.23,.026,8,28),lacquer,x+.22,1.14,-1.95);
        for(let i=0;i<3;i++) place(new T.BoxGeometry(.44,.023,.035),lacquer,x+.22,1.14,-1.95,0,0,i*Math.PI/3);
      }
    }
    batchInto(set);
  }
  return (seconds:number,theme:string) => {
    for(const [name,set] of sets) set.visible = name === theme;
    for(const wheel of wheels) wheel.rotation.z=seconds*(theme==='security'?1.8:.5);
    if(filmLight) filmLight.material.opacity=.034+.005*Math.sin(seconds*4);
  };
}

export function carpetTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#75454a';ctx.fillRect(0,0,256,256);
  for(let row=-1;row<5;row++) for(let col=-1;col<5;col++){
    const x=col*64+(row%2)*32,y=row*64;
    for(let ring=0;ring<5;ring++){
      ctx.strokeStyle=ring===3?'#bd956e':'#8e6860';ctx.lineWidth=ring===3?2:1;
      ctx.beginPath();ctx.arc(x,y,12+ring*6,Math.PI*1.12,Math.PI*1.88);ctx.stroke();
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(8,10);tex.anisotropy=4;return tex;
}
