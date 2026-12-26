import {abreviar,rotulable,rotular,reservar,distancia,colorMapa} from './cartografia.js'
import {interiorMapa} from './cobertura.js'
import {bloquesPintados} from './sueloPintado.js'
import {lejana} from './relieve.js'
import {$,horaLocal,mobile} from './render.js'
import {descomprimir} from './chico.js'
import {tr} from './idioma.js'
import {TONOS} from './hud.js'
import {doble,glifo,segun} from './leyendas.js'
const partida=['Balcony 93','Carrera 16',5.45,-140.25,-1.45,.13]
const chico=[
 ['Esquina de la 93','Carrera 16',.45,4.97,-.12,.21],
 ['Terraza de BBC','Calle 93B',-9,-223.89,-.97,.06],
 ['Centro 93','Avenida 15',87.13,-71.52,.91,.12]
]
// Los únicos lugares con punto en el mapa: sitios conocidos en zonas trabajadas a detalle. Los
// demás conservan su enlace directo (?lugar=…) y salen sólo al buscarlos por nombre.
const conPunto=new Set([
 'Aeropuerto El Dorado · Fontibón','Avioneta · El Dorado, aviación general','Avioneta · pista de Guaymaral',
 'Plaza de Bolívar · La Candelaria','Acceso a Monserrate · Santa Fe','Teleférico y funicular de Monserrate','Sendero de Monserrate',
  'Monserrate · estación del teleférico','Santuario de Monserrate · Santa Fe','Santuario de Guadalupe · Santa Fe','Museo Nacional · Santa Fe',
 'Plaza de Lourdes · Chapinero','El Campín · Teusaquillo','Parque Simón Bolívar · Teusaquillo',
 'Biblioteca Virgilio Barco','Parque de los Novios · Barrios Unidos','Plaza Fundacional de Suba',
 'Colina Campestre','Portal del Norte · Usaquén','20 de Julio · San Cristóbal','Portal del Tunal · Tunjuelito',
 'Chicó','Parque de la 93','Parque El Virrey','Museo del Chicó','Zona T','Centro Comercial Andino',
 'Centro Felicidad','La Tavola · Parque Japón','Gimnasio Moderno','Quinta Camacho','Unilago',
 'Metro · Estación 16','Metro · Héroes','Puente de la calle 100','El Pedregal','Bonaventto','Teleport',
 'Santa Ana','Centro Comercial Santa Ana','Hacienda Santa Bárbara','Plaza de Usaquén','Fundación Santa Fe','Mirador de La Calera','Peaje Los Patios'
])

// El atlas usa la misma proyección local y las mismas vías que la simulación.
const ancho=43200,medioZ=4300,mitad=ancho/2
const limitar=(v,a,b)=>Math.min(b,Math.max(a,v))
const normalizar=v=>v.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim()
const clave=(x,z)=>Math.floor(x/130)+','+Math.floor(z/130)
const punto=(el,x,y)=>{el.style.left=x+'px';el.style.top=y+'px'}
// Zonas del atlas con los tonos del minimapa: 3 es agua; 1, 2 y 4, verdes; el resto, manzana.
const tonoZona=t=>t===3?TONOS.agua:t===1||t===2||t===4?TONOS.parque:TONOS.manzana
// El dibujo ya hecho (fondo) mide 2304 px para los 43,2 km: hasta aquí en píxeles de pantalla por metro; más cerca, trazos.
const RASTER=.06,LADO=1024
const mezcla=(a,b,t)=>'rgb('+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t))+')'
// Ancho de plano para el que están pensados los saltos de zoom: en uno más ancho se ve más ciudad, no más grande.
const BASE=640
// El encuadre de «toda la ciudad», más ceñido que los datos: de Guaymaral a Usme.
const CIUDAD={x:-3500,z:2500,alto:37000}
const crear=(tag,txt,cls)=>{
 const el=document.createElement(tag)
 if(txt!=null)el.textContent=txt
 if(cls)el.className=cls
 return el
}
// El atlas de Chicó viene recortado 44 m antes de donde empieza el de la ciudad, y en el plano quedaba una franja
// sin calles ni parques en todo el contorno: lo que llega al corte se estira hasta el otro lado.
function coser(vias,zonas){
 const sale=([x,z])=>[Math.abs(x)===2900&&z>=-3015&&z<=2785?Math.sign(x):0,Math.abs(x)<=2900?z===2785?1:z===-3015?-1:0:0]
 for(const [,anillo] of zonas)for(const q of anillo){const [u,v]=sale(q);q[0]+=u*44;q[1]+=v*44}
 for(const [,,path] of vias)for(const final of [false,true]){
  if(path.length<2)continue
  const q=path.at(final?-1:0),a=path.at(final?-2:1),[u,v]=sale(q),dx=q[0]-a[0],dz=q[1]-a[1]
  const paso=u?44/(u*dx):v?44/(v*dz):0
  // Una vía casi paralela al corte no se alarga más de 120 m.
  if(!(paso>0))continue
  const k=Math.min(paso,120/Math.hypot(dx,dz))
  path[final?'push':'unshift']([q[0]+dx*k,q[1]+dz*k])
 }
}
async function prepararAtlas([vias,zonas,lugares],barrios){
 coser(vias,zonas)
 const unilago=lugares.find(p=>p[0]==='Unilago')
 if(unilago)unilago.splice(1,5,'Avenida Carrera 15',96.39,1536.3,-1.57,.09)
 lugares.push(['Centro Comercial Andino','Calle 82',405.4,1103.65,1.322,.23],['Sigma','Carrera 19',-272,-552,.302,.55],['Cerros Orientales','Calle 100',420,-989,1.57,.094],['Torre 90','Calle 90',-112,289,1.236,.38],['Teleport','Usaquén',922,-2462,.961,.56],['Subida de la 72','Los Rosales',1582,2400.7,1.765,.10])
 lugares.push(['Juegos infantiles','Parque de la 93',518.9,-181.7,.68,-.045],['Costado oriental del parque','Carrera 11A',542.9,-158.6,.62,.17],['Museo El Chicó','Carrera 7',944,-45,Math.PI/2,.05],['Porterías de la 93','Calle 93A',869.54,-142.8,0,.1])
 lugares.push(['Antejardines','Chicó Oriental',846.52,-221.62,2.265,-.05],['Quintessence Museo','Calle 92',1083,133,.33,.61],['Torre de la 94','Carrera 10',723,-361,1.21,.48],['Bicicletas compartidas','Chicó Oriental',934,-202,-.78,.02])
 // Paradas que también se pueden buscar por su nombre comercial.
 lugares.push(...[["DoubleTree","Transversal 21 con Calle 98",-627.3,-721.6,1.2602,0.372],["Parque 96","Transversal 21",-548.7,-505.3,-1.8873,0.383],["Universidad Antonio Nariño","Transversal 21",-569.9,-544.7,0.6115,0.24],["Parque de Navarra","Calle 97",-600.4,-600,-0.6372,0.3],["Nodo 97","Calle 97",-505.6,-631.8,-0.3871,0.44],["Loft 97","Calle 97",-456.5,-648.8,-0.312,0.43],["Nove","Calle 97 con Transversal 19A",-411.8,-663.3,-0.9606,0.39],["Ozum","Transversal 19A",-391.5,-587.9,1.3998,0.34],["Casa Chicó","Transversal 21",-541.8,-455,0.5692,0.38],["Botánika","Calle 97",-622.3,-599.2,-2.9905,0.44],["OXXO","Calle 90",55.1,293.05,3.14,0.078],["GNB","Calle 90",74.2,293.26,3.14,0.117],["Ciclorruta","Calle 100",-502,-876.85,1.26,-0.21],["Davivienda","Carrera 15",102.92,-267.11,1.57,0.124],["Farmatodo","Carrera 13",364.02,-120.47,1.57,0.125],["Andrés Exprés","Chicó",258.1,-231.45,3.14,0.104],["Pet Gourmet","Carrera 15",88,321.2,-1.57,0.09],["Pepe Ganga","Chicó",219.9,-135.9,3.14,0.088],["Torres Ciien","Occidente",-1630,-560,0.7,0.05],["El Pedregal","Calle 100",1161,-1159,1.765,0.31]])
 const red=new Map(),nombres=new Map(),ejes=Array.from({length:4},()=>new Path2D())
 const fondo=document.createElement('canvas')
 const g=fondo.getContext('2d',{alpha:false})
 fondo.width=fondo.height=2304
 g.scale(fondo.width/ancho,fondo.height/ancho)
 g.translate(mitad,mitad-medioZ)
 g.fillStyle=TONOS.fondo;g.fillRect(-mitad,medioZ-mitad,ancho,ancho)
 // El suelo pintado de pasto o tierra (sueloPintado.js) va debajo de las zonas verdes.
 const pasto=new Path2D(),tierra=new Path2D()
 for(const [x,z,c,alto] of bloquesPintados(true))(c===2?tierra:pasto).rect(x,z,16,alto)
 g.fillStyle=TONOS.parque;g.fill(pasto)
 g.fillStyle=TONOS.tierra;g.fill(tierra)
 for(const [tipo,anillo] of zonas){
  g.beginPath()
  for(const [x,z] of anillo)g.lineTo(x,z)
  g.closePath()
  g.fillStyle=tonoZona(tipo)
  g.fill()
 }
 const incluir=interiorMapa
 let pendientes=0
 for(const [tipo,nombre,path] of vias){
  if(++pendientes%4096===0)await new Promise(resolve=>setTimeout(resolve,0))
  if(path.length<2)continue
  const eje=ejes[limitar(tipo,0,3)],via=nombre||'Vía local'
  eje.moveTo(...path[0])
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i]
   eje.lineTo(u,v)
   const dx=u-x,dz=v-z,long=dx*dx+dz*dz
   if(!long)continue
   const seg={x,z,dx,dz,long,via,tipo}
   const n=Math.ceil(Math.sqrt(long)/75)
   for(let k=0;k<=n;k++){
    const X=x+dx*k/n,Z=z+dz*k/n
    if(!incluir(X,Z))continue
    const key=clave(X,Z)
    if(!red.has(key))red.set(key,new Set())
    red.get(key).add(seg)
   }
   if(!nombre||!incluir(x+dx*.5,z+dz*.5))continue
   if(!nombres.has(via))nombres.set(via,{via,clave:normalizar(via),mejor:seg,tramos:[]})
   const grupo=nombres.get(via)
   grupo.tramos.push(seg)
   if(long>grupo.mejor.long)grupo.mejor=seg
  }
 }
 // Tinta hipsométrica, curvas a intervalos de 50 m y sombra del relieve.
 const topo=document.createElement('canvas')
 topo.width=topo.height=580
 const tc=topo.getContext('2d'),img=tc.createImageData(580,580)
 for(let j=0;j<580;j++)for(let i=0;i<580;i++){
  const x=i*ancho/580-mitad,z=j*ancho/580-mitad+medioZ,a=lejana(x,z)
  // El relieve lejano cubre de -19,2 a 14,4 km en x: más allá repite el borde en franjas, así que se desvanece.
  const borde=limitar(Math.min(x+19200,14400-x,z-medioZ+mitad,medioZ+mitad-z)/5000,0,1)
  if(a<18||!borde)continue
  const u=lejana(x+10,z)-a,v=lejana(x,z+10)-a
  const luz=limitar(.45+.045*(u+v),0,1)
  const curva=~~(a/50)!==~~((a+u)/50)||~~(a/50)!==~~((a+v)/50)
  const k=(j*580+i)*4
  img.data[k]=30+22*luz+(curva?12:0)
  img.data[k+1]=38+48*luz+(curva?14:0)
  img.data[k+2]=68+26*luz+(curva?14:0)
  img.data[k+3]=borde*Math.min(230,4*(a-18))
 }
 tc.putImageData(img,0,0);g.drawImage(topo,-mitad,medioZ-mitad,ancho,ancho)
 g.lineCap='round';g.lineJoin='round'
 for(let i=0;i<4;i++){
  g.strokeStyle=[TONOS.local,TONOS.local,TONOS.colectora,TONOS.avenida][i]
  g.lineWidth=[5.6,7.7,10,13.5][i]
  g.stroke(ejes[i])
 }
 // Los saltos usan el punto más próximo de la línea, no el nodo más cercano.
 function proyectar(x,z,conjunto=null){
  const segmentos=conjunto||new Set()
  if(!conjunto)for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const c=red.get(clave(x+i*130,z+j*130))
   if(c)for(const s of c)segmentos.add(s)
  }
  let mejor=conjunto?Infinity:130*130,resultado=null
  for(const {x:a,z:b,dx,dz,long,via} of segmentos){
   const t=limitar(((x-a)*dx+(z-b)*dz)/long,0,1)
   const X=a+t*dx,Z=b+t*dz,d=(X-x)**2+(Z-z)**2
   if(d<mejor&&incluir(X,Z)){
    mejor=d
    resultado=[via,'',X,Z,Math.atan2(dx,-dz),.065]
   }
  }
  return resultado
 }
 const calles=[...nombres.values()].sort((a,b)=>b.mejor.tipo-a.mejor.tipo||b.mejor.long-a.mejor.long)
 // Los trazos de cada sector se arman una sola vez; redibujar es pintar los que se ven.
 const trozos=new Map(),huellas=new WeakMap()
 const trozo=(x,z)=>{
  const k=Math.floor(x/LADO)*1024+Math.floor(z/LADO)
  let t=trozos.get(k)
  if(!t)trozos.set(k,t={vias:Array.from({length:4},()=>new Path2D()),suelo:new Map(),fin:[]})
  return t
 }
 // Lo más grande que un sector se pinta siempre; lo demás asoma a lo sumo medio sector por fuera del suyo.
 const grandes=new Map(),largas=Array.from({length:4},()=>new Path2D())
 const mancha=(mapaTonos,tono)=>{let c=mapaTonos.get(tono);if(!c)mapaTonos.set(tono,c=new Path2D());return c}
 for(const [x,z,c,alto] of bloquesPintados(true))mancha(trozo(x,z).suelo,c===2?TONOS.tierra:TONOS.parque).rect(x-.5,z-.5,17,alto+1)
 for(const [tipo,anillo] of zonas){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,area=0
  for(let i=0;i<anillo.length;i++){
   const [x,z]=anillo[i],[u,v]=anillo[(i+1)%anillo.length]
   x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);area+=x*v-u*z
  }
  const c=mancha(x1-x0>LADO||z1-z0>LADO?grandes:trozo((x0+x1)/2,(z0+z1)/2).suelo,tonoZona(tipo))
  // Todos los anillos giran igual: dos que se pisan no se abren un hueco.
  const ring=area<0?[...anillo].reverse():anillo
  c.moveTo(...ring[0]);for(let i=1;i<ring.length;i++)c.lineTo(...ring[i]);c.closePath()
 }
 for(const [tipo,,path] of vias){
  if(++pendientes%4096===0)await new Promise(resolve=>setTimeout(resolve,0))
  const i=limitar(tipo,0,3)
  let antes=null
  for(let k=1;k<path.length;k++){
   const [x,z]=path[k-1],[u,v]=path[k]
   const t=Math.abs(u-x)>LADO||Math.abs(v-z)>LADO?null:trozo((x+u)/2,(z+v)/2),trazo=t?t.vias[i]:largas[i]
   if(!t||t!==antes)trazo.moveTo(x,z)
   trazo.lineTo(u,v);antes=t
  }
 }
 // Pinta lo que se ve con vectores: nítido a cualquier zoom. Los anchos y los tonos pasan sin saltos de los del
 // fondo (lejos) a los del minimapa (cerca). Devuelve los tramos para rotular, sólo si se piden.
 function detalle(g,cx,cz,w,h,s,sectores=[],conTramos=true,dpr=1){
  const vistos=new Set(),X=w/(2*s),Z=h/(2*s)
  if(conTramos)for(let i=Math.floor((cx-X)/130)-1;i<=Math.floor((cx+X)/130)+1;i++){
   for(let j=Math.floor((cz-Z)/130)-1;j<=Math.floor((cz+Z)/130)+1;j++){
    const grupo=red.get(i+','+j)
    if(grupo)for(const seg of grupo)vistos.add(seg)
   }
  }
  const aqui=[]
  const M=LADO/2
  for(let i=Math.floor((cx-X-M)/LADO);i<=Math.floor((cx+X+M)/LADO);i++)
  for(let j=Math.floor((cz-Z-M)/LADO);j<=Math.floor((cz+Z+M)/LADO);j++){
   const t=trozos.get(i*1024+j)
   if(t)aqui.push(t)
  }
  g.save();g.translate(w/2,h/2);g.scale(s,s);g.translate(-cx,-cz)
  g.fillStyle=TONOS.fondo;g.fillRect(cx-X-1,cz-Z-1,2*X+2,2*Z+2)
  g.drawImage(topo,-mitad,medioZ-mitad,ancho,ancho)
  // Por tono y no por sector: el agua queda encima de los parques, y éstos de las manzanas.
  for(const tono of [TONOS.tierra,TONOS.manzana,TONOS.parque,TONOS.agua]){
   g.fillStyle=tono
   const c=grandes.get(tono)
   if(c)g.fill(c)
   for(const t of aqui){const c=t.suelo.get(tono);if(c)g.fill(c)}
  }
  // Las huellas ya cargadas del juego no requieren consultar más sectores.
  if(s>.26){
   g.lineWidth=.85/s;g.strokeStyle=TONOS.borde
   for(const d of sectores){
    let capas=huellas.get(d)
    if(!capas){
     capas=[new Path2D(),new Path2D()]
     for(const [,,alto,r] of d[1]){
      if(!r.length)continue
      const trazo=capas[alto>5?1:0]
      trazo.moveTo(...r[0])
      for(let i=1;i<r.length;i++)trazo.lineTo(...r[i])
      trazo.closePath()
     }
     huellas.set(d,capas)
    }
    for(let i=0;i<2;i++){
     g.fillStyle=i?TONOS.alta:TONOS.manzana
     g.fill(capas[i]);g.stroke(capas[i])
    }
   }
  }
  g.lineCap=g.lineJoin='round'
  // 0 donde termina el fondo y 1 de cerca.
  const t=limitar((s-RASTER)/(.2-RASTER),0,1)
  // En píxeles: el mínimo de cada tipo de vía y su ancho real.
  const gruesos=[5.6,7.7,10,13.5].map((lejos,i)=>{
   const minimo=[0,0,.8,1.7][i]*(1-t)+(1+i*.45)*t
   return Math.max(minimo,(lejos+([4.2,6.5,8.5,11][i]-lejos)*t)*s)
  })
  const colores=[0,1,2,3].map(i=>i===3?TONOS.calle:i===2?mezcla(TONOS.colectora,TONOS.calle,t):s>.5?TONOS.calle:TONOS.local)
  for(let borde=1;borde>=0;borde--)for(let i=0;i<4;i++){
   // Sin orilla de lejos, y las de barrio se omiten si no llegan a medio píxel.
   if(borde&&!t||gruesos[i]*dpr<.5)continue
   g.strokeStyle=borde?TONOS.orilla:colores[i]
   g.lineWidth=(gruesos[i]+borde*1.85*t)/s
   g.stroke(largas[i])
   for(const q of aqui)g.stroke(q.vias[i])
  }
  g.restore()
  return vistos
 }
 return {fondo,ejes,lugares,calles,proyectar,barrios,detalle}
}

function nombreVia(v){
 return v.trim().replace(/^((ak|kr|cra|cr|carrera)|ac|cll?|calle)\.?\s*(?=\d)/,(_,a,b)=>b?'carrera ':'calle ')
}
function ejesCruce(valor){
 const partes=valor.split(/\s*(?:#|&|\bcon\b|\band\b|\bx\b)\s*/)
 if(partes.length!==2||!partes[0]||!partes[1])return
 const claves=partes.map(nombreVia)
 for(let i=0;i<2;i++)if(/^\d/.test(claves[i])){
  const calle=claves[1-i].includes('carrera')||(!claves[1-i].includes('calle')&&i===1)
  claves[i]=(calle?'calle ':'carrera ')+claves[i]
 }
 return claves
}
// Una búsqueda nueva reconstruye el cruce aunque se trate de la misma esquina.
function marcaDelCruce(d,marca){
 return d?.[1]==='Cruce'&&marca?.[1]==='Cruce'&&
  Math.hypot(d[2]-marca[2],d[3]-marca[3])<.01?marca:d
}
function cruce(valor,calles,px,pz,lugares=[]){
 const claves=ejesCruce(valor)
 if(!claves)return
 const [a,b]=claves.map(k=>calles.filter(c=>c.clave===k||c.clave==='avenida '+k))
 let cerca=Infinity,resultado
 for(const A of a)for(const B of b)for(const u of A.tramos)for(const v of B.tramos){
  const dx=v.x-u.x,dz=v.z-u.z,d=u.dx*v.dz-u.dz*v.dx
  if(!d)continue
  const t=(dx*v.dz-dz*v.dx)/d,k=(dx*u.dz-dz*u.dx)/d
  if(t<0||t>1||k<0||k>1)continue
  const x=u.x+t*u.dx,z=u.z+t*u.dz,dist=(x-px)**2+(z-pz)**2
  if(dist<cerca&&interiorMapa(x,z)){
   cerca=dist
   resultado=[abreviar(A.via)+' con '+abreviar(B.via),'Cruce',x,z,Math.atan2(u.dx,-u.dz),.065]
  }
 }
 // Una calle peatonal puede faltar en la red vehicular. Conservar la
 // parada verificada si su dirección contiene explícitamente el cruce.
 if(!resultado)for(const lugar of lugares){
  const ejes=ejesCruce(normalizar(lugar[1]))
  if(ejes&&claves[0]!==claves[1]&&claves.every(k=>ejes.includes(k)))return lugar
 }
 return resultado
}

// Los datos del mapa quedan en español y se comparan así; esto es sólo lo que se
// lee. En un cruce se traduce la unión, porque las vías conservan su nombre.
function traducir(t){
 const s=tr(t),[a,b]=t.split(' con ')
 return s===t&&b?tr('{a} con {b}',{a,b}):s
}
const nombreDe=d=>traducir(d[0]),zonaDe=d=>traducir(d[1])
// En inglés una vía genérica («Vía de servicio») aparece también por su traducción.
const viaTraducida=(via,q)=>{const s=tr(via);return s!==via&&normalizar(s).includes(q)}

export function mapa(p,cambiar,viajar,paradas=[],extras=()=>[],sectores=()=>[]){
 const modal=$('#barrio'),foto=$('#vistaMapa'),list=$('#paradas'),aqui=$('#aqui')
 const panel=$('#atlas'),luz=$('#luz'),cerrar=$('#cerrarMapa'),pie=$('#columna .pie')
 const busqueda=crear('input')
 busqueda.type='search';busqueda.id='buscarVia';busqueda.placeholder=tr('Buscar lugar o vía');busqueda.autocomplete='off'
 busqueda.setAttribute('aria-label',tr('Buscar lugar o vía'))
 list.before(busqueda)
 const barra=crear('div',null,'accionesAtlas'),inicio=crear('button',tr('Volver al inicio')),quitarMarca=crear('button',tr('Quitar marca'))
 quitarMarca.hidden=true
 luz.before(barra);barra.append(inicio,luz,quitarMarca)
 const canvas=crear('canvas'),g=canvas.getContext('2d'),pines=crear('div',null,'puntosAtlas')
 const texto=crear('div',null,'estadoAtlas'),tooltip=crear('div',null,'viaAtlas')
 const escala=crear('span'),flecha=crear('span','N','norteAtlas')
 escala.className='metrosAtlas';texto.setAttribute('role','status')
 canvas.setAttribute('aria-label',tr('Elige una vía en el mapa'))
 tooltip.hidden=texto.hidden=true
 foto.prepend(canvas);foto.append(pines,texto,tooltip,escala,flecha)
 const barraMapa=crear('div',null,'barraMapa'),controles=crear('div',null,'controlesAtlas')
 const guia=crear('span',tr('Elige una vía o una parada'))
 const mas=crear('button','+'),menos=crear('button','−'),centrar=crear('button','◎')
 for(const [b,etiqueta] of [[mas,tr('Acercar')],[menos,tr('Alejar')],[centrar,tr('Centrar en mi posición')]]){
  b.title=etiqueta;b.setAttribute('aria-label',etiqueta)
 }
 controles.append(menos,mas,centrar)
 // La foto aérea es otra vista del mismo plano; en el celular la lista se despliega sobre él.
 const vista=crear('button',null,'vistaAtlas'),verLista=crear('button',tr('Lugares'),'verLista')
 verLista.setAttribute('aria-expanded','false');cerrar.textContent='×'
 barraMapa.append(guia,vista,verLista,controles,cerrar)
 foto.after(barraMapa)
 // La atribución va sobre el plano, o sobre la foto, que es más angosta.
 foto.append(pie)
 aqui.title=tr('Tu posición')
 // La flecha del jugador es la del minimapa.
 aqui.innerHTML='<svg viewBox="196 188 48 58" aria-hidden="true"><path d="M220 194 238 240 220 232 202 240Z"/></svg>'
 // La letra pintada llega después que el plano: redibujar cuando esté.
 document.fonts?.load('400 16px "Londrina Solid"').then(()=>refrescar())
 let modo='ciudad',atlas=null,cargando=false,fallo=false,viajando=false
 let zoom=1,cx=0,cz=medioZ,arrastre=null,pendiente=0,elementos=[],destacada=-1
 const local=()=>modo==='chico'
 const mensaje=t=>{texto.hidden=!t;texto.textContent=t||''}
 const proporcion=()=>foto.clientHeight/foto.clientWidth||1
 const minimo=()=>proporcion()*ancho/CIUDAD.alto
 const centrarVista=()=>{
  if(zoom<=minimo()*1.01){cx=CIUDAD.x;cz=CIUDAD.z;return}
  const x=mitad/zoom,lx=Math.max(0,mitad-x),lz=Math.max(0,mitad-x*proporcion())
  cx=lx?limitar(cx,-lx,lx):CIUDAD.x;cz=medioZ+limitar(cz-medioZ,-lz,lz)
 }
 // Los zooms fijos, medidos sobre el ancho del plano.
 const nivelAZoom=n=>n*BASE/(foto.clientWidth||BASE)
 const ficha=crear('div',null,'fichaAtlas'),titulo=crear('b'),dist=crear('small')
 const viajarYa=crear('button',tr('Viajar')),marcar=crear('button',tr('Marcar')),quitar=crear('button','×')
 const info=crear('div')
 quitar.setAttribute('aria-label',tr('Cerrar selección'));viajarYa.className='viajar'
 info.append(titulo,dist);ficha.append(info,marcar,viajarYa,quitar);ficha.hidden=true
 busqueda.after(ficha)
 const verMarca=crear('button','','verMarca')
 verMarca.hidden=true;barraMapa.before(verMarca)
 let elegido=null,marca=null,pulsables=[],ventana=[],ultimoMetro=-1
 const miniTexto=$('#mini span'),rotuloMini=doble(tr(mobile?'Mapa':'Mapa · G'),tr('Mapa')+' '+glifo('↑'))
 miniTexto.innerHTML=rotuloMini
 function seleccionarPunto(d,centrar=false){
  d=marcaDelCruce(d,marca)
  elegido=d;tooltip.hidden=true;ficha.hidden=!d
  if(d){
   // Como en la lista: el lugar arriba y el barrio con la distancia.
   const [lugar,...barrio]=nombreDe(d).split(' · ')
   titulo.textContent=lugar;titulo.title=nombreDe(d)
   dist.textContent=[...barrio,tr('{distancia} en línea recta',{distancia:distancia(Math.hypot(d[2]-p.x,d[3]-p.z))})].join(' · ')
   marcar.innerHTML=glifo('X')+' '+(d===marca?tr('Quitar marca'):tr('Marcar'));viajarYa.innerHTML=glifo('Y')+' '+tr('Viajar')
   if(centrar&&!local()){cx=d[2];cz=d[3];zoom=Math.max(zoom,nivelAZoom(36));centrarVista()}
   if(panel.scrollHeight>panel.clientHeight)ficha.scrollIntoView({block:'nearest'})
  }
  verMarca.hidden=!marca||!!elegido
  refrescar()
 }
 function fijar(d){
  marca=d;ultimoMetro=-1
  miniTexto.innerHTML=rotuloMini
  verMarca.textContent=d?'◎  '+nombreDe(d):''
  quitarMarca.hidden=!d
  seleccionarPunto(null)
 }
 marcar.onclick=()=>{
  if(elegido===marca)fijar(null)
  else if(elegido){fijar(elegido);cambiar(false)}
 }
 verMarca.onclick=()=>{if(local())seleccionar('ciudad');seleccionarPunto(marca,true)}
 quitar.onclick=()=>seleccionarPunto(null)
 quitarMarca.onclick=()=>fijar(null)
 viajarYa.onclick=()=>ir(elegido)
 function indicar(ctx,s){
  const x=marca[2]-p.x,z=marca[3]-p.z,d=Math.hypot(x,z)
  if(d<7){fijar(null);return}
  if(ultimoMetro!==Math.round(d)){
   ultimoMetro=Math.round(d)
   miniTexto.textContent='◆ '+distancia(d)
  }
  const a=Math.atan2(z,x),r=Math.min(176,d*s)
  ctx.save();ctx.translate(220,220);ctx.rotate(a);ctx.translate(r,0)
  ctx.fillStyle='#62ffdf';ctx.strokeStyle='#092a32';ctx.lineWidth=5
  ctx.beginPath();ctx.moveTo(20,0);ctx.lineTo(-12,-16);ctx.lineTo(r===176?-6:-24,0);ctx.lineTo(-12,16)
  ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 }
 function dibujar(){
  pendiente=0
  if(!aLaVista())return
  const w=foto.clientWidth,h=foto.clientHeight
  if(!w||!h)return
  const dpr=Math.min(devicePixelRatio||1,2)
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h)
  const nivel=zoom*w/BASE
  const s=w*zoom/ancho,proyectar=local()?((x,z)=>[(x+124)*w/256,(z+267)*h/308]):((x,z)=>[w/2+(x-cx)*s,h/2+(z-cz)*s])
  let tramos=[]
  if(!local()&&atlas){
   if(s*dpr>RASTER)tramos=atlas.detalle(g,cx,cz,w,h,s,ventana,nivel>=14,dpr)
   else{
    g.fillStyle=TONOS.fondo;g.fillRect(0,0,w,h)
    g.drawImage(atlas.fondo,w/2-(cx+mitad)*s,h/2-(cz-medioZ+mitad)*s,ancho*s,ancho*s)
    // De lejos las avenidas se pierden en el fondo: se trazan encima, con un grueso de pantalla.
    g.save();g.translate(w/2-cx*s,h/2-cz*s);g.scale(s,s)
    g.lineCap=g.lineJoin='round'
    for(const [i,color,grueso] of [[2,TONOS.colectora,.8],[3,TONOS.avenida,1.7]]){g.strokeStyle=color;g.lineWidth=grueso/s;g.stroke(atlas.ejes[i])}
    g.restore()
   }
   const m=[10,20,50,100,200,500,1000,2000,5000,10000].find(n=>n*s>=36)||10000
   escala.style.setProperty('--barra',(m*s)+'px');escala.textContent=distancia(m)
  }
  const [px,py]=proyectar(p.x,p.z)
  aqui.hidden=px<0||py<0||px>w||py>h
  punto(aqui,limitar(px,9,w-9),limitar(py,9,h-9))
  aqui.style.setProperty('--rumbo',(p.a+(p.aim||0))+'rad')
  const ocupados=aqui.hidden?[]:[[px,py,17,17]]
  // Lo que va encima del plano: el norte, la escala, los botones de zoom y la atribución.
  if(!local())ocupados.push([28,30,24,28],[60,h-20,60,18],[w-80,30,80,28],[w-130,h-18,130,18])
  if(!verMarca.hidden)ocupados.push([w/2,28,verMarca.offsetWidth/2||0,20])
  pulsables=[]
  const registrar=(x,y,d,r,nombre,ex,ez)=>pulsables.push({x,y,d,r,nombre,ex,ez})
  for(const d of new Set([elegido,marca])){
   if(!d)continue
   const [x,y]=proyectar(d[2],d[3])
   if(x<0||y<0||x>w||y>h)continue
   g.beginPath();g.arc(x,y,10,0,Math.PI*2)
   g.fillStyle=d===marca?'#62ffdf':'#ffe11a';g.fill()
   g.strokeStyle=d===marca?'#092a32':'#0d0d0f';g.lineWidth=4;g.stroke()
   ocupados.push([x,y,14,14]);registrar(x,y,d,14)
  }
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
  function rotulo(nombre,x,y,color,tam=15,borde='#0d0d0f'){
   g.font='400 '+tam+'px "Londrina Solid",system-ui'
   if(!reservar(ocupados,x,y,g.measureText(nombre).width/2+3,tam*.55,w,h))return false
   g.lineWidth=4;g.strokeStyle=borde;g.strokeText(nombre,x,y);g.fillStyle=color;g.fillText(nombre,x,y)
   return true
  }
  // Texto que se pinta siempre, aunque pise otro rótulo (puntos clave de la misión).
  function rotuloFijo(nombre,x,y,color){
   g.font='900 17px "Londrina Solid",system-ui'
   const m=g.measureText(nombre).width/2+4
   x=limitar(x,m,w-m);y=limitar(y,12,h-12)
   g.lineWidth=5;g.strokeStyle='#0d0d0f';g.strokeText(nombre,x,y);g.fillStyle=color;g.fillText(nombre,x,y)
   ocupados.push([x,y,m,8])
  }
  for(const {x:ex,z:ez,nombre,color='#b05cff',clave} of extras()){
   const rotulado=tr(nombre)
   const [x,y]=proyectar(ex,ez),tono=colorMapa(color)
   if(clave){
    // La historia y el objetivo de la misión nunca se ocultan: más grandes, con borde
    // blanco y, si quedan fuera del plano, como flecha en el borde con la distancia.
    const fuera=x<16||y<16||x>w-16||y>h-16,u=limitar(x,16,w-16),v=limitar(y,16,h-16)
    g.save();g.translate(u,v);g.fillStyle=tono;g.strokeStyle='#fffdf4';g.lineWidth=3
    if(fuera){
     g.rotate(Math.atan2(y-v,x-u));g.beginPath();g.moveTo(11,0);g.lineTo(-8,-9);g.lineTo(-8,9);g.closePath()
    }else{g.beginPath();g.arc(0,0,9,0,Math.PI*2)}
    g.fill();g.stroke();g.restore()
    ocupados.push([u,v,11,11])
    rotuloFijo(fuera?rotulado+' · '+distancia(Math.hypot(ex-p.x,ez-p.z)):rotulado,u,v+(v<40?24:-22),tono)
    if(!fuera&&!local()&&atlas)registrar(x,y,null,14,nombre,ex,ez)
    continue
   }
   if(!reservar(ocupados,x,y,8,8,w,h))continue
   g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.fillStyle=tono;g.fill()
   g.strokeStyle='#fffdf4';g.lineWidth=2.5;g.stroke()
   if(local()||nivel>=18)rotulo(rotulado,x,y-23,'#fffdf4')
   if(!local()&&atlas)registrar(x,y,null,14,nombre,ex,ez)
  }
  for(const {pin,destino} of elementos){
   const [x,y]=proyectar(destino[2],destino[3])
   const oculto=destino===elegido||!reservar(ocupados,x,y,12,12,w,h)
   if(pin.hidden!==oculto)pin.hidden=oculto
   if(!pin.hidden){
    punto(pin,x,y)
    if(!local()&&nivel>=20)rotulo(nombreDe(destino).split(' · ')[0],x,y-24,'#ffe11a')
   }
  }
  if(local()||!atlas)return
  // Ningún nombre queda a medias bajo la etiqueta de la vía señalada.
  if(!tooltip.hidden)ocupados.push([parseFloat(tooltip.style.left),parseFloat(tooltip.style.top)+tooltip.offsetHeight/2,tooltip.offsetWidth/2,tooltip.offsetHeight/2])
  const puestos=new Set()
  if(nivel<45&&nivel>=5)for(const [nombre,,x,z] of atlas.barrios){
   const [u,v]=proyectar(x,z)
   if(u>0&&v>0&&u<w&&v<h&&!puestos.has(nombre)&&rotulo(nombre.toUpperCase(),u,v,'#fffdf4',16))puestos.add(nombre)
  }
  if(nivel>=14)rotular(g,tramos,proyectar,w,h,s,ocupados)
  else for(const {via,mejor} of atlas.calles){
   if(ocupados.length>w*h/14000+8||mejor.tipo<2)break
   if(!rotulable(via))continue
   const [x,y]=proyectar(mejor.x+mejor.dx/2,mejor.z+mejor.dz/2)
   if(x>0&&y>0&&x<w&&y<h)rotulo(tr(via),x,y,'#0d0d0f',15,'#fffdf4')
  }
 }
 function refrescar(){if(!pendiente)pendiente=requestAnimationFrame(dibujar)}
 // El mapa está a la vista cuando la pausa está puesta en su letrero (menu.js). cambiar(true) la abre ahí y cambiar(false) la cierra.
 const aLaVista=()=>!modal.hidden&&!$('#help').hidden
 function mostrar(){
  sitio=null;arrastre=pinza=null;dedos.clear();tooltip.hidden=true;ventana=sectores()
  seleccionar(modo);zoom=nivelAZoom(40);cx=p.x;cz=p.z;centrarVista();panel.scrollTop=0
 }
 function ocultar(){
  arrastre=pinza=null;dedos.clear();ventana=[];tooltip.hidden=true;$('#mini').blur()
 }
 // Centrado entre el jugador y lo que interesa (los encargos cercanos, desde Trabajos).
 function enfocar(puntos){
  if(local())seleccionar('ciudad')
  const xs=[p.x,...puntos.map(q=>q.x)],zs=[p.z,...puntos.map(q=>q.z)]
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
  const w=foto.clientWidth,h=foto.clientHeight
  cx=(x0+x1)/2;cz=(z0+z1)/2
  zoom=limitar(ancho/w*Math.min(w/((x1-x0)*1.3||1),h/((z1-z0)*1.3||1)),minimo(),nivelAZoom(40))
  centrarVista();refrescar()
 }
 async function ir(destino){
  if(viajando||!destino)return
  const [,,x,z,a,pitch,tablero]=destino
  viajando=true
  if(aLaVista())cambiar(false)
  try{await viajar(x,z,a,pitch,nombreDe(destino),false,tablero)}
  finally{viajando=false}
 }
 function destacar(i){
  for(const e of [elementos[destacada],elementos[i]]){
   if(!e)continue
   const activa=e.i===i
   e.pin?.classList.toggle('foco',activa)
   e.op.classList.toggle('actual',activa)
  }
  destacada=i
  const punto=elementos[i]?.pin
  // Un punto recién creado todavía no tiene sitio: lo pone el próximo dibujo.
  if(punto&&!punto.hidden&&punto.style.left)mostrarVia(parseFloat(punto.style.left),parseFloat(punto.style.top),elementos[i].destino)
  else if(!tooltip.hidden){tooltip.hidden=true;refrescar()}
 }
 function filtrar(){
  const q=nombreVia(normalizar(busqueda.value))
  const coincidencias=[]
  const datos=local()?chico:((q?atlas?.lugares:atlas?.visibles)||[])
  datos.forEach((d,i)=>{
   if(!q||normalizar(d[0]+' '+d[1]).includes(q)||normalizar(nombreDe(d)+' '+zonaDe(d)).includes(q))coincidencias.push([d,i])
  })
  if(q&&!local()&&atlas){
   const esquina=cruce(q,atlas.calles,p.x,p.z,datos)
   if(esquina&&!coincidencias.some(([d])=>d===esquina))coincidencias.unshift([esquina,-1])
   const barrios=atlas.barrios.filter(d=>normalizar(d[0]).includes(q))
   barrios.sort((a,b)=>Number(normalizar(b[0])===q)-Number(normalizar(a[0])===q))
   for(const d of barrios.slice(0,24))coincidencias.push([d,-1])
   const vias=atlas.calles.filter(c=>c.clave.includes(q)||viaTraducida(c.via,q))
   const exacta=c=>c.clave===q||c.clave==='avenida '+q
   vias.sort((a,b)=>Number(exacta(b))-Number(exacta(a))||Number(b.clave.startsWith(q))-Number(a.clave.startsWith(q)))
   for(const c of vias.slice(0,18)){
    const d=atlas.proyectar(p.x,p.z,c.tramos)
    if(d){d[1]='Vía';if(exacta(c))coincidencias.unshift([d,-1]);else coincidencias.push([d,-1])}
   }
  }
  tooltip.hidden=true;list.replaceChildren();pines.replaceChildren();list.scrollTop=0;destacada=-1
  elementos=coincidencias.map(([destino,idx],i)=>{
   const nombre=nombreDe(destino),via=zonaDe(destino),num=idx===-1?'↗':String(idx+1)
   const op=crear('button'),[lugar,...barrio]=nombre.split(' · ')
   op.append(crear('span',num),crear('b',lugar),crear('small',[...barrio,via].join(' · ')));op.title=nombre+' · '+via
   op.onclick=()=>seleccionarPunto(destino,true)
   list.append(op)
   const pin=crear('button',local()?num:'','pin')
   pin.title=nombre;pin.setAttribute('aria-label',tr('Ver {nombre}',{nombre}))
   pin.onclick=op.onclick;pines.append(pin)
   for(const e of [pin,op]){
    e.onfocus=()=>destacar(i);e.onblur=()=>destacar(-1)
    // Con mando, un ratón quieto bajo la lista que se desplaza no le quita el sitio al foco.
    e.onpointerenter=()=>{if(segun(true,false))destacar(i)}
    e.onpointerleave=()=>{if(segun(true,false))destacar(-1)}
   }
   return {pin,op,i,destino,idx}
  })
  if(!elementos.length)list.append(crear('p',q?tr('Sin coincidencias.'):fallo?tr('No se pudo cargar la red vial.'):tr('Cargando el mapa…'),'sinParadas'))
  if(fallo&&!local()){
   const reintento=crear('button',tr('Reintentar'))
   reintento.onclick=cargar;list.append(reintento)
  }
  refrescar()
 }
 async function cargar(){
  if(cargando||atlas)return
  fallo=false;cargando=true;mensaje(tr('Cargando vías…'))
  try{
   const [datos,norte,urbana]=await Promise.all(['atlas','atlasNorte','urbana/atlas'].map(async ruta=>{
    const r=await fetch('ciudad/'+ruta+'.bin'+(ruta==='urbana/atlas'?'?atlas=534a582c7b':''))
    if(!r.ok)throw Error(ruta+' HTTP '+r.status)
    return descomprimir(await r.arrayBuffer())
   }))
   for(const parte of [norte,urbana])for(let i=0;i<2;i++){
    for(const entrada of parte[i])datos[i].push(entrada)
   }
   atlas=await prepararAtlas(datos,urbana[2])
   const nuevas=new Set(paradas.map(([nombre])=>normalizar(nombre)))
   const todos=[...paradas,...atlas.lugares.filter(([nombre])=>!nuevas.has(normalizar(nombre)))]
   // Los visibles van primero para que su número no cambie al buscar.
   atlas.visibles=todos.filter(([nombre])=>conPunto.has(nombre))
   atlas.lugares=[...atlas.visibles,...todos.filter(([nombre])=>!conPunto.has(nombre))]
  }catch(e){fallo=true;console.warn('Atlas',e)}
  finally{
   cargando=false
   if(aLaVista()&&!local()){mensaje(fallo?tr('Mapa no disponible'):'');filtrar()}
  }
 }
 function seleccionar(tipo){
  seleccionarPunto(null)
  modo=tipo
  panel.dataset.escala=modo;tooltip.hidden=true
  vista.innerHTML='<kbd class="solo-teclas">F</kbd>'+glifo('R3')+' '+(local()?tr('Mapa'):tr('Foto de Chicó'))
  foto.style.backgroundImage=local()?'url(ortofoto.webp)':''
  guia.innerHTML=local()?tr('Selecciona una parada'):doble(tr('Arrastra o toca una vía'),tr('Elige una vía o una parada'))
  controles.hidden=escala.hidden=flecha.hidden=local()
  busqueda.value='';busqueda.placeholder=local()?tr('Buscar parada'):tr('Lugar, vía o cruce (11 con 82)')
  pie.innerHTML=local()?tr('Foto aérea: SDP / IDECA'):'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Catastro Bogotá'
  mensaje(local()||atlas?'':tr('Cargando vías…'))
  // Se baja un momento después: pasar de largo por el letrero no debe trabar la pausa.
  if(!local()&&!atlas)setTimeout(()=>{if(aLaVista())cargar()},200)
  filtrar()
 }
 const relativo=e=>{
  const r=foto.getBoundingClientRect()
  return [e.clientX-r.left-(foto.clientLeft||0),e.clientY-r.top-(foto.clientTop||0)]
 }
 function aplicarZoom(val,x=foto.clientWidth/2,y=foto.clientHeight/2){
  const sig=limitar(val,minimo(),nivelAZoom(160)),ratio=ancho*(1/zoom-1/sig)/foto.clientWidth
  cx+=(x-foto.clientWidth/2)*ratio;cz+=(y-foto.clientHeight/2)*ratio
  zoom=sig;centrarVista();tooltip.hidden=true;refrescar()
 }
 function buscarVia(x,y){
  const factor=ancho/(foto.clientWidth*zoom)
  const cerca=pulsables.find(q=>Math.hypot(x-q.x,y-q.y)<q.r)
  if(cerca){
   if(cerca.d)return cerca.d
   const calle=atlas.proyectar(cerca.ex,cerca.ez)
   if(calle)return [cerca.nombre,calle[0],...calle.slice(2)]
  }
  return atlas.proyectar(cx+(x-foto.clientWidth/2)*factor,cz+(y-foto.clientHeight/2)*factor)
 }
 function mostrarVia(x,y,destino){
  const nombre=destino?nombreDe(destino):tr('Elige una vía más cercana')
  const u=limitar(x,100,foto.clientWidth-100),v=y>70?y-62:y+30
  if(!tooltip.hidden&&tooltip.textContent===nombre&&parseFloat(tooltip.style.left)===u&&parseFloat(tooltip.style.top)===v)return
  tooltip.textContent=nombre;tooltip.hidden=false
  punto(tooltip,u,v);refrescar()
 }
 const dedos=new Map()
 let pinza=null
 function gesto(){
  const [[x,y],[u,v]]=dedos.values()
  return {x:(x+u)/2,y:(y+v)/2,d:Math.max(1,Math.hypot(x-u,y-v))}
 }
 canvas.onpointerdown=e=>{
  if(local()||!atlas||e.button!==0||dedos.size>=2)return
  const [x,y]=relativo(e)
  dedos.set(e.pointerId,[x,y])
  canvas.setPointerCapture(e.pointerId)
  if(dedos.size===2){pinza=gesto();arrastre=null}
  else arrastre={x,y,cx,cz,id:e.pointerId,mov:false}
 }
 canvas.onpointermove=e=>{
  if(local()||!atlas)return
  const [x,y]=relativo(e)
  if(dedos.has(e.pointerId))dedos.set(e.pointerId,[x,y])
  if(dedos.size===2){
   const nuevo=gesto(),factor=ancho/(foto.clientWidth*zoom)
   cx-=(nuevo.x-pinza.x)*factor;cz-=(nuevo.y-pinza.y)*factor
   aplicarZoom(zoom*nuevo.d/pinza.d,nuevo.x,nuevo.y);pinza=nuevo
  }else if(arrastre?.id===e.pointerId){
   const dx=x-arrastre.x,dy=y-arrastre.y
   if(Math.hypot(dx,dy)>5)arrastre.mov=true
   if(!arrastre.mov)return
   const factor=ancho/(foto.clientWidth*zoom)
   cx=arrastre.cx-dx*factor;cz=arrastre.cz-dy*factor;centrarVista();refrescar()
   tooltip.hidden=true
  }else if(e.pointerType==='mouse')mostrarVia(x,y,buscarVia(x,y))
 }
 function soltar(e){
  if(!dedos.delete(e.pointerId))return
  if(arrastre?.id===e.pointerId&&!arrastre.mov&&e.type==='pointerup'){
   const [x,y]=relativo(e),destino=buscarVia(x,y)
   if(destino)seleccionarPunto(destino);else mostrarVia(x,y,null)
  }
  arrastre=pinza=null
  if(dedos.size){
   const [[id,[x,y]]]=dedos
   arrastre={x,y,cx,cz,id,mov:true}
  }
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=soltar
 canvas.onpointerleave=()=>{tooltip.hidden=true}
 canvas.ondblclick=e=>{seleccionarPunto(null);aplicarZoom(zoom*2,...relativo(e))}
 // En el plano entero: sobre un punto de parada la rueda también acerca.
 foto.addEventListener('wheel',e=>{
  if(local()||!atlas)return
  e.preventDefault()
  const delta=e.deltaY*(e.deltaMode?16:1)*(e.ctrlKey?5:1)
  aplicarZoom(zoom*Math.exp(limitar(-delta*.003,-.55,.55)),...relativo(e))
 },{passive:false})
 mas.onclick=()=>aplicarZoom(zoom*2);menos.onclick=()=>aplicarZoom(zoom/2)
 centrar.onclick=()=>{zoom=nivelAZoom(40);cx=p.x;cz=p.z;centrarVista();seleccionarPunto(null)}
 const alternarVista=()=>{seleccionar(local()?'ciudad':'chico');sitio=null}
 vista.onclick=alternarVista
 verLista.onclick=()=>verLista.setAttribute('aria-expanded',panel.classList.toggle('abierta'))
 inicio.onclick=()=>ir(partida)
 busqueda.oninput=()=>{seleccionarPunto(null);filtrar()}
 busqueda.onkeydown=e=>{
  if(e.key==='Enter'&&elementos.length){e.preventDefault();elementos[Math.max(0,destacada)].op.click();viajarYa.focus({preventScroll:true})}
  else if(['ArrowUp','ArrowDown'].includes(e.key)&&elementos.length){
   e.preventDefault()
   const i=((destacada<0&&e.key==='ArrowUp'?0:destacada)+(e.key==='ArrowDown'?1:-1)+elementos.length)%elementos.length
   destacar(i);elementos[i].op.scrollIntoView({block:'nearest'})
  }
 }
 $('#mini').onclick=()=>cambiar(true);cerrar.onclick=()=>cambiar(false)
 // ---- Mando: un cursor propio sobre el mapa y un solo sitio activo a la vez ----
 const cursor=crear('span',null,'cursorAtlas solo-mando')
 foto.append(cursor)
 let mx=0,my=0,sitio=null,fila=0,visto=''
 function alCursor(x,z){
  const w=foto.clientWidth,h=foto.clientHeight,s=w*zoom/ancho
  mx=limitar(local()?(x+124)*w/256:w/2+(x-cx)*s,0,w);my=limitar(local()?(z+267)*h/308:h/2+(z-cz)*s,0,h)
 }
 function activar(nuevo){
  sitio=nuevo;visto=''
  cursor.hidden=local();cursor.classList.toggle('inactivo',sitio!=='cursor')
  inicio.classList.toggle('foco-mando',sitio==='inicio');luz.classList.toggle('foco-mando',sitio==='luz')
  verMarca.classList.toggle('foco-mando',sitio==='marca');busqueda.classList.toggle('foco-mando',sitio==='busqueda')
  quitarMarca.classList.toggle('foco-mando',sitio==='quitar')
  if(sitio==='busqueda')busqueda.focus({preventScroll:true});else busqueda.blur()
  if(sitio!=='lista'){destacar(-1);return}
  tooltip.hidden=true
  if(!elementos.length)return
  fila=limitar(fila,0,elementos.length-1)
  const {op}=elementos[fila]
  op.focus({preventScroll:true});destacar(fila);op.scrollIntoView({block:'nearest'})
 }
 busqueda.addEventListener('mando-aceptar',()=>{fila=0;if(elementos.length)activar('lista')})
 // Una vez por cuadro con el mapa abierto. Devuelve qué leyenda corresponde.
 function mando(dt,e){
  if(!aLaVista())return
  if(sitio===null){fila=0;alCursor(p.x,p.z);activar(local()?'lista':'cursor')}
  if(e.menu){cambiar(false);return}
  // B suelta primero la selección o el buscador; sin ninguno, sale a la calle.
  if(e.b){
   if(elegido)seleccionarPunto(null)
   else if(sitio==='busqueda')activar(local()?'lista':'cursor')
   else{cambiar(false);return}
  }
  if(e.r3){alternarVista();fila=0;alCursor(p.x,p.z);activar(local()?'lista':'cursor')}
  // Marcar y viajar piden una selección: nunca de un solo toque.
  if(elegido&&e.x){marcar.onclick();return}
  if(elegido&&e.y){viajarYa.onclick();return}
  const w=foto.clientWidth,h=foto.clientHeight,f=ancho/(w*zoom)
  if(!local()){
   if(e.l3){centrar.onclick();alCursor(p.x,p.z);activar('cursor')}
   if(e.lx||e.ly){
    if(sitio!=='cursor')activar('cursor')
    const paso=Math.min(w,h)*.8*dt,u=mx+e.lx*paso,v=my+e.ly*paso,X=cx,Z=cz
    // Cerca del borde el mapa se corre por debajo, nunca más que lo que avanzó el cursor.
    const sobra=(n,d,largo)=>d<0?Math.max(d*paso,Math.min(0,n-largo*.15)):d>0?Math.min(d*paso,Math.max(0,n-largo*.85)):0
    cx+=sobra(u,e.lx,w)*f;cz+=sobra(v,e.ly,h)*f;centrarVista()
    mx=limitar(u-(cx-X)/f,0,w);my=limitar(v-(cz-Z)/f,0,h)
    refrescar()
   }
   if(e.rx||e.ry){cx+=e.rx*w*dt*f;cz+=e.ry*w*dt*f;centrarVista();refrescar()}
   if(e.zoom)aplicarZoom(zoom*Math.exp(e.zoom*1.8*dt),mx,my)
  }
  if(e.dy){
   // El buscador va encima del primer destino.
   const n=elementos.length
   if(sitio==='busqueda'){if(n){fila=e.dy>0?0:n-1;activar('lista')}}
   else if(!n||sitio==='lista'&&fila===0&&e.dy<0)activar('busqueda')
   else{if(sitio==='lista')fila=(fila+e.dy+n)%n;activar('lista')}
  }
  if(e.dx){
   // Lo que se recorre a los lados; «marca» y «quitar» sólo cuando hay una puesta.
   const anillo=['lista','inicio','luz',...verMarca.hidden?[]:['marca'],...quitarMarca.hidden?[]:['quitar']]
   activar(sitio==='cursor'?'lista':anillo[(Math.max(0,anillo.indexOf(sitio))+e.dx+anillo.length)%anillo.length])
  }
  if(e.a){
   if(sitio==='busqueda')e.escribir(busqueda)
   else if(sitio==='inicio')inicio.onclick()
   else if(sitio==='luz')luz.onclick()
   else if(sitio==='marca')verMarca.onclick()
   else if(sitio==='quitar'){quitarMarca.onclick();activar('lista')}
   else if(sitio==='lista'){
    if(elementos[fila]){
     elementos[fila].op.onclick();alCursor(elegido[2],elegido[3])
     if(!local())activar('cursor')
    }else if(fallo)cargar()
   }else if(atlas){
    const d=buscarVia(mx,my)
    if(d)seleccionarPunto(d);else mostrarVia(mx,my,null)
    visto=mx+' '+my+' '+cx+' '+cz+' '+zoom
   }else if(fallo)cargar()
  }
  if(!local()){
   punto(cursor,mx,my)
   // El nombre bajo el cursor sólo se busca cuando algo se movió.
   const ahora=sitio==='cursor'&&atlas?mx+' '+my+' '+cx+' '+cz+' '+zoom:''
   if(ahora&&ahora!==visto){visto=ahora;mostrarVia(mx,my,buscarVia(mx,my))}
  }
  return (local()?'foto':'mapa')+(elegido?'Sel':'')
 }
 const mostrarHora=()=>{luz.textContent=horaLocal>=16?tr('Ver de día'):tr('Ver al atardecer')}
 mostrarHora()
 // Por el control de Ajustes: si no, la pausa devolvería la hora vieja al cerrarse (juego.js).
 luz.onclick=()=>{
  const control=$('#hora'),h=horaLocal>=16?12:17
  control.value=h
  control.dispatchEvent(new Event('input'));control.dispatchEvent(new Event('change'))
  mostrarHora()
 }
 modal.onclick=e=>{if(e.target===modal||e.target===panel)cambiar(false)}
 new ResizeObserver(refrescar).observe(foto)
 window.addEventListener('keydown',e=>{
  // Con el teclado en pantalla abierto, la tecla es para el campo: la recoge mando.js.
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('#tecladoMando'))return
  const escribiendo=aLaVista()&&e.target===busqueda
  // Esc suelta primero la selección o el buscador; sin ninguno sigue hasta juego.js, que cierra la pausa. P cierra siempre.
  if(e.code==='Escape'&&aLaVista()&&(elegido||escribiendo)){
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat)return
   if(elegido)seleccionarPunto(null)
   else{busqueda.value='';filtrar();modal.focus({preventScroll:true})}
   return
  }
  if(escribiendo&&e.code!=='Escape'&&e.key!=='Tab'){
   if(e.code==='KeyP')e.stopImmediatePropagation()
   return
  }
  // Las flechas sobre un letrero siguen cambiando de letrero.
  const letrero=e.target.getAttribute?.('role')==='tab'&&e.key.startsWith('Arrow')
  if(e.code==='KeyG'&&($('#help').hidden||aLaVista())){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)cambiar($('#help').hidden)
  }else if(aLaVista()&&e.code==='KeyF'){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)alternarVista()
  }else if(aLaVista()&&!local()&&!letrero&&['+','=','-','ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','/'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation()
   if(e.key==='/')busqueda.focus()
   else if(e.key==='Home')centrar.click()
   else if(e.key.length===1)aplicarZoom(zoom*(e.key==='-'?.7:1.4))
   else{
    const paso=ancho/(zoom*6)
    cx+=paso*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))
    cz+=paso*((e.key==='ArrowDown')-(e.key==='ArrowUp'))
    centrarVista();tooltip.hidden=true;refrescar()
   }
  }else if(aLaVista()&&e.code.startsWith('Digit')&&Number(e.key)&&!e.repeat){
   e.stopImmediatePropagation();elementos.find(r=>r.idx===Number(e.key)-1)?.op.click()
  }
 },true)
 return {get marca(){return marca},indicar,mostrar,ocultar,enfocar,marcar:fijar,mando}
}
