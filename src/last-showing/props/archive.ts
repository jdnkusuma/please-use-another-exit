import * as T from 'three';
import { walnut } from './wood';
import { drawerShowtime, isOnLoan, showtimes } from '../config/daily';
import type { NightConfig, DrawerId } from '../types';
import { drawSymbol } from './light-counter';

export function buildArchive(config: NightConfig) {
  const root = new T.Group();
  root.position.set(-1.02,0,-2.85);
  const wood = walnut(T);
  const brass = new T.MeshStandardMaterial({name:"brass",color:0xf9e7bc,metalness:.5,roughness:.36});
  function box(parent:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,mat:T.Material) {
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);parent.add(m);return m;
  }
  box(root,1.14,1.28,.42,0,.64,0,wood);
  const edging = new T.MeshStandardMaterial({color:0x37291f,roughness:.45});
  for (const [y,w,h] of [[.1,1.20,.09],[1.29,1.22,.058],[1.34,1.17,.035]]) {
    box(root,w!,h!,.51,0,y!,0,edging);
  }
  for (const x of [-.556,.556]) box(root,.018,1.1,.025,x,.68,.222,brass);
  if (config.lastShow !== undefined) {
    const card = document.createElement('canvas'); card.width = 512; card.height = 80;
    const g = card.getContext('2d')!;
    g.fillStyle='#322a23'; g.fillRect(0,0,512,80); g.fillStyle='#f0dab5';
    g.textAlign='center'; g.font='40px Georgia'; g.fillText('LAST SHOW   '+showtimes[config.lastShow],256,54);
    const map = new T.CanvasTexture(card); map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(new T.PlaneGeometry(.90,.14),new T.MeshBasicMaterial({map}));
    sign.position.set(0,1.385,.19); root.add(sign);
  }
  const drawers = new Map<string,T.Group>();
  const rows = [...config.rowLegend.slice(1),config.rowLegend[0]!];
  const cols = [...config.columnLegend].reverse();
  for (let r=0;r<3;r++) for (let c=0;c<3;c++) {
    const id = `${rows[r]}-${cols[c]}` as DrawerId;
    const drawer = new T.Group();drawer.position.set((c-1)*.35,1.04-r*.32,.23);
    root.add(drawer);drawers.set(id,drawer);
    const face=box(drawer,.331,.295,.14,0,0,0,wood);
    face.userData.hitArea=true;face.userData.interactableId='drawer-'+id;
    // Picking debug toggles hit-mesh visibility; keep the physical face independent.
    const hit=face.clone();hit.material=new T.MeshBasicMaterial({visible:false});
    hit.position.z=.01;drawer.add(hit);face.userData={};
    const label=document.createElement('canvas');label.width=160;label.height=config.lastShow === undefined ? 64 : 98;
    const g=label.getContext('2d')!;
    const patina=g.createLinearGradient(0,0,160,label.height);
    patina.addColorStop(0,'#9d7952'); patina.addColorStop(.25,'#e0cb9f');
    patina.addColorStop(.72,'#c8ab7e'); patina.addColorStop(1,'#99754e');
    g.fillStyle=patina;g.fillRect(0,0,160,label.height);
    g.strokeStyle='#826948';g.lineWidth=2;g.strokeRect(3,3,154,label.height-6);
    for(const x of [9,151]) {
      const y=label.height/2;
      g.fillStyle='#6b583e';g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();
      g.strokeStyle='#cfb991';g.beginPath();g.moveTo(x-2,y+1);g.lineTo(x+2,y-1);g.stroke();
    }
    drawSymbol(g,rows[r]!,44,32,34,'#2c251c');drawSymbol(g,cols[c]!,116,32,34,'#2c251c');
    if (config.lastShow !== undefined) {

      g.fillStyle='#29221b';g.textAlign='center';g.font='bold 37px Georgia';
      g.fillText(drawerShowtime(config,id),80,88);
    }
    const tex=new T.CanvasTexture(label);tex.colorSpace=T.SRGBColorSpace;
    const plate=new T.Mesh(new T.PlaneGeometry(.289,config.lastShow === undefined ? .11 : .153),new T.MeshBasicMaterial({map:tex}));
    plate.position.set(0,.061,.073);drawer.add(plate);
    if (isOnLoan(config,id)) {
      const slip = document.createElement('canvas'); slip.width=160; slip.height=48;
      const ink=slip.getContext('2d')!;
      ink.fillStyle='#dec6a0'; ink.fillRect(0,0,160,48);
      ink.fillStyle='#912f21'; ink.font='bold 31px Georgia'; ink.textAlign='center';
      ink.fillText('ON LOAN',80,34);
      const stamp=new T.CanvasTexture(slip); stamp.colorSpace=T.SRGBColorSpace;
      const tag=new T.Mesh(new T.PlaneGeometry(.25,.069),new T.MeshBasicMaterial({map:stamp}));
      tag.position.set(.03,-.104,.079); tag.rotation.z=-.07; drawer.add(tag);
    }
    box(drawer,.30,.023,.40,0,-.068,-.13,wood);
    for (const x of [-.065,.065]) box(drawer,.014,.027,.047,x,-.042,.091,brass);
    box(drawer,.145,.021,.018,0,-.042,.114,brass);
  }
  const lock = new T.Group();
  lock.position.z = .363;
  for (const x of [-.35,0,.35]) box(lock,.024,.99,.022,x+.137,.73,0,brass);
  box(lock,1.08,.041,.04,0,1.23,0,brass);
  root.add(lock);
  return {root,drawers,lock};
}
