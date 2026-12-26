// Ejecutar la indexación y selección del mapa con un lienzo sin rasterización.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {abreviar,colorMapa} from '../dist/cartografia.js'
import {interiorMapa} from '../dist/cobertura.js'
import {bloquesPintados} from '../dist/sueloPintado.js'
import {offsetPuente} from '../dist/viaductos.js'
import {paradasUrbanas} from '../dist/urbana.js'
const leer=p=>readFile(new URL('../dist/'+p,import.meta.url))
const src=(await leer('mapa.js')).toString().replace(/^import .*$/gm,'').split('export function mapa')[0]
class Lineas{moveTo(){}lineTo(){}rect(){}closePath(){}}
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})},{get:(o,k)=>o[k]||(()=>{})})
const preparar=Function('document','Path2D','interiorMapa','lejana','bloquesPintados','TONOS',src+';return prepararAtlas')(
 {createElement:()=>({getContext:()=>ctx})},Lineas,interiorMapa,()=>0,bloquesPintados,{colectora:'#cfc7f2',calle:'#fffdf4'})
const [base,norte,ciudad]=await Promise.all(['atlas','atlasNorte','urbana/atlas'].map(async n=>JSON.parse(gunzipSync(await leer('ciudad/'+n+'.bin')))))
for(const parte of [norte,ciudad])for(let k=0;k<2;k++)for(const v of parte[k])base[k].push(v)
// Las vías que cruzan el contorno del atlas de Chicó siguen sin hueco (se veía una franja en el mapa).
const cortadas=[]
for(const [,,path] of base[0])for(const [i,j] of [[0,1],[path.length-1,path.length-2]]){
 const q=path[i],a=path[j]
 if(a&&Math.abs(q[1])!==0&&(q[1]===2785||q[1]===-3015)&&Math.abs(q[0])<2900&&Math.abs(q[1]-a[1])>Math.abs(q[0]-a[0])){
  const k=22/Math.abs(q[1]-a[1]);cortadas.push([q[0]+(q[0]-a[0])*k,q[1]+(q[1]-a[1])*k])
 }
}
assert.ok(cortadas.length>50,'vías en el corte: '+cortadas.length)
const atlas=await preparar(base,ciudad[2])
const huecos=cortadas.filter(([x,z])=>{const d=atlas.proyectar(x,z);return !d||Math.hypot(x-d[2],z-d[3])>1})
assert.ok(huecos.length<cortadas.length*.03,'vías partidas en el corte: '+huecos.length+' de '+cortadas.length)
assert.ok(base[1].every(([,r])=>r.every(([x,z])=>z!==2785||Math.abs(x)>2900)),'zonas sin estirar')
for(const [tag,,,x,z,a,,tablero] of paradasUrbanas){
 if(tag==='monserrate'){
  const dx=2961.58-x,dz=7702.16-z
  const d=Math.hypot(dx,dz)
  assert.ok(d<45 && dx*Math.sin(a)-dz*Math.cos(a)>.95*d,'Llegada frente a la estación inferior')
 }
 const d=atlas.proyectar(x,z)
 if(tablero)assert.ok(d&&Math.hypot(x-d[2],z-d[3])<9&&offsetPuente(x,z,a,tablero,true)>5,tag)
 else assert.ok(d&&Math.hypot(x-d[2],z-d[3])<2,tag)
 atlas.detalle(ctx,x,z,600,600,.6)
}
assert.ok(atlas.calles.length>1000)
// Sólo llevan punto los sitios conocidos de las zonas trabajadas a detalle.
const conPunto=Function(src+';return conPunto')()
const juego=(await leer('juego.js')).toString()
const nombres=new Set([...paradasUrbanas.map(d=>d[1]),...atlas.lugares.map(d=>d[0])])
for(const n of conPunto)assert.ok(nombres.has(n)||juego.includes("'"+n+"',"),'No existe el lugar '+n)
for(const n of ['Bosa Central','Kennedy Central','Usme Pueblo','Ozum','QBO','Muro de piedra'])assert.ok(!conPunto.has(n),n)
for(const n of ['aeropuerto','centro','santafe'])assert.ok(conPunto.has(paradasUrbanas.find(d=>d[0]===n)[1]),n)
const esquina=Function('interiorMapa','abreviar',src+';return (valor,vias,lugares)=>cruce(nombreVia(normalizar(valor)),vias,405,1103,lugares)')(interiorMapa,abreviar)
const andino=esquina('11 con 82',atlas.calles)
const marcaDelCruce=Function(src+';return marcaDelCruce')()
const otraBusqueda=esquina('Carrera 11 con calle 82',atlas.calles)
assert.notEqual(otraBusqueda,andino)
assert.equal(marcaDelCruce(otraBusqueda,andino),andino)
assert.equal(marcaDelCruce(null,andino),null)
assert.equal(marcaDelCruce(otraBusqueda,null),otraBusqueda)
const distinta=esquina('Cl. 94 con 15',atlas.calles)
assert.equal(marcaDelCruce(distinta,andino),distinta)
assert.equal(andino[0],'Cra. 11 con Cl. 82')
assert.ok(Math.hypot(andino[2]-555,andino[3]-1140)<30)
for(const s of ['Cra. 11 # 82','Carrera 11 con Calle 82','KR11 x CL82','11 con 82'])assert.deepEqual(esquina(s,atlas.calles),andino)
assert.equal(esquina('Cl. 94 con 15',atlas.calles)[0],'Cl. 94 con Cra. 15')
const muro=['Muro de piedra','Carrera 11 con 88',633.4,445.2,-.85,.12]
assert.equal(esquina('Cra. 11 con Cl. 88',atlas.calles,[muro]),muro)
assert.equal(esquina('82 con 9999',atlas.calles,[muro]),undefined)
assert.notEqual(colorMapa('#ffdb61'),'#ffdb61')
assert.equal(colorMapa('#39d98a'),'#39d98a')
console.log({vias:atlas.calles.length,barrios:atlas.barrios.length})
