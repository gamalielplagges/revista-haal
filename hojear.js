/* Modo Hojear: el número completo con sus páginas originales y giro de hoja como papel.
   El doblez, el zoom y los gestos vienen del lector de la revista Unidos. */
const Hojear=(()=>{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const quieto=matchMedia('(prefers-reduced-motion:reduce)'),PW=918,PH=1188,PROP=PH/PW,mesa=$('mesa');
let rev=null,lista=[],pag=1,z=1,px=0,py=0,W=0,H=0,ancho=0,alto=0,doble=false,giro=null,cuadro=0;
const datos=new Map(),pend=new Set();
// casa: el número elegido se hojea dentro de la portada de la app, con la misma mesa
let casa=false;const pags={};
let ultimas={};try{ultimas=JSON.parse(localStorage.getItem('haal-hojear'))||{}}catch{}

/* ---------- Páginas: portada, créditos, contenido, textos y contraportada ---------- */
function armar(i){const P=[{k:'tapa'},{k:'cred'},{k:'cont'}],arts=[];
 for(const a of i.articles){arts.push({...a,p:P.length+1});for(let n=0;n<a.np;n++)P.push({k:'pdf',a,n})}
 if(P.length%2===0)P.push({k:'blanca'});P.push({k:'contra'});return{...i,P,arts,paginas:P.length}}
const ctx=document.createElement('canvas').getContext('2d');
function svg(d){let o=`<svg viewBox="0 0 ${d.w} ${d.h}" preserveAspectRatio="xMidYMid meet">`;
 if(d.i)return o+`<image width="${d.w}" height="${d.h}" href="${esc(d.i)}"/></svg>`;
 for(const g of d.g||[])o+=`<image x="${+g[0]}" y="${+g[1]}" width="${+g[2]}" height="${+g[3]}" preserveAspectRatio="none" href="${esc(g[4])}"/>`;
 for(const r of d.r)o+=`<rect x="${+r[0]}" y="${+r[1]}" width="${+r[2]}" height="${+r[3]}" fill="#222"/>`;
 for(const[x,y,w,s,e,raw]of d.t){let t=raw.replace(/\s+/g,' ');const b=e&1,i=e&2;ctx.font=`${i?'italic ':''}${b?700:400} ${s*10}px "Libertinus Serif",Georgia,serif`;
  let nat,ws;const medir=n=>{nat=ctx.measureText(t).width/10;ws=n?(w-nat)/n:0;return n&&ws>-s*.2&&ws<s*(s>30?2.6:2)},huecos=()=>(t.trim().match(/ /g)||[]).length+(t[0]===' '?1:0);
  let cabe=medir(huecos());
  // Números de página y columnas de tablas: el PDF los ubica con muchos espacios seguidos, que hay que respetar
  if(!cabe&&w>nat&&/\s{2}/.test(raw)){t=raw.replace(/\s/g,' ').trimEnd();cabe=medir(t.split(' ').length-1)}
  // El ancho del PDF puede incluir espacios finales: solo se ajusta la letra si la diferencia es chica
  o+=`<text x="${+x}" y="${+y}" font-size="${+s}"${b?' font-weight="700"':''}${i?' font-style="italic"':''}${cabe?` word-spacing="${ws.toFixed(2)}"`:t.length>1&&w<nat*1.25?` textLength="${+w}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(t)}</text>`}
 return o+'</svg>'}
function html(q){
 if(q.k==='tapa')return`<div class="tapa" style="background:${esc(rev.band)}"><img src="pages/cover-${esc(rev.id)}.webp" alt="Portada"></div>`;
 if(q.k==='contra')return'<div class="contra"><img src="data/logo.png" alt="HAAL"></div>';
 if(q.k==='blanca')return'';
 if(q.k==='cred')return`<div class="cred"><h2>Historia Agraria de América Latina</h2><p>${esc(rev.vol)}, ${esc(rev.num)}<br>${esc(rev.date)}</p><p>ISSN 2452-5162</p><p>Centro de Estudios de Historia Agraria de América Latina</p><p>Licencia CC BY-NC-ND 4.0</p></div>`;
 if(q.k==='cont'){let s='';return`<div class="cont" style="--k:${rev.arts.length>13?1.75:rev.arts.length>10?2.05:2.3}"><h2>Contenido</h2>${rev.arts.map(a=>(a.section!==s?`<h3>${esc(s=a.section)}</h3>`:'')+`<p><span>${esc(a.title)}<i>${esc(a.authors)}</i></span><b>${a.p}</b></p>`).join('')}</div>`}
 const d=datos.get(q.a.id);if(d&&d[q.n])return svg(d[q.n]);traer(q.a.id);return d===null?'<div class="espera">No se pudo cargar esta página.</div>':'<div class="espera">Cargando…</div>'}
function traer(id){if(datos.has(id)||pend.has(id))return;pend.add(id);
 fetch('pages/'+id+'.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>datos.set(id,d)).catch(()=>{datos.set(id,null);setTimeout(()=>datos.get(id)===null&&datos.delete(id),4000)}).finally(()=>{pend.delete(id);if(rev)pintar()})}

/* ---------- El libro ---------- */
// En doble página: 1 sola, 2-3, 4-5… y la contraportada sola.
const inicioDe=p=>doble?(p<2?1:p-p%2):p,siguiente=p=>doble?(p===1?2:p+2):p+1,anterior=p=>doble?(p===2?1:p-2):p-1;
const izquierda=p=>doble&&p>1?p:0,derecha=p=>doble?(p===1?1:p+1):p,existe=p=>p>=1&&p<=rev.paginas;
const avance=()=>giro?Math.max(0,Math.min(1,(1-giro.x)/2)):0;
function poner(hoja,p){const c=hoja.firstElementChild,hay=existe(p);hoja.style.visibility=hay?'':'hidden';if(!hay){c.textContent='';c.dataset.p='';return}
 const q=rev.P[p-1],k=`${rev.id}-${p}-${q.k!=='pdf'?1:datos.has(q.a.id)?(datos.get(q.a.id)?2:3):0}`;if(c.dataset.p===k)return;c.dataset.p=k;c.innerHTML=html(q);
 const t=q.k==='cont'&&c.firstElementChild;if(t&&hoja.offsetWidth)for(let n=+t.style.getPropertyValue('--k');n>1.1&&t.scrollHeight>t.clientHeight+1;)t.style.setProperty('--k',n-=.07)}
function medir(){if(!rev)return;W=mesa.clientWidth;H=mesa.clientHeight;if(!W||!H)return;doble=W>760&&W/H>1.05;
 ancho=Math.min((W-(doble?60:22))/(doble?2:1),(H-20)/PROP);alto=ancho*PROP;$('libro').classList.toggle('una',!doble);z=1;px=py=0;pag=inicioDe(pag);cancelAnimationFrame(cuadro);giro=null;pintar()}
function pintar(){const w=ancho*z,h=alto*z,total=doble?2*w:w,lomo=doble?w:0,{a,b}=giro||{a:pag,b:pag},t=avance();
 const corr=p=>!doble?0:p===1?-w/2:derecha(p)>rev.paginas?w/2:0,c=corr(a)+(corr(b)-corr(a))*t;
 const mx=Math.max(0,((doble&&!c?2*w:w)-W)/2+(z>1?12:0)),my=Math.max(0,(h-H)/2+(z>1?12:0));
 px=Math.max(-mx,Math.min(mx,px));py=Math.max(-my,Math.min(my,py));
 const L=$('libro').style;L.width=total+'px';L.height=h+'px';L.transform=`translate(${(W-total)/2+c+px}px,${(H-h)/2+py}px)`;
 const[i,d,f,dorso,borde]=['fija-i','fija-d','frente','dorso','borde'].map($);for(const x of[i,d,f,dorso,borde])x.style.width=w+'px';
 i.style.left=0;d.style.left=f.style.left=lomo+'px';poner(i,izquierda(a));poner(d,derecha(b));
 const q=(a+(b-a)*t)/rev.paginas,grueso=9*Math.min(z,1.6),gi=doble&&!(b===1||(a===1&&t<.5))?1+grueso*q:0,gd=derecha(b)>rev.paginas&&(a===b||t>.5)?0:1+grueso*(1-q);
 $('canto-i').style.cssText=`left:${-gi}px;width:${gi?w:0}px`;$('canto-d').style.cssText=`left:${lomo+gd}px;width:${gd?w:0}px`;
 f.hidden=dorso.hidden=borde.hidden=!giro;d.lastElementChild.style.opacity=giro?1:0;if(giro)doblar(w,h,lomo,f,dorso,borde,d.lastElementChild);
 $('h-zoom').setAttribute('aria-pressed',z>1.02);$('h-zoom').setAttribute('aria-label',z>1.02?'Ver la página completa':'Acercar la página');if(!giro)controles()}
/* La esquina tomada va a (x, y) y el doblez es la mediatriz entre la esquina y ese punto.
   Lo que queda más allá se refleja y muestra el dorso. x va de 1 (sin girar) a -1. */
function doblar(w,h,lomo,frente,dorso,borde,sombra){const cy=giro.base*h,oy=h-cy;let x=Math.min(giro.x*w,w-.5),y=cy+giro.y*h;
 const ceñir=(ax,ay,r)=>{const l=Math.hypot(x-ax,y-ay);if(l>r){x=ax+(x-ax)*r/l;y=ay+(y-ay)*r/l}};ceñir(0,cy,w-.25);ceñir(0,oy,Math.hypot(w,h)-.25);
 const l=Math.hypot(w-x,cy-y),nx=(w-x)/l,ny=(cy-y)/l,mx=(w+x)/2,my=(cy+y)/2,k=mx*nx+my*ny,pagina=[[0,0],[w,0],[w,h],[0,h]];
 const cortar=lado=>{const r=[];pagina.forEach((p,i)=>{const s=pagina[(i+1)%4],dp=(p[0]*nx+p[1]*ny-k)*lado,ds=(s[0]*nx+s[1]*ny-k)*lado;if(dp>=0)r.push(p);if(dp*ds<0){const u=dp/(dp-ds);r.push([p[0]+(s[0]-p[0])*u,p[1]+(s[1]-p[1])*u])}});return r};
 const pol=ps=>ps.length?`polygon(${ps.map(p=>`${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`:'inset(100%)';
 poner(frente,derecha(giro.a));poner(dorso,doble?izquierda(giro.b):giro.a);frente.style.clipPath=pol(cortar(-1));dorso.style.clipPath=borde.style.clipPath=pol(cortar(1).map(p=>[w-p[0],p[1]]));
 const A=1-2*nx*nx,B=-2*nx*ny,D=1-2*ny*ny,m=c=>`matrix(${-A},${-B},${B},${D},${lomo+A*w+2*k*nx-c},${B*w+2*k*ny+c*.6})`;dorso.style.transform=m(0);borde.style.transform=m(5);
 const curva=Math.sin(Math.PI*avance()),largo=3*h,franja=(e,x0,y0,ang,tam)=>{e.style.height=largo+'px';e.style.transform=`translate(${x0}px,${y0}px) rotate(${ang}rad) translateY(${-largo/2}px) scaleX(${Math.max(1,tam)/100})`};
 franja(sombra,mx,my,Math.atan2(ny,nx),Math.min(l*.6,w*.4));sombra.style.opacity=curva;franja(dorso.lastElementChild,w-mx,my,Math.atan2(ny,-nx),Math.min(l*.5,w*.45));dorso.lastElementChild.style.opacity=.25+.75*curva}
// Texto que se está viendo (en doble página, el que empieza en cualquiera de las dos)
const actual=()=>rev.arts.findLastIndex(a=>a.p<=Math.min(rev.paginas-1,doble&&pag>1?pag+1:pag));
function controles(){const f=doble&&pag>1&&existe(pag+1)?`Páginas ${pag} y ${pag+1}`:`Página ${pag}`,n=pag>=rev.paginas?-1:actual(),a=rev.arts[n];
 $('h-pag').textContent=$('e-pag').textContent=`${f} de ${rev.paginas}`;$('e-ant').disabled=pag<=1;$('e-sig').disabled=pag>=rev.paginas;$('h-ant').disabled=pag<=1;$('h-sig').disabled=pag>=rev.paginas;
 $('h-art').textContent=a?a.title:pag>=rev.paginas?'Fin del número':pag===1?'Portada':'Contenido del número';$('h-aant').disabled=pag<=1;$('h-asig').disabled=pag>=rev.paginas||actual()===rev.arts.length-1;$('h-leer').disabled=!a;
 [...$('h-lista').querySelectorAll('[data-p]')].forEach(b=>a&&+b.dataset.p===a.p?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'))}
function contar(){if(!rev)return;if(casa&&pag===1){Contador.ver([]);return}const v=[izquierda(pag),derecha(pag)].filter(p=>p&&existe(p)),A=rev.arts.filter(x=>v.some(p=>p>=x.p&&p<x.p+x.np));
 Contador.ver(['n'+rev.id,...A.map(x=>'a'+x.id)],[...(v.includes(rev.paginas)?['n'+rev.id]:[]),...A.filter(x=>v.includes(x.p+x.np-1)).map(x=>'a'+x.id)])}
function asentar(){contar();for(const c of document.querySelectorAll('.hoja:not([hidden]) .cont'))for(let n=+c.style.getPropertyValue('--k');n>1.1&&c.scrollHeight>c.clientHeight+1;)c.style.setProperty('--k',n-=.07);if(!casa||pag>1)ultimas[rev.id]=pag;try{localStorage.setItem('haal-hojear',JSON.stringify(ultimas))}catch{}
 const h=`#hojear-${rev.id}-p${pag}`;if(!casa&&location.hash!==h)try{history.replaceState(null,'',h)}catch{}
 for(const p of[pag-2,pag+2,pag+4]){const q=existe(p)&&rev.P[p-1];if(q&&q.k==='pdf')traer(q.a.id)}}
function mostrar(p){cancelAnimationFrame(cuadro);giro=null;pag=inicioDe(Math.max(1,Math.min(rev.paginas,p)));px=0;py=1e6;pintar();asentar()}
function soltar(fin){const g=giro,x0=g.x,y0=g.y,t0=performance.now(),dur=quieto.matches?0:200+300*Math.abs(fin-x0);
 const paso=ahora=>{if(!rev||giro!==g)return;const u=dur?Math.min(1,Math.max(0,(ahora-t0)/dur)):1,s=u<.5?2*u*u:1-(2-2*u)**2/2;if(u>=1){giro=null;pag=fin<0?g.b:g.a;pintar();asentar();return}
  g.x=x0+(fin-x0)*s;g.y=y0*(1-s)-g.vuelo*Math.sin(Math.PI*s)*(g.base?1:-1);pintar();cuadro=requestAnimationFrame(paso)};cancelAnimationFrame(cuadro);cuadro=requestAnimationFrame(paso)}
// Corta el giro en curso: si no, al asentarse la hoja repondría la dirección anterior
function terminar(){if(!giro)return;cancelAnimationFrame(cuadro);pag=giro.destino;giro=null}
// Gira una hoja hacia la página p (la siguiente, la anterior o el comienzo de otro texto)
function volar(p,dir){terminar();p=inicioDe(p);if(!existe(p)||p===pag){pintar();return}if(z>1){px=dir>0?1e6:-1e6;py=1e6}
 giro={a:dir>0?pag:p,b:dir>0?p:pag,x:dir,y:0,base:1,vuelo:.14,destino:p};soltar(-dir)}
const pasar=dir=>{terminar();if(dir<0&&pag===1){pintar();return}volar(dir>0?siguiente(pag):anterior(pag),dir)};
function articulo(dir){terminar();const n=actual();let p;if(dir>0)p=rev.arts[n+1]?.p;else{const a=rev.arts[n];p=!a?1:inicioDe(a.p)<pag&&pag<rev.paginas?a.p:pag>=rev.paginas?a.p:rev.arts.slice(0,n).findLast(x=>inicioDe(x.p)<pag)?.p||(pag>inicioDe(3)?3:1)}if(p)volar(p,dir)}

/* ---------- Zoom y gestos ---------- */
function acercar(nz,x,y){terminar();nz=Math.max(1,Math.min(5,nz));const cx=x-W/2,cy=y-H/2,k=nz/z;px=cx-(cx-px)*k;py=cy-(cy-py)*k;z=nz;if(z===1)px=py=0;pintar()}
const nivel=()=>Math.max(1.6,Math.min(3,(doble?800:760)/ancho)),alternar=(x,y)=>casa?completa():acercar(z>1.02?1:nivel(),x,y);
const dedos=new Map(),punto=e=>{const r=mesa.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};let gesto=null,toque=0,espera;
mesa.addEventListener('pointerdown',e=>{if(e.button||!rev)return;panel(false);mesa.setPointerCapture(e.pointerId);dedos.set(e.pointerId,punto(e));const p=[...dedos.values()];
 if(p.length===1){terminar();pintar();gesto={tipo:'',x:p[0].x,y:p[0].y,px,py,hora:e.timeStamp}}
 else if(p.length===2&&!casa){giro=null;gesto={tipo:'pinza',d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)||1,mx:(p[0].x+p[1].x)/2,my:(p[0].y+p[1].y)/2,z};pintar()}});
mesa.addEventListener('pointermove',e=>{if(!dedos.has(e.pointerId)||!gesto||!rev)return;dedos.set(e.pointerId,punto(e));const p=[...dedos.values()];
 if(gesto.tipo==='pinza'){if(p.length<2)return;const mx=(p[0].x+p[1].x)/2,my=(p[0].y+p[1].y)/2;px+=mx-gesto.mx;py+=my-gesto.my;gesto.mx=mx;gesto.my=my;acercar(gesto.z*Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)/gesto.d,mx,my);return}
 const dx=p[0].x-gesto.x,dy=p[0].y-gesto.y;
 if(!gesto.tipo){if(Math.hypot(dx,dy)<8)return;if(z>1.02)gesto.tipo='mover';else{const dir=dx<0?1:-1,q=dir>0?siguiente(pag):anterior(pag);if(Math.abs(dy)>Math.abs(dx)||!existe(q)||(dir<0&&pag===1)){gesto.tipo='nada';return}
  gesto.tipo='hoja';gesto.dir=dir;giro={a:dir>0?pag:q,b:dir>0?q:pag,x:dir,y:0,base:gesto.y>H/2?1:0,vuelo:0,destino:pag}}}
 if(gesto.tipo==='mover'){px=gesto.px+dx;py=gesto.py+dy;pintar()}
 if(gesto.tipo==='hoja'&&giro){gesto.f=Math.max(0,Math.min(1,-dx*gesto.dir/(ancho*(doble?1.7:1))));giro.x=gesto.dir*(1-2*gesto.f);giro.y=Math.max(-.45,Math.min(.45,dy/alto))-.05*Math.sin(Math.PI*gesto.f)*(giro.base?1:-1);pintar()}});
const levantar=e=>{if(!dedos.delete(e.pointerId)||!gesto||!rev)return;const g=gesto;
 if(g.tipo==='pinza'){if(!dedos.size){gesto=null;if(z<1.1)acercar(1,0,0)}else{const p=[...dedos.values()][0];gesto={tipo:'mover',x:p.x,y:p.y,px,py}}return}
 gesto=null;
 if(g.tipo==='hoja'&&giro){const pasa=e.type!=='pointercancel'&&(g.f>.3||(e.timeStamp-g.hora<300&&g.f>.06)),fin=pasa?-g.dir:g.dir;giro.destino=fin<0?giro.b:giro.a;soltar(fin)}
 else if(!g.tipo&&e.type==='pointerup'){if(e.timeStamp-toque<320){toque=0;clearTimeout(espera);alternar(g.x,g.y);return}toque=e.timeStamp;const dir=g.x>W*.75?1:g.x<W*.25?-1:0;if(z<=1.02&&dir)espera=setTimeout(()=>rev&&pasar(dir),330)}};
mesa.addEventListener('pointerup',levantar);mesa.addEventListener('pointercancel',levantar);
mesa.addEventListener('wheel',e=>{if(!rev||casa)return;e.preventDefault();const p=punto(e);if(e.ctrlKey||e.metaKey)acercar(z*Math.exp(-e.deltaY/200),p.x,p.y);else if(z>1.02){px-=e.deltaX;py-=e.deltaY;pintar()}},{passive:false});

/* ---------- Panel: contenido y otros números ---------- */
function panel(v){$('h-panel').hidden=!v;for(const k of['cont','nums']){$('h-'+k).setAttribute('aria-expanded',v===k)}if(!v)return;$('h-lista').hidden=v!=='cont';$('h-otros').hidden=v!=='nums';$('h-tit').textContent=v==='cont'?'Contenido':'Todos los números';$('h-cuerpo').scrollTop=0}
const conmutar=k=>()=>panel($('h-'+k).getAttribute('aria-expanded')==='true'?false:k);
function abrir(i,p){rev=armar(i);datos.clear();if(!casa){$('hojear').hidden=false;document.documentElement.style.overflow='hidden'}$('h-num').textContent=`${i.vol}, ${i.num} · ${i.date}`;let s='';
 $('h-lista').innerHTML=rev.arts.map(a=>(a.section!==s?`<h3>${esc(s=a.section)}</h3>`:'')+`<button data-p="${a.p}"><span>${esc(a.title)}<i>${esc(a.authors)}</i></span><b>${a.p}</b></button>`).join('');
 $('h-otros').innerHTML=lista.map(x=>`<button data-n="${esc(x.id)}"${x.id===i.id?' aria-current="true"':''}><img src="data/${esc(x.cover)}" alt=""><b>${esc(x.vol)}, ${esc(x.num)}</b><span>${esc(x.date)}</span></button>`).join('');
 panel(false);pag=p||ultimas[i.id]||1;if(!existe(pag))pag=1;medir();asentar();if(!casa)mesa.focus({preventScroll:true})}
function enCasa(L,id){lista=L;const i=L.find(x=>x.id===id)||L[0],u=ultimas[i.id]||1;cerrar();casa=true;$('e-mesa').append(mesa);$('e-tit').textContent=i===L[0]?'Último número':`${i.vol}, ${i.num}`;$('e-num').textContent=i===L[0]?`${i.vol}, ${i.num}, ${i.date}`:i.date;$('e-dos').textContent=i.title||'';$('e-ind').dataset.issue=i.id;
 abrir(i,pags[i.id]||1);$('e-seguir').hidden=pag>1||u<2;$('e-seguir').textContent='Seguir en la página '+u;$('e-seguir').onclick=()=>{$('e-seguir').hidden=true;volar(u,1)}}
function completa(){terminar();Hojear.salida='';location.hash=`hojear-${rev.id}-p${pag}`}
function cerrar(){if(!rev)return;pags[rev.id]=pag;if(casa){casa=false;$('hojear').insertBefore(mesa,$('hojear').querySelector('.hp'))}else Hojear.ir='hoy';// al salir se vuelve a ese número en la portada
 cancelAnimationFrame(cuadro);clearTimeout(espera);giro=null;rev=null;dedos.clear();$('hojear').hidden=true;document.documentElement.style.overflow=''}
$('h-panel').onclick=e=>{const b=e.target.closest('[data-p],[data-n]');if(!b)return;terminar();if(b.dataset.p){panel(false);const p=inicioDe(+b.dataset.p);volar(p,p>pag?1:-1)}else{Hojear.salida='';location.hash='hojear-'+b.dataset.n;panel(false)}};
$('h-cont').onclick=conmutar('cont');$('h-nums').onclick=conmutar('nums');$('h-cerrar').onclick=()=>panel(false);
$('h-ant').onclick=()=>pasar(-1);$('h-sig').onclick=()=>pasar(1);$('h-aant').onclick=()=>articulo(-1);$('h-asig').onclick=()=>articulo(1);$('h-zoom').onclick=()=>alternar(W*.1,0);
$('e-ant').onclick=()=>pasar(-1);$('e-sig').onclick=()=>pasar(1);$('e-full').onclick=completa;
$('h-salir').onclick=()=>{terminar();location.hash=Hojear.salida||'numero-'+rev.id};$('h-leer').onclick=()=>{terminar();const a=rev.arts[actual()];if(a){Hojear.vuelta=`hojear-${rev.id}-p${pag}`;location.hash='art-'+a.id}};
addEventListener('keydown',e=>{if(!rev||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;if(casa&&(document.activeElement!==mesa||!/^Arrow(Left|Right)$/.test(k)))return;if(k==='Escape'){if(!$('h-panel').hidden)panel(false);else if(z>1)acercar(1,0,0);else $('h-salir').click();return}
 const y={ArrowDown:-80,ArrowUp:80}[k];if(k==='ArrowRight'||k==='PageDown')pasar(1);else if(k==='ArrowLeft'||k==='PageUp')pasar(-1);else if(k==='Home')mostrar(1);else if(k==='End')mostrar(rev.paginas);else if(k==='+')acercar(z*1.25,W/2,H/2);else if(k==='-')acercar(z/1.25,W/2,H/2);else if(y&&z>1){py+=y;pintar()}else return;e.preventDefault()});
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(medir,100)});
Promise.all(['','italic ','700 ','italic 700 '].map(f=>document.fonts.load(f+'20px "Libertinus Serif"'))).then(()=>{document.querySelectorAll('.pg').forEach(c=>c.dataset.p='');if(rev)pintar()}).catch(()=>{});
return{vuelta:'',salida:'',ir:'',cerrar,enCasa,ver(issues,id,p){lista=issues;const i=issues.find(x=>x.id===id);if(!i)return false;if(rev&&!casa&&rev.id===id){if(p&&inicioDe(p)!==pag)mostrar(p)}else{cerrar();abrir(i,p)}return true},
 pagina(i,aid){let p=4;for(const a of i.articles){if(a.id===aid)return p;p+=a.np}return 1}}
})();
