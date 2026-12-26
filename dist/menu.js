// El menú de pausa: cinco letreros colgados del pórtico y, debajo, la tabla de ruta del que está puesto.
// Los nodos viven en index.html y el aspecto en menu.css. Se pone al día al abrir: cerrado no hace nada.
import {arsenal,pesos} from './arsenal.js'
import {cronometro,metros} from './hud.js'
import {tr} from './idioma.js'

export function menu({pausar,estado,audio,say,mapa,mision,camello,interfaz,zoom}){
 const $=id=>document.getElementById(id)
 const ayuda=$('help'),letreros=[...$('senales').querySelectorAll('[role=tab]')],tablas=letreros.map(s=>$(s.getAttribute('aria-controls')))
 const encargos=[...$('tablaTrabajos').querySelectorAll('.encargo')]
 let cual=0,elegida=null,cerca=[]
 // El letrero del mapa no tiene renglones: su tabla es el plano (mapa.js).
 const MAPA=tablas.findIndex(t=>t.id==='barrio'),LINEA=tablas.findIndex(t=>t.id==='tablaLinea')

 const renglones=()=>[...tablas[cual].querySelectorAll('.renglon')].filter(r=>!r.disabled&&!r.closest('[hidden]'))
 // Lo que recibe el foco: el renglón mismo, la hora, la opción puesta o el idioma puesto.
 const mando=r=>r.matches('button,a,summary')?r:r.querySelector('[type=range],:checked,[aria-pressed=true],[data-texto]')
 function resaltar(r){
  if(r===elegida)return
  elegida?.classList.remove('elegida')
  elegida=r;r.classList.add('elegida')
 }
 function escoger(r){resaltar(r);mando(r).focus({preventScroll:true})}
 function poner(i,enLetrero){
  const antes=cual
  cual=(i+letreros.length)%letreros.length
  letreros.forEach((s,k)=>{const si=k===cual;s.setAttribute('aria-selected',si);s.tabIndex=si?0:-1;tablas[k].hidden=!si})
  $('panel').scrollTop=0
  if(cual===MAPA){
   if(antes!==MAPA)mapa.mostrar()
   ;(enLetrero?letreros[cual]:tablas[cual]).focus({preventScroll:true});return
  }
  if(antes===MAPA)mapa.ocultar()
  const lista=renglones(),primero=lista.find(r=>r.classList.contains('inicial'))??lista[0]
  if(enLetrero){resaltar(primero);letreros[cual].focus({preventScroll:true})}else escoger(primero)
 }
 // Las tablas lado a lado del letrero (En línea). En el celular van apiladas y se recorren como una sola.
 const columnas=()=>[...tablas[cual].querySelectorAll('.columna')].filter(c=>!c.hidden)
 function irA(r){escoger(r);r.scrollIntoView({block:'nearest'})}
 function mover(d){
  let lista=renglones()
  const cols=columnas(),col=elegida.closest('.columna')
  if(col&&cols.every(c=>c.offsetWidth)&&new Set(cols.map(c=>c.offsetLeft)).size>1)lista=lista.filter(r=>col.contains(r))
  irA(lista[(lista.indexOf(elegida)+d+lista.length)%lista.length])
 }
 // ←/→ pasan a la otra tabla; entre las frases rápidas, primero de una a otra.
 function pasar(r,d){
  const lista=renglones(),vecina=lista[lista.indexOf(r)+d]
  if(r.matches('.frase')&&vecina?.matches('.frase'))return irA(vecina)
  const cols=columnas(),otra=cols[cols.indexOf(r.closest('.columna'))+d],destino=otra?lista.filter(x=>otra.contains(x)):[]
  if(destino.length)irA(destino.find(x=>x.classList.contains('inicial'))??destino[0])
 }
 // Los lados cambian el valor del renglón. En el idioma sólo pasan el foco: escogerlo recarga la página.
 function cambiar(r,d){
  const rango=r.querySelector('[type=range]'),radios=[...r.querySelectorAll('[type=radio]')],fichas=[...r.querySelectorAll('[data-idioma]')]
  const siguiente=(lista,k)=>lista[(k+d+lista.length)%lista.length]
  if(rango){
   // La hora da la vuelta a medianoche; lo demás se detiene en sus topes.
   const v=rango.valueAsNumber+d*Number(rango.step)
   rango.valueAsNumber=rango.id==='hora'?(v+24)%24:Math.round(Math.max(Number(rango.min),Math.min(Number(rango.max),v))*100)/100
   rango.dispatchEvent(new Event('input',{bubbles:true}))
  }else if(radios.length){const q=siguiente(radios,radios.findIndex(q=>q.checked));q.click();q.focus({preventScroll:true})}
  else if(fichas.length)siguiente(fichas,Math.max(0,fichas.indexOf(document.activeElement))).focus({preventScroll:true})
  else if(r===$('menuSonido'))r.click()
  else if(r.closest('.columna'))pasar(r,d)
 }

 const decir=(id,t)=>{$(id).textContent=t}
 const oir=()=>{const {sonido}=estado();decir('menuOido',tr(sonido?'Encendido':'Apagado'));$('menuSonido').setAttribute('aria-pressed',sonido)}
 const verZoom=v=>decir('zoomTexto',tr('{n} %',{n:Math.round(v*100)}))
 function alDia(){
  const {vida,volante,limpia,zoom:escala}=estado(),q=mision.cartel(),turno=!q&&camello.activo?camello.cartel():null,va=q||turno
  decir('menuPlata',pesos(arsenal.plata));decir('menuVida',tr('Vida {n}',{n:Math.round(vida)}))
  $('menuLibres').querySelector('b').textContent=mision.libres
  $('menuLibres').querySelector('small').textContent=tr(mision.libres===1?'encargo':'encargos')
  oir()
  $('zoomMapa').value=escala;verZoom(escala)
  decir('menuInterfaz',tr(limpia?'Mostrar la interfaz':'Ocultar la interfaz'))
  for(const k of ['menuSeguir','menuDejar','menuEncargo'])$(k).hidden=!va
  $('menuCamellar').hidden=!!va||!volante;$('menuPuntos').hidden=!!va||volante
  if(va){
   decir('menuDejar',tr(q?'Cancelar encargo':'Terminar turno'))
   const s=va.segundos,notas=[va.nota]
   if(va.x!=null)notas.push(metros(va.dist))
   if(s!=null)notas.push(s<0?tr('tarde'):tr('Tiempo')+' '+cronometro(s))
   notas.push(q?tr('Paga')+' '+pesos(q.pago):tr('Turno')+' '+pesos(turno.ganado))
   $('menuEncargo').querySelector('b').textContent=va.grande
   $('menuEncargo').querySelector('span').textContent=notas.join(' · ')
  }
  cerca=va?[]:mision.lista().slice(0,encargos.length)
  encargos.forEach((r,i)=>{
   const e=cerca[i];r.hidden=!e
   if(!e)return
   r.querySelector('b').textContent=e.titulo
   r.querySelector('i').textContent=pesos(e.pago);r.querySelector('small').textContent=metros(e.dist)
  })
 }

 // Lo que sigue en la calle cierra primero la pausa: así el aviso se ve y el juego no queda detenido.
 const enLaCalle=(id,f)=>{$(id).onclick=()=>{pausar();f?.()}}
 // Los encargos cercanos, vistos en el plano.
 $('menuPuntos').onclick=()=>{poner(MAPA);mapa.enfocar(cerca)}
 enLaCalle('menuInterfaz',interfaz)
 $('zoomMapa').oninput=e=>{const v=Number(e.target.value);zoom(v);verZoom(v)}
 enLaCalle('menuSeguir');enLaCalle('menuCamellar',camello.alternar)
 enLaCalle('menuDejar',()=>mision.cartel()?mision.cancelar():camello.alternar())
 encargos.forEach((r,i)=>{r.onclick=()=>{
  const {nombre,titulo,x,z}=cerca[i]
  pausar();mapa.marcar([nombre,titulo,x,z])
  say(tr('{nombre} quedó en el mapa',{nombre}))
 }})
 $('menuSonido').onclick=()=>{audio();oir()}
 $('controles').addEventListener('toggle',()=>{if($('controles').open)$('panel').scrollTop=$('controles').offsetTop})
 letreros.forEach((s,i)=>{s.onclick=()=>poner(i)})
 for(const b of ayuda.querySelectorAll('.paso'))b.onclick=()=>{const r=b.closest('.renglon');escoger(r);cambiar(r,Number(b.dataset.paso))}

 ayuda.addEventListener('focusin',e=>{const r=e.target.closest('.renglon');if(r)resaltar(r)})
 ayuda.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||e.buttons)return
  const r=e.target.closest('.renglon')
  if(r&&r!==elegida)escoger(r)
 })
 // La navegación de la pausa: la usan el teclado y el mando (mando.js). false si la tecla no era de aquí.
 // La sala se repinta sola: el renglón escogido puede haber desaparecido.
 function asegurar(){if(!ayuda.contains(document.activeElement))escoger(ayuda.contains(elegida)&&!elegida.closest('[hidden]')?elegida:renglones()[0])}
 function navegar(code,repetida){
  // En el mapa las flechas son del plano (mapa.js): aquí sólo cambian de letrero.
  const enMapa=cual===MAPA
  if(!enMapa)asegurar()
  const letrero=letreros.includes(document.activeElement),lado={ArrowLeft:-1,ArrowRight:1}[code],alto={ArrowUp:-1,ArrowDown:1}[code]
  if(code==='KeyQ'||code==='KeyE'){if(!repetida)poner(cual+(code==='KeyE'?1:-1))}
  else if(enMapa){if(!letrero||!lado)return false;poner(cual+lado,true)}
  else if(alto){if(letrero)escoger(elegida);else mover(alto)}
  else if(lado){if(letrero)poner(cual+lado,true);else cambiar(elegida,lado)}
  else return false
  return true
 }
 // En captura: Enter también abre el chat de la sala, y aquí sólo debe activar el renglón. Esc y P siguen hasta juego.js.
 addEventListener('keydown',e=>{
  // En el buscador del mapa las teclas son texto y Enter es suyo.
  if(ayuda.hidden||e.metaKey||e.ctrlKey||e.altKey||e.target.matches?.('[type=search]'))return
  // En los campos de la sala pasa lo mismo, salvo ↑↓, que cambian de renglón, y Esc, que primero suelta el campo.
  if(e.target.matches?.('[data-texto]')){
   if(e.code==='Escape'){letreros[cual].focus({preventScroll:true});e.preventDefault();e.stopPropagation();return}
   // ← con el cursor al principio ya no mueve el texto: vuelve a la otra tabla.
   const alBorde=e.code==='ArrowLeft'&&e.target.selectionStart===0&&e.target.selectionEnd===0
   if(!alBorde&&!['ArrowUp','ArrowDown'].includes(e.code))return
  }
  if(navegar(e.code,e.repeat))e.preventDefault()
  else if(['Enter','NumpadEnter','Space'].includes(e.code))e.stopPropagation()
 },true)

 return {
  abrir(){$('controles').open=false;alDia();poner(0)},
  // Minimapa, G y cruceta arriba abren la pausa directo en el mapa; «Jugar en línea», en su letrero.
  verMapa(){poner(MAPA)},
  verLinea(){poner(LINEA)},
  navegar,
  // El botón A.
  elegir(){asegurar();document.activeElement.click()},
  // El botón B retrocede un nivel. false: ya estaba en el primero y hay que salir.
  volver(){
   const seccion=$('controles')
   if(!seccion.open)return false
   seccion.open=false;escoger(seccion.querySelector('.renglon'))
   return true
  },
  // Qué botones sirven en el renglón escogido: A elegir, C cambiar, R desplazar.
  get pie(){
   const r=elegida,cambia=!!r.querySelector('[type=range],[type=radio],[data-idioma]')||r===$('menuSonido')||columnas().length>1
   return (r.querySelector('[type=range],[type=radio]')?'':'A')+(cambia?'C':'')+($('controles').open?'R':'')
  }
 }
}
