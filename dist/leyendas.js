// Lo del mando que cargan todos: qué leyendas se muestran y cuándo se baja mando.js. Es sólo para computador.
import {telefono} from './telefono.js'
import {tr} from './idioma.js'

// ---- Leyendas según lo último que se usó: body.mando ----
// Las fijas van con las dos versiones y el CSS muestra una. Los textos sueltos se eligen con segun().
export let usando=false
export const usar=mando=>{usando=mando}
export const segun=(teclas,botones)=>usando?botones:teclas
// La cruceta se dibuja por CSS (index.html): sin letra que leer, necesita su nombre.
const cruceta=b=>b==='↑'?tr('Cruceta arriba'):b==='↓'?tr('Cruceta abajo'):b==='←'?tr('Cruceta izquierda'):b==='→'?tr('Cruceta derecha'):
 b==='↕'?tr('Cruceta arriba y abajo'):b==='↔'?tr('Cruceta izquierda y derecha'):''
export const glifo=b=>{const n=cruceta(b);return '<kbd class="solo-mando" data-b="'+b+'"'+(n?' role="img" aria-label="'+n+'"':'')+'></kbd>'}
export const doble=(teclas,botones)=>'<span class="solo-teclas">'+teclas+'</span><span class="solo-mando">'+botones+'</span>'

// Los avisos que nombran un botón lo escriben entre corchetes ([Y]) y aquí se vuelve su dibujo; lo demás entra como texto.
const BOTONES=/\[(LB|RB|LT|RT|L3|Menu|A|B|X|Y|↑|↓|←|→)\]/g
export const conGlifos=html=>html.replace(BOTONES,(_,b)=>glifo(b))
export function escribir(nodo,texto){
 if(!texto.includes('[')){if(nodo.textContent!==texto)nodo.textContent=texto;return}
 if(nodo.escrito===texto&&nodo.firstElementChild)return
 nodo.escrito=texto;nodo.textContent=''
 texto.split(BOTONES).forEach((t,i)=>{
  if(!(i%2)){nodo.append(t);return}
  const k=nodo.ownerDocument.createElement('kbd'),n=cruceta(t)
  k.dataset.b=t
  if(n){k.setAttribute('role','img');k.setAttribute('aria-label',n)}
  nodo.append(k)
 })
}

// Una tableta Android en modo escritorio no dice ser Android, pero sólo tiene dedos. Un portátil táctil también tiene ratón.
const hay=q=>!!globalThis.matchMedia?.(q).matches
const conMando=typeof globalThis.HTMLElement==='function'&&!telefono&&!(hay('(pointer:coarse)')&&!hay('(any-pointer:fine)'))
// mando.js, cuando aparece el primer control. Sin control, o en celular y tableta, nunca se baja.
export const mandoListo=new Promise(listo=>{
 if(!conMando)return
 const bajar=()=>listo(import('./mando.js'))
 let ya=false;try{ya=Array.from(navigator.getGamepads()).some(Boolean)}catch{}
 if(ya)bajar();else addEventListener('gamepadconnected',bajar,{once:true})
})
