// Orthographic voxel renderer. Project the height field back to front by scanline.
(async () => {
  const plot = document.querySelector('.plot');
  const canvas = plot.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const modes = [...document.querySelectorAll('.layers button')];
  const status = plot.querySelector('[role=status]');
  const pt = document.documentElement.lang.startsWith('pt');
  const caption = document.querySelector('figcaption');
  const W=894, H=690;
  let cells;
  try {
    const response = await fetch('/assets/terrain.gz');
    if (!response.ok) throw Error();
    const raw = await response.arrayBuffer();
    cells = new Uint8Array(raw);
    if(cells[0]===31 && cells[1]===139){
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
      cells = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if(cells.length!==W*H*5) throw Error();
  } catch {
    status.textContent = pt?'Vista estática · 65+':'Static view · 65+';
    plot.closest('figure').classList.add('static');
    return;
  }
  status.hidden=true;
  const initial = {angle:0.31, tilt:0.77, zoom:1, x:0, y:0};
  const view = {...initial};
  let routes=false, pending=false;
  const pointers=new Map();
  function draw(){
    pending=false;
    const fast=pointers.size>0;
    const ratio = Math.min(fast?1:2, (fast?700:1600)/plot.clientWidth);
    const w=Math.round(plot.clientWidth*ratio), h=Math.round(plot.clientHeight*ratio);
    if(w!==canvas.width || h!==canvas.height){canvas.width=w;canvas.height=h}
    const frame=ctx.createImageData(w,h);
    const pixels=frame.data;
    const size=Math.min(w/953,h/685)*view.zoom;
    const c=Math.cos(view.angle), s=Math.sin(view.angle);
    const rise=Math.sin(view.tilt), pitch=Math.cos(view.tilt);
    const cx=w/2+view.x*ratio, cy=h*.49+view.y*ratio;
    const step=Math.min(fast?1.5:1,0.95/(pitch*size));
    let targetX,targetY;
    for(let depth=-585;depth<=585;depth+=step){
      const base=cy+depth*size*pitch;
      const bottom=Math.min(h-1,Math.floor(base+size*26*rise));
      if(bottom<0 || base-size*115>h) continue;
      let x=438-c*cx/size+s*depth, y=318+s*cx/size+c*depth;
      for(let j=0;j<w;j++,x+=c/size,y-=s/size){
        if(x<0||x>=W||y<0||y>=H)continue;
        const k=5*((y|0)*W+(x|0));
        const type=cells[k];
        if(!type)continue;
        const water=type>=100;
        const road=routes && cells[k+4];
        const block=!water&&!road && (view.zoom>1.3 || cells[k+3]>=3) && cells[k+3];
        const top=Math.round(base-size*rise*(water?-3:(type-1)*4.17));
        if(top>bottom)continue;
        let r,g,b;
        if(water){
          const edge=type===101?.36:Math.exp(-(type-102)*.11);
          r=3+51*edge;g=28+112*edge;b=100+151*edge;
        }else if(road){
          r=road===1?16:3;g=road===1?108:33;b=road===1?243:128;
        }else{
          const shade=1+(cells[k+1]-128)/102;
          const d=routes?0:Math.pow(cells[k+2]/255,0.76);
          r=(246-243*Math.min(1,d*1.17))*shade;
          g=(250-223*d)*shade;
          b=(255-147*d*d)*shade;
        }
        const lift=block?Math.min(10,block*.38+.65)*size*rise:0;
        const roof=top-Math.round(lift);
        const last=Math.max(0,Math.round(base+step*pitch*size)-Math.round(base)-1);
        const nx=x+s*step,ny=y+c*step;
        const next=nx>=0&&nx<W&&ny>=0&&ny<H?cells[5*((ny|0)*W+(nx|0))]:0;
        const end=next?Math.min(bottom,Math.round(base+step*pitch*size-size*rise*(next>=100?-3:(next-1)*4.17))):bottom;
        for(let row=Math.max(0,roof);row<=end;row++){
          const index=(row*w+j)*4;
          const depthBelow=row-top;
          const side=depthBelow>last;
          const face=side?0.59+0.09*((depthBelow/(4.17*size*rise))%1):1;
          pixels[index]=row<top?(row===roof?255:154):r*face;
          pixels[index+1]=row<top?(row===roof?255:180):g*face;
          pixels[index+2]=row<top?(row===roof?255:211):b*face+(side?16:0);
          pixels[index+3]=255;
        }
      }
    }
    ctx.putImageData(frame,0,0);
    if(routes){
      const dx=309.5-438,dy=172.5-318;
      targetX=cx+size*(dx*c-dy*s);
      targetY=cy+size*((dx*s+dy*c)*pitch-(cells[5*(172*W+309)]-1)*4.17*rise);
      ctx.translate(targetX,targetY);
      ctx.scale(ratio,ratio);
      ctx.fillStyle='#063590';ctx.strokeStyle='white';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,0,10,0,2*Math.PI);ctx.fill();ctx.stroke();
      ctx.fillStyle='white';ctx.fillRect(-5,-1.5,10,3);ctx.fillRect(-1.5,-5,3,10);
      ctx.resetTransform();
    }
  }

  function refresh(){
    if(!pending)requestAnimationFrame(draw);
    pending=true;
  }
  function change(mode){
    routes=mode===1;
    modes.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===mode)));
    caption.classList.toggle('access',routes);
    caption.querySelector('span').textContent=routes?
      (pt?'Percursos modelados · residentes 65+ por troço':'Modelled routes · residents aged 65+ per segment'):
      (pt?'Densidade estimada · 65+ por km² · Censos 2021':'Estimated density · 65+ per km² · 2021 census');
    caption.querySelector('small').textContent=routes?'1 000 – 4 999   /   ≥ 5 000':'0   —   ≥ 4 000';
    refresh();
  }
  modes.forEach((button,i)=>button.onclick=()=>change(i));
  function adjust(action){
    if(action==='reset')Object.assign(view,initial);
    if(action==='in'||action==='out'){
      view.zoom=Math.min(4,Math.max(1,view.zoom*(action==='in'?1.3:1/1.3)));
      if(view.zoom===1)view.x=view.y=0;
    }
    refresh();
  }
  plot.querySelectorAll('button').forEach(button=>button.onclick=()=>adjust(button.dataset.action));
  canvas.onkeydown=e=>{
    const action={'+':'in','=':'in','-':'out',Home:'reset'}[e.key];
    if(action)adjust(action);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')view.angle+=e.key==='ArrowLeft'?-.12:.12;
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')view.tilt=Math.min(1.15,Math.max(.32,view.tilt+(e.key==='ArrowUp'?-.08:.08)));
    else return;
    e.preventDefault();refresh();
  };
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY;
    pointers.set(e.pointerId,e);
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p.pointerId!==e.pointerId);
      const distance=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY);
      view.zoom=Math.min(4,Math.max(1,view.zoom*distance(e)/Math.max(1,distance(prev))));
    }else if(view.zoom>1 && !e.shiftKey){
      const shift=(n,max)=>Math.max(-max,Math.min(max,n));
      view.x=shift(view.x+dx,plot.clientWidth*(view.zoom-1)/2);
      view.y=shift(view.y+dy,plot.clientHeight*(view.zoom-1)/2);
    }else{
      view.angle+=dx*.007;
      view.tilt=Math.min(1.15,Math.max(.32,view.tilt+dy*.005));
    }
    refresh();
  };
  canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);refresh()};
  new ResizeObserver(refresh).observe(plot);
  change(0);
})();
