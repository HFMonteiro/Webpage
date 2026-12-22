// Perspective terrain renderer. Project the height field back to front by scanline.
(async () => {
  const plot = document.querySelector('.plot');
  const canvas = plot.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const modes = [...document.querySelectorAll('.layers button')];
  const status = plot.querySelector('[role=status]');
  const pt = document.documentElement.lang.startsWith('pt');
  const caption = document.querySelector('figcaption');
  const W=894, H=690;
  let cells, sites, map;
  try {
    const [response,locations] = await Promise.all([fetch('/assets/terrain.gz'),fetch('/assets/health-sites.json')]);
    const image=new Image();
    image.src='/assets/network-base.png';
    await image.decode();
    canvas.width=1960;canvas.height=1876;
    ctx.drawImage(image,0,0);
    map=ctx.getImageData(0,0,1960,1876).data;
    sites=await locations.json();
    sites.sort((a,b)=>a.type.localeCompare(b.type)||a.name.localeCompare(b.name,'pt'));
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
  const initial = {angle:0, tilt:48*Math.PI/180, zoom:1, x:0, y:0};
  const view = {...initial};
  let population=false,routes=false, pending=false;
  const pointers=new Map();
  const picker=document.getElementById('facility');
  const overlay=plot.querySelector('.pins');
  const desktop=window.matchMedia('(min-width:851px)');
  const label=document.createElement('span');
  label.className='pin-label';
  label.setAttribute('aria-hidden','true');
  overlay.append(label);
  let selected=sites.find(site=>site.type==='emergency');
  function selectSite(site, recenter=false){
    selected=site;
    label.textContent=site.name;
    refresh();
    picker.value=site.name;
    document.getElementById('site-name').textContent=site.name;
    document.getElementById('site-kind').textContent=site.type==='emergency'
      ? (pt?'Urgência hospitalar · Destino dos percursos':'Emergency department · Route destination')
      : (pt?'Cuidados de saúde primários':'Primary care');
    for(const entry of sites)entry.pin.setAttribute('aria-pressed',String(entry===site));
    if(recenter){
      Object.assign(view,initial);
      refresh();
    }
  }
  for(const site of sites){
    const pin=document.createElement('button');
    pin.className='pin '+site.type;
    pin.setAttribute('aria-label',site.name);
    pin.title=site.name;
    pin.onclick=()=>selectSite(site);
    const stem=document.createElement('i');
    pin.append(stem);
    site.pin=pin;
    site.stem=stem;
    overlay.append(pin);
    picker.add(new Option(site.name,site.name));
  }
  picker.onchange=()=>selectSite(sites.find(site=>site.name===picker.value),true);
  selectSite(selected);

  // Offset crowded symbols, keeping the leader anchored to the projected 30 m cell.
  function projectSites(cx,cy,c,s,pitch,rise,size,ratio){
    const occupied=[];
    let labelBox;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const panel=desktop.matches&&!camera.hidden?camera:null;
    const minY=desktop.matches?(panel&&!caption.hidden?80:30):60;
    const maxY=height-(desktop.matches?(!panel&&!caption.hidden?172:122):72);
    for(const site of [selected,...sites.filter(entry=>entry!==selected)]){
      const dx=site.x-438,dy=site.y-318;
      const level=map[4*(Math.floor((site.y+190)*2)*1960+Math.floor((site.x+31)*2))]*.4;
      const depth=dx*s+dy*c,scale=size*(1+depth*.00036*rise);
      const x=(cx+scale*(dx*c-dy*s))/ratio;
      const y=(cy+scale*(depth*pitch-level*rise))/ratio;
      site.pin.hidden=x<0||x>width||y<0||y>height;
      if(site===selected)label.hidden=site.pin.hidden;
      if(site.pin.hidden)continue;
      let px=x, py=y;
      for(let j=0;j<1600;j++){
        const angle=j*2.4, radius=7*Math.sqrt(j);
        px=Math.min(width-22,Math.max(22,x+Math.sin(angle)*radius));
        py=Math.min(maxY,Math.max(minY,y-12-Math.cos(angle)*radius));
        if(panel && px>panel.offsetLeft-24 && py>panel.offsetTop-24)continue;
        if(labelBox && px>labelBox.left && px<labelBox.right && py>labelBox.top && py<labelBox.bottom)continue;
        if(!occupied.some(([u,v])=>Math.abs(u-px)<36 && Math.abs(v-py)<36))break;
      }
      occupied.push([px,py]);
      site.pin.style.left=px+'px';
      site.pin.style.top=py+'px';

      if(site===selected){
        const w=label.offsetWidth,h=label.offsetHeight;
        const limit=panel && py>panel.offsetTop-h ? panel.offsetLeft : width;
        const left=px+w+34<limit?px+26:px-w-26;
        const top=Math.max(8,py-h/2);
        label.style.left=left+'px';
        label.style.top=top+'px';
        // Reserve the entire callout plus the pin radius and a visible gap.
        if(desktop.matches)labelBox={left:left-22,right:left+w+22,top:top-22,bottom:top+h+22};
      }
      site.stem.style.width=Math.hypot(x-px,y-py)+'px';
      site.stem.style.transform='rotate('+Math.atan2(y-py,x-px)+'rad)';
    }
  }
  function draw(){
    pending=false;
    tilt.value=Math.round(view.tilt/rad);
    rotation.value=Math.round(Math.atan2(Math.sin(view.angle),Math.cos(view.angle))/rad);
    const fast=pointers.size>0;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const dark=document.documentElement.dataset.theme==='dark';
    const ratio=Math.min(fast?1:2,(fast?740:2100)/width);
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    if(w!==canvas.width || h!==canvas.height){canvas.width=w;canvas.height=h}
    const frame=ctx.createImageData(w,h),pixels=frame.data;
    const c=Math.cos(view.angle),s=Math.sin(view.angle);
    const rise=Math.sin(view.tilt),pitch=Math.cos(view.tilt);
    const wide=desktop.matches;
    plot.closest('article').classList.toggle('exploring',view.zoom>1 || Math.abs(view.angle)>.06);
    const turn=Math.min(1,Math.abs(view.angle)*2);
    const size=Math.min(w/((wide?1130:925)+turn*120),h/((wide?660:620)+turn*360))*view.zoom;
    const cx=w*(wide?.605-.105*turn:.5)+view.x*ratio,cy=h*.49+view.y*ratio;
    const step=Math.min(fast?1.6:.65,.84/(pitch*size));
    for(let depth=-790;depth<=790;depth+=step){
      const scale=size*(1+depth*.00036*rise);
      const base=cy+depth*scale*pitch;
      if(base<0||base-scale*110>h)continue;
      let x=438-c*cx/scale+s*depth,y=318+s*cx/scale+c*depth;
      for(let j=0;j<w;j++,x+=c/scale,y-=s/scale){
        const u=(x+31)*2,v=(y+190)*2;
        if(u<0||u>=1960||v<0||v>=1876)continue;
        const pos=((v|0)*1960+(u|0))*4;
        const feature=map[pos+2],water=feature>=201;
        const k=x>=0&&y>=0&&x<W&&y<H?5*((y|0)*W+(x|0)):-1;
        const land=k>=0&&cells[k]>0&&cells[k]<100;
        const road=routes&&land&&cells[k+4];
        const z=water?0:map[pos]*.4;
        const top=Math.round(base-scale*rise*z);
        let r,g,b;
        if(water){
          const edge=feature===201?(dark?1:.55):(feature-211)/44;
          r=dark?5+70*edge:6+42*edge;
          g=dark?33+118*edge:83+69*edge;
          b=dark?68+156*edge:152+58*edge;
        }else if(road){
          [r,g,b]=dark?(road===1?[111,177,255]:[255,255,255]):(road===1?[16,108,243]:[3,33,128]);
        }else{
          const shade=(map[pos+1]-128)*.85;
          const ink=(feature===170?146:feature===82?94:0)*(land?1:.48);
          const d=population&&land?cells[k+2]/255:0;
          if(dark){
            r=20+shade*.23+ink*.82+d*60;
            g=47+shade*.44+ink*.95+d*143;
            b=83+shade*.64+ink+d*172;
          }else{
            r=244+shade-ink-232*d;
            g=248+shade*.86-ink*.75-204*d;
            b=254+shade*.58-ink*.43-127*d*d;
          }
        }
        const fade=Math.min(1,u/180,(1960-u)/130,v/140,(1876-v)/200);
        const end=Math.min(h,top+Math.ceil(step*scale*pitch+scale*rise*1.6)+1);
        for(let row=Math.max(0,top);row<end;row++){
          const index=(row*w+j)*4;
          pixels[index]=r;pixels[index+1]=g;pixels[index+2]=b;pixels[index+3]=255*fade;
        }
      }
    }
    ctx.putImageData(frame,0,0);
    projectSites(cx,cy,c,s,pitch,rise,size,ratio);
  }
  function refresh(){
    if(!pending)requestAnimationFrame(draw);
    pending=true;
  }
  function change(mode){
    population=mode===0&&!population;
    routes=mode===1&&!routes;
    caption.hidden=!population&&!routes;
    modes.forEach((button,i)=>{
      const active=i?routes:population;
      button.lastElementChild.className='ph ph-toggle-'+(active?'right':'left');
      button.setAttribute('aria-pressed',String(active));
    });
    caption.classList.toggle('access',routes);
    caption.querySelector('span').textContent=routes?
      (pt?'Percursos modelados · residentes 65+ por troço':'Modelled routes · residents aged 65+ per segment'):
      (pt?'Densidade estimada · 65+ por km² · Censos 2021':'Estimated density · 65+ per km² · 2021 census');
    caption.querySelector('small').textContent=routes?'1 000 – 4 999   /   ≥ 5 000':'0   —   ≥ 4 000';
    refresh();
  }
  modes.forEach((button,i)=>button.onclick=()=>change(i));
  const camera=document.getElementById('camera');
  const toggle=plot.querySelector('[data-action=camera]');
  const tilt=document.getElementById('tilt'),rotation=document.getElementById('rotation');
  const rad=Math.PI/180;
  tilt.oninput=()=>{view.tilt=tilt.value*rad;refresh()};
  rotation.oninput=()=>{view.angle=rotation.value*rad;refresh()};
  function adjust(action){
    if(action==='camera'){
      camera.hidden=!camera.hidden;
      toggle.setAttribute('aria-expanded',String(!camera.hidden));
    }
    if(action==='reset')Object.assign(view,initial);
    if(action==='in'||action==='out'){
      view.zoom=Math.min(4,Math.max(1,view.zoom*(action==='in'?1.3:1/1.3)));
      if(view.zoom===1)view.x=view.y=0;
    }
    refresh();
  }
  plot.querySelectorAll('[data-action]').forEach(button=>button.onclick=()=>adjust(button.dataset.action));
  plot.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!camera.hidden){adjust('camera');toggle.focus()}
  });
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
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  change(-1);
})();
