/* Lecturas: cuenta números (n20) y artículos (a282) abiertos al menos 10 segundos, una vez al día por equipo.
   Solo envía totales. La pantalla #lecturas los muestra con la clave de la planilla. */
const Contador=(()=>{
const url=(window.HAAL||{}).contador,$=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const leer=k=>{try{return localStorage.getItem('haal-lec-'+k)}catch{return null}},guardar=(k,v)=>{try{v==null?localStorage.removeItem('haal-lec-'+k):localStorage.setItem('haal-lec-'+k,v)}catch{}};
const dia=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,num=n=>(+n||0).toLocaleString('es-CL');
const pedir=d=>fetch(url,{method:'POST',body:JSON.stringify(d)}).then(r=>r.json());
let vista={},cola=[],envio;
function sumar(texto,tipo){const k=tipo+'-'+texto,antes=leer(k),valor=tipo==='final'?'si':dia(new Date());if(antes===valor)return;guardar(k,valor);cola.push({k,antes,v:{texto,tipo,nuevo:!antes}});clearTimeout(envio);envio=setTimeout(enviar,400)}
function enviar(){while(cola.length){const L=cola.splice(0,4);pedir({accion:'contar',eventos:L.map(x=>x.v)}).then(r=>{if(!r.ok)throw r}).catch(()=>L.forEach(x=>guardar(x.k,x.antes)))}}
const contada=t=>leer('lectura-'+t)===dia(new Date());
function cumplir(t){const x=vista[t];if(!x)return;if(document.hidden){x.reloj=setTimeout(cumplir,5000,t);return}sumar(t,'lectura');if(x.fin)sumar(t,'final')}
// textos: los que están a la vista; finales: aquellos cuya última página se está viendo
function ver(textos,finales=[]){if(!url||leer('editor'))return;for(const t in vista)if(!textos.includes(t)){clearTimeout(vista[t].reloj);delete vista[t]}
 for(const t of textos){if(!vista[t])vista[t]={reloj:setTimeout(cumplir,10000,t),fin:false};if(finales.includes(t)){vista[t].fin=true;if(contada(t))sumar(t,'final')}}}

/* ---------- Pantalla del editor ---------- */
let numeros=[],datos=null;
function abrir(l){numeros=l;ver([]);$('lecturas').hidden=false;scrollTo(0,0);$('l-datos').hidden=!datos;if(!url){$('l-form').hidden=true;$('l-estado').textContent='El contador todavía no está conectado.';return}if(!datos&&leer('editor'))traer(leer('editor'))}
async function traer(clave){$('l-estado').textContent='Buscando las lecturas…';let r;try{r=await pedir({accion:'ver',clave})}catch{$('l-estado').textContent='No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.';return}
 if(!r.ok){if(r.error==='clave')guardar('editor',null);$('l-form').hidden=false;$('l-estado').textContent={clave:'Esa clave no es correcta.',espera:'Demasiados intentos. Prueba de nuevo en 15 minutos.'}[r.error]||'El contador no respondió bien. Inténtalo más tarde.';return}
 guardar('editor',clave);datos=r;$('l-form').hidden=true;$('l-estado').textContent='';$('l-datos').hidden=false;pintar()}
const t=k=>datos.totales[k]||[0,0,0];
function filas(L){const max=Math.max(1,...L.map(x=>x.v[0]));return'<table><thead><tr><th>Texto</th><th>Lecturas</th><th>Equipos</th><th>Al final</th></tr></thead><tbody>'+L.map(x=>`<tr><td>${esc(x.t)}${x.s?`<small>${esc(x.s)}</small>`:''}<i style="width:${x.v[0]/max*100}%"></i></td>${x.v.map(n=>`<td>${num(n)}</td>`).join('')}</tr>`).join('')+'</tbody></table>'}
function pintar(){const N=numeros.map(i=>({t:`${i.vol}, ${i.num}`,s:i.date,v:t('n'+i.id)})),s=j=>N.reduce((a,x)=>a+x.v[j],0);
 $('l-cifras').innerHTML=[['lecturas de números',s(0)],['lecturas llegaron al final',s(2)],['lecturas de artículos',numeros.flatMap(i=>i.articles).reduce((a,x)=>a+t('a'+x.id)[0],0)]].map(([k,v])=>`<div><b>${num(v)}</b><span>${k}</span></div>`).join('');
 const D=Array.from({length:30},(_,i)=>{const d=new Date();d.setDate(d.getDate()-29+i);return dia(d)}),V=D.map(d=>datos.dias[d]||0),m=Math.max(1,...V);
 $('l-dias').innerHTML=V.map((v,i)=>`<i style="height:${v/m*100}%" title="${D[i].split('-').reverse().join('-')}: ${v}"></i>`).join('');$('l-dias').setAttribute('aria-label',`Lecturas de los últimos 30 días: ${num(V.reduce((a,b)=>a+b,0))}. Máximo en un día: ${Math.max(...V)}.`);$('l-max').textContent=`Máximo en un día: ${Math.max(...V)}`;
 $('l-num').innerHTML=filas(N);const sel=$('l-filtro'),antes=sel.value;sel.innerHTML='<option value="">Todos los números</option>'+numeros.map(i=>`<option value="${esc(i.id)}">${esc(i.label)}</option>`).join('');sel.value=antes;articulos()}
const lista=()=>numeros.filter(i=>!$('l-filtro').value||i.id===$('l-filtro').value).flatMap(i=>i.articles.map(a=>({t:a.title,s:`${a.authors||a.section} · ${i.vol}, ${i.num}`,v:t('a'+a.id),a,i}))).sort((x,y)=>y.v[0]-x.v[0]);
function articulos(){const L=lista().filter(x=>x.v[0]);$('l-art').innerHTML=L.length?filas(L.slice(0,60)):'<p>Todavía no hay lecturas de artículos aquí.</p>'}
$('l-filtro').onchange=articulos;$('l-act').onclick=()=>traer(leer('editor'));
$('l-form').onsubmit=e=>{e.preventDefault();traer($('l-clave').value.trim())};
$('l-copiar').onclick=async()=>{const q=[['Número','Fecha','Artículo','Autoría','Lecturas','Equipos distintos','Hasta el final'],...lista().map(x=>[`${x.i.vol}, ${x.i.num}`,x.i.date,x.t,x.a.authors,...x.v])].map(f=>f.map(c=>String(c).replace(/[\t\n]/g,' ')).join('\t')).join('\n');try{await navigator.clipboard.writeText(q);$('l-copiar').textContent='Copiado'}catch{$('l-copiar').textContent='No se pudo copiar'}setTimeout(()=>$('l-copiar').textContent='Copiar para Excel',2500)};
$('l-salir').onclick=()=>{location.hash='numeros'};
return{ver,abrir,cerrar(){$('lecturas').hidden=true},activo:!!url}
})();
