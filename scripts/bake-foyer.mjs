// Run with node scripts/bake-foyer.mjs after installing the project's Playwright Chromium.
// These textures ship with the game. Baking needs no GPU or network.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const assets = new URL('../public/scenery/', import.meta.url);
const output = new URL('baked/', assets);
await mkdir(output, {recursive:true});
const marble = await readFile(new URL('foyer-marble.jpg',assets));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const images = await page.evaluate(async tile => {
    let seed=132;
    const noise=() => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const canvas=(w,h) => {
      const c=document.createElement('canvas'); c.width=w; c.height=h;
      return c.getContext('2d',{willReadFrequently:true});
    };
    const images={};
    const save=(name,g) => {images[name]=g.canvas.toDataURL('image/jpeg',.89).split(',')[1];};
    const grit=(g,amount) => {
      const data=g.getImageData(0,0,g.canvas.width,g.canvas.height);
      for(let i=0;i<data.data.length;i+=4) {
        const v=(noise()-.5)*amount;
        for(let c=0;c<3;c++) data.data[i+c]+=v;
      }
      g.putImageData(data,0,0);
    };
    function pool(g,x,y,rx,ry,stops) {
      g.save();g.translate(x,y);g.scale(rx,ry);
      const glow=g.createRadialGradient(0,0,0,0,0,1);
      for(const [at,color] of stops) glow.addColorStop(at,color);
      g.fillStyle=glow;g.fillRect(-1,-1,2,2);g.restore();
    }
    // One bay exactly matches the 1.55 m between fixtures. Bake a warm, vertically flared
    // pool around the glass and leave a band of cold bounced light at the top.
    const wall=canvas(384,768);
    wall.fillStyle='#251e26';wall.fillRect(0,0,384,768);
    for(let r=-1;r<14;r++) for(let c=-1;c<8;c++) {
      const x=c*64+(r%2)*32, y=r*55;
      wall.lineWidth=1.3;wall.strokeStyle='#49353a';
      for(const radius of [26,29,32]) {
        wall.beginPath();wall.arc(x,y,radius,Math.PI,2*Math.PI);wall.stroke();
      }
      for(let k=1;k<=5;k++) {
        const a=Math.PI+k*Math.PI/6;
        wall.beginPath();wall.moveTo(x,y);wall.lineTo(x+25*Math.cos(a),y+25*Math.sin(a));wall.stroke();
      }
    }
    wall.globalCompositeOperation='screen';
    for(const [y,rx,ry,strength] of [[278,155,264,.40],[230,93,125,.42],[340,115,163,.32]]) {
      pool(wall,192,y,rx,ry,[[0,'rgba(255,183,102,'+strength+')'],[.48,'rgba(191,100,52,.16)'],[1,'transparent']]);
    }
    wall.globalCompositeOperation='source-over';grit(wall,11);save('sconce-wall',wall);

    const image = new Image();image.src='data:image/jpeg;base64,'+tile;await image.decode();
    const floor=canvas(1024,1536), w=1024,h=1536;
    const px=x=>(x+3)/6*w, pz=z=>(z+5.7)/9.9*h;
    // Original tile texture repeated at the room's previous metre scale.
    for(let r=0;r<5;r++) for(let c=0;c<3;c++) floor.drawImage(image,c*w/3,r*h/4.95,w/3+1,h/4.95+1);
    floor.fillStyle='rgba(16,20,32,.61)';floor.fillRect(0,0,w,h);
    floor.globalCompositeOperation='screen';
    for(let z=-4.94;z<4.2;z+=1.55) for(const x of [-2.75,2.75])
      pool(floor,px(x),pz(z),155,146,[[0,'rgba(255,182,108,.47)'],[.45,'rgba(200,113,61,.18)'],[1,'transparent']]);
    pool(floor,px(-.5),pz(-1.65),420,425,[[0,'rgba(245,193,135,.35)'],[1,'transparent']]);
    pool(floor,px(0),pz(-5.3),75,215,[[0,'rgba(162,202,204,.55)'],[1,'transparent']]);
    floor.globalCompositeOperation='source-over';
    const hull = points => {
      const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      const half = list => {
        const out=[];
        for(const p of list) {
          while(out.length>1) {
            const [a,b]=out.slice(-2);
            if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0])) break;
            out.pop();
          }
          out.push(p);
        }
        return out.slice(0,-1);
      };
      return [...half(sorted),...half([...sorted].reverse())];
    };
    function shadow(x,z,width,depth,top,bottom=0,lightX=0,lightZ=-.9,lightY=2.93) {
      // Trace 12 points across the pendant diffuser. Each silhouette is a projected box.
      for(let sample=0;sample<12;sample++) {
        const a=sample*Math.PI/6, lx=lightX+.24*Math.cos(a),lz=lightZ+.24*Math.sin(a);
        const points=[];
        for(const y of [bottom,top]) for(const dx of [-width/2,width/2]) for(const dz of [-depth/2,depth/2]) {
          const ratio=lightY/(lightY-y);
          points.push([px(lx+(x+dx-lx)*ratio),pz(lz+(z+dz-lz)*ratio)]);
        }
        floor.save();floor.filter='blur(3px)';floor.fillStyle='rgba(11,10,16,.059)';
        floor.beginPath();hull(points).forEach(([u,v],i)=>i?floor.lineTo(u,v):floor.moveTo(u,v));
        floor.closePath();floor.fill();floor.restore();
      }
      if(bottom===0) pool(floor,px(x),pz(z),width*w/6*.82,depth*h/9.9*.99,
        [[0,'rgba(9,7,11,.82)'],[.58,'rgba(10,8,13,.56)'],[1,'transparent']]);
    }
    shadow(-1.02,-2.85,1.15,.48,1.29);shadow(1.52,-2,1.11,.82,.94);
    shadow(1.12,-3.68,2.14,.58,.78,.64);
    for(const x of [.16,2.08]) shadow(x,-3.68,.09,.42,.65);
    shadow(-1.02,-2.85,1.15,.48,1.29,0,-2.78,-4.94,2.05);
    save('foyer-floor',floor);
    // A small reflection probe for brass, glass and the polished edges of painted metal.
    const probe=canvas(256,128), sky=probe.createLinearGradient(0,0,0,128);
    for(const [at,col] of [[0,'#443737'],[.37,'#75594c'],[.5,'#322d32'],[.75,'#66675e'],[1,'#29282b']])sky.addColorStop(at,col);
    probe.fillStyle=sky;probe.fillRect(0,0,256,128);
    pool(probe,76,32,44,21,[[0,'#fff2cb'],[.4,'#d7ae82'],[1,'transparent']]);
    probe.fillStyle='#c2e4f1';probe.fillRect(151,43,10,28);
    for(const x of [12,39,178,200,219]) {probe.fillStyle='#ffcd89';probe.fillRect(x,48,4,12);}
    save('reflection',probe);

    // Material masters. All variation is deterministic; the browser samples ordinary JPEGs.
    const wood=canvas(640,384), enamel=canvas(384,384), brass=canvas(384,384);
    for(const [g,kind] of [[wood,'wood'],[enamel,'enamel'],[brass,'brass']]) {
      const {width,height}=g.canvas, pixels=g.createImageData(width,height);
      for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
        const warp=y*.16+2*Math.sin(x*.012+y*.009)+1.2*Math.cos(x*.024-y*.022);
        const fibre=Math.sin(warp*2.6+Math.sin(warp*.43)*4);
        const cloud=Math.sin(x*.025+2*Math.cos(y*.032))*Math.cos(y*.045);
        const scratch=Math.sin(y*2.8+Math.sin(x*.018)*.4);
        const v=kind==='wood'? 10*Math.sin(warp*.44)+6*fibre+4*Math.sin(warp*6)+noise()*9 :
          kind==='brass'? 9*cloud+scratch*6+noise()*14 : cloud*7+(noise()-.48)*33;
        const base=kind==='wood'?[102,66,40]:kind==='brass'?[173,148,105]:[86,97,93];
        for(let k=0;k<3;k++)pixels.data[(y*width+x)*4+k]=base[k]+v*(1-k*.15);
        pixels.data[(y*width+x)*4+3]=255;
      }
      g.putImageData(pixels,0,0);
      for(let n=0;n<(kind==='wood'?180:290);n++) {
        const x=noise()*width,y=noise()*height;
        g.strokeStyle=n%4?'rgba(28,22,19,.17)':'rgba(230,215,170,.30)';
        g.lineWidth=.25+noise()*.8;g.beginPath();g.moveTo(x,y);
        g.lineTo(x+2+Math.pow(noise(),4)*50,y+(noise()-.45)*5);g.stroke();
      }
      save(kind,g);
    }
    return images;
  },marble.toString('base64'));
  for(const [name,image] of Object.entries(images)) await writeFile(new URL(name+'.jpg',output),Buffer.from(image,'base64'));
} finally {await browser.close();}
