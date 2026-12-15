// @ts-nocheck
class Aviso extends Error {}
// Una sola lista de precios para la tienda y para el servidor.
const catalogo=[
 ['avatar','sol','Sol de oro',0,'☀️'],['avatar','jaguar','Jaguar',200,'🐆'],['avatar','guaca','Guacamaya',250,'🦜'],['avatar','corona','La reina',300,'👑'],['avatar','tiburon','Tiburón',300,'🦈'],['avatar','volcan','Volcán',400,'🌋'],
 ['mano','clasico','Clásico · Hombre',0,'#13685e'],['mano','coral','Coral · Mujer',0,'#b74650'],['mano','noche','Zafiro · Mujer',350,'#344eaf'],['mano','oro','Reloj de oro · Hombre',400,'#403041'],
 ['voz','caida','¡Caída!',0,'¡Caída!',1],['voz','pana','Mi pana',150,'¡Te caíste, mi pana!',.87],['voz','toma','¡Toma!',200,'¡Toma tu caída!',1.23],['voz','otra','Otra más',250,'¡Otra más para la cuenta!',1.1],
 ['cartas','roja','Clásica',0,'#9c3025','#e99055','#fff3d4'],['cartas','azul','Caribe',250,'#103968','#4ecbd5','#e7faff'],['cartas','verde','Esmeralda',300,'#004034','#c5c873','#f2ffe8'],['cartas','negra','Obsidiana',450,'#19152b','#d9af55','#fff5dc']
]
const pieza=(tipo,look={})=>catalogo.find(x=>x[0]===tipo&&x[1]===look?.[tipo])||catalogo.find(x=>x[0]===tipo)
// Cada carta representa un palo y un índice consecutivo del as al rey.
const nums=[1,2,3,4,5,6,7,10,11,12], r=c=>c%10, valor=i=>Math.max(1,i-5)
function azar(n){return Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*n)}
function canto(h){
 if(h.length!==3)return
 let [a,b,c]=h.map(r).sort((a,b)=>a-b)
 if(a===c)return ['Trivilín',24,b]
 if(a===b||b===c)return c-a===1?['Vigía',7,b,a+c-b]:['Ronda',valor(b),b]
 if(a===0&&b===8&&c===9)return ['Registro',8,9]
 if(c-a===2)return ['Patrulla',6,c]
}
// Se compara el valor, después el rango principal y por último la carta vecina de la vigía.
// En igualdad absoluta conserva la prioridad quien sale primero.
function ganadorCanto(manos,primero){
 const a=canto(manos[primero]),b=canto(manos[1-primero])
 if(!a)return b?1-primero:null
 if(!b)return primero
 for(const k of [1,2,3]){
  const diferencia=(a[k]??-1)-(b[k]??-1)
  if(diferencia)return diferencia>0?primero:1-primero
 }
 return primero
}
function nombreCarta(c){return nums[r(c)]+' de '+['oros','copas','espadas','bastos'][Math.floor(c/10)]}
function log(g,s,i=null,p=0){
 g.log.unshift({s,i,p,h:g.hand,v:g.round,n:g.log.length+1,marcador:g.score.slice()})
 return g.log[0]
}
function cierre(g){
 if(g.win!=null&&!g.cerrada){g.cerrada=true;log(g,g.names[g.win]+' gana la partida',g.win)}
}
function suma(g,i,n,s){
 if(g.win!=null)return
 g.score[i]+=n
 log(g,g.names[i]+' · '+s+' +'+n,i,n)
 if(g.score[i]>=24)g.win=i
}
function repartir(g){
 g.anuncios=[null,null]
 g.h=[g.deck.splice(0,3),g.deck.splice(0,3)];g.round++;g.mejor=ganadorCanto(g.h,g.turn)
 log(g,'Reparto de tres cartas · Abre '+g.names[g.turn])
}
function mano(g){
 const d=Array.from({length:40},(_,i)=>i)
 for(let i=39;i;i--){let j=azar(i+1);[d[i],d[j]]=[d[j],d[i]]}
 // La elección queda fijada antes de que se vea la primera carta.
 Object.assign(g,{deck:d,t:[],h:[[],[]],turn:g.dealer,last:null,collector:null,count:[0,0],round:0,pendiente:true,echada:null,anuncios:[null,null]})
 g.hand++
 log(g,g.names[g.dealer]+' echa la mesa',g.dealer)
}
function echar(g,orden){
 if(!g.pendiente||g.win!=null||![1,-1].includes(orden))throw new Aviso('Echada inválida')
 g.seq++;g.mov=null;g.pendiente=false
 const cuenta=orden===1?[1,2,3,4]:[4,3,2,1]
 const e=g.echada={cuenta,base:g.score.slice(),aciertos:[],total:0}
 log(g,g.names[g.dealer]+' elige '+cuenta.join(' · '),g.dealer)
 // Los valores repetidos se reservan al fondo para que la mesa permita capturas inequívocas.
 while(g.t.length<4){
  const c=g.deck.shift()
  if(g.t.some(x=>r(x)===r(c))){g.deck.push(c);continue}
  const n=cuenta[g.t.length]
  g.t.push(c)
  const puntos=nums[r(c)]===n?n:0
  e.aciertos.push(puntos);e.total+=puntos
  log(g,'Cuenta '+n+' · '+nombreCarta(c)+(puntos?' · Acierto de '+n:''),g.dealer)
 }
 g.turn=1-g.dealer
 if(e.total)suma(g,g.dealer,e.total,'Echada '+e.aciertos.filter(Boolean).join(' + '))
 else suma(g,g.turn,1,'Mala echada')
 if(g.win==null)repartir(g);else cierre(g)
}
function nuevo(a,b){let g={names:[a,b],dealer:azar(2),hand:0,log:[],score:[0,0],seq:0};mano(g);return g}
function captura(g,c){
 let take=[]
 for(let k=r(c);k<10;k++){let x=g.t.find(u=>r(u)===k);if(x==null)break;take.push(x)}
 let caida=take.length&&take[0]===g.last?valor(r(c)):0
 let limpia=take.length&&take.length===g.t.length&&g.deck.length?4:0
 return {take,caida,limpia}
}
function jugar(g,c){
 let i=g.turn,h=g.h[i],k=h.indexOf(c)
 if(k<0||g.win!=null)throw new Aviso('Jugada inválida')
 // Para partidas anteriores a esta versión, conserva los puntos que ya se cobraron.
 if(g.h.every(m=>m.length===3))g.mejor=ganadorCanto(g.h,i)
 else if(g.mejor===undefined)g.mejor=g.mov?.canto?1-i:i
 g.seq++;g.mov=null
 const can=canto(h)
 h.splice(k,1)
 let {take,caida,limpia}=captura(g,c)
 g.mov={i,c,take,caida,limpia,canto:can?can[0]:null,puntos:g.mejor===i?(can?.[1]||0):0}
 if(can){g.anuncios??=[null,null];g.anuncios[i]={canto:can[0],puntos:g.mov.puntos}}
 const entrada=log(g,g.names[i]+' juega '+nombreCarta(c),i)
 if(can&&g.mejor!==i)log(g,g.names[i]+' · '+can[0]+' sin puntos',i)
 if(can&&g.mejor===i){
  if(can[1]===24){g.win=i;log(g,g.names[i]+' · ¡Trivilín!',i)}
  else suma(g,i,can[1],can[0])
  if(g.win!=null){
   g.mov.take=[];g.mov.caida=0;g.mov.limpia=0;g.t.push(c);g.last=c;cierre(g)
   return
  }
 }
 if(take.length){
  g.t=g.t.filter(x=>!take.includes(x));g.last=null;g.collector=i;g.count[i]+=take.length+1
  log(g,g.names[i]+' recoge '+take.map(nombreCarta).join(', ')+' con '+nombreCarta(c)+' · '+g.count[i]+' en su montón',i)
  if(caida||limpia)suma(g,i,caida+limpia,caida&&limpia?'Caída con mesa':caida?'¡Caída!':'Mesa limpia')
 }else{g.t.push(c);g.last=c;entrada.s+=' · Queda en mesa'}
 g.turn=1-i
 if(g.win!=null)cierre(g)
 if(g.win!=null||g.h.some(x=>x.length))return
 if(g.deck.length)return repartir(g)
 g.mov.resto=g.t.slice();g.mov.ultimo=g.collector??g.dealer
 if(g.t.length)log(g,g.names[g.mov.ultimo]+' se lleva el resto · '+g.t.map(nombreCarta).join(', '),g.mov.ultimo)
 g.count[g.mov.ultimo]+=g.t.length;g.t=[];g.last=null
 log(g,'Conteo · '+g.names[0]+' '+g.count[0]+' · '+g.names[1]+' '+g.count[1])
 g.count.forEach((v,j)=>{if(v>20)suma(g,j,v-20,'Conteo de '+v+' cartas')})
 if(g.win==null){g.dealer=1-g.dealer;mano(g)}else cierre(g)
}
// El bot solo evalúa su mano y la mesa visible.
function robot(g){
 if(g.pendiente)return echar(g,azar(2)?1:-1)
 const peso=c=>{let {take,caida,limpia}=captura(g,c);return 12*(caida+limpia)+take.length*3-valor(r(c))*.3+Math.random()}
 jugar(g,g.h[1].map(c=>[c,peso(c)]).sort((a,b)=>b[1]-a[1])[0][0],true)
}
// El backend se ejecuta en Supabase. Solo el servidor accede al esquema privado.
import postgres from 'npm:postgres@3.4.7'
const db=postgres(Deno.env.get('SUPABASE_DB_URL'),{prepare:false,max:2,idle_timeout:10,connect_timeout:8})
const uuid=()=>crypto.randomUUID().replaceAll('-','')
function check(ok,msg='Actualiza la mesa e inténtalo otra vez.'){if(!ok)throw new Aviso(msg)}
async function digest(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('')}
// El alias interno de Auth no se utiliza para enviar correo. El usuario inicia sesión con su apodo.
async function identidad(id,pass,alta){
 const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 const ruta=alta?'admin/users':'token?grant_type=password'
 const body={email:'jugador-'+id+'@example.com',password:pass}
 if(alta)body.email_confirm=true
 const res=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/'+ruta,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok){console.log('Respuesta de Auth',res.status);throw new Aviso(alta?'No se pudo crear el usuario. Prueba otra contraseña.':'Usuario o clave incorrectos.')}
 await res.text()
}
// La contraseña vive en Auth bajo el alias interno. Si el perfil aún no tenía clave, se crea.
async function cambiarClave(id,pass){
 const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 const [auth]=await db.unsafe('select id from auth.users where email=$1',['jugador-'+id+'@example.com'])
 if(!auth)return identidad(id,pass,true)
 const res=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users/'+auth.id,{method:'PUT',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({password:pass})})
 if(!res.ok){console.log('Respuesta de Auth',res.status);throw new Aviso('No se pudo cambiar la contraseña. Prueba con otra distinta.')}
 await res.text()
}
// Quita de Auth el alias interno de una cuenta borrada. Las cuentas que solo entran con Google no tienen alias.
async function borrarIdentidad(id){
 const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 const [auth]=await db.unsafe('select id from auth.users where email=$1',['jugador-'+id+'@example.com'])
 if(!auth)return
 const res=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/admin/users/'+auth.id,{method:'DELETE',headers:{apikey:key,Authorization:'Bearer '+key}})
 if(!res.ok){console.log('Respuesta de Auth',res.status);throw new Aviso('No se pudo borrar la cuenta. Inténtalo de nuevo.')}
 await res.text()
}
async function procesar(input,token,prueba){
 const {op,name,pass,bet,code}=input,now=Date.now()
 const fila=async(sql,...p)=>(await db.unsafe(sql,p))[0]
 let cookie
 // Solo el puente de Render puede acreditar códigos o identidades de Google.
 if(['correo','google'].includes(op)){
  const enlace=input.link===true
  const email=op==='correo'?prueba?.email:null,sub=op==='google'?prueba?.sub:null
  check(email||sub,'Verificación pendiente. Solicita otro código.')
  const actual=enlace?await fila('select * from caida.users where token=$1 and expires>$2 and pass',token,now):null
  check(!enlace||actual,'Inicia sesión antes de vincular.')
  const previo=await fila('select id from caida.users where email=$1 or google_id=$2',email,sub)
  let id
  if(enlace){
   check(!previo&&!(email?actual.email:actual.google_id),'Esta vinculación ya existe.')
   if(actual.clave){check(typeof pass==='string'&&pass.length>=8,'Escribe tu contraseña.');await identidad(actual.id,pass,false)}
   else if(email){check(typeof pass==='string'&&pass.length>=8&&pass.length<=128,'Crea una contraseña de 8 a 128 caracteres.');await identidad(actual.id,pass,true)}
   id=actual.id
   const cambio=await fila('update caida.users set clave=clave or $1::text is not null,email=coalesce(email,$1),google_id=coalesce(google_id,$2) where id=$3 and token=$4 returning id',email,sub,id,token)
   check(cambio)
  }else if(previo){
   check(!email,'Este correo ya tiene cuenta. Entra con tu contraseña.')
   id=previo.id
  }else{
   const nick=name||(!email?'Pana_'+uuid().slice(0,7):'')
   check(typeof nick==='string'&&/^[a-zA-Z0-9_]{3,16}$/.test(nick),'Apodo inválido. Usa de 3 a 16 letras, números o guiones bajos.')
   check(!await fila('select id from caida.users where lower(name)=lower($1)',nick),'Apodo ocupado. Elige otro y solicita un código nuevo.')
   id=uuid()
   if(email){
    check(typeof pass==='string'&&pass.length>=8&&pass.length<=128,'Contraseña de 8 a 128 caracteres.')
    await identidad(id,pass,true)
   }
   await db.unsafe('insert into caida.users(id,name,pass,email,google_id,clave) values ($1,$2,true,$3,$4,$5)',[id,nick,email,sub,!!email])
  }
  cookie=uuid()+uuid();token=await digest(cookie)
  await db.unsafe('update caida.users set token=$1,expires=$2 where id=$3',[token,now+2592000000,id])
 }
 // Recuperación: el puente ya comprobó el código enviado al correo. Aquí solo se fija la clave nueva y se abre sesión.
 if(op==='clave'){
  const email=prueba?.email
  check(typeof email==='string'&&email,'Verificación pendiente. Solicita otro código.')
  check(typeof pass==='string'&&pass.length>=8&&pass.length<=128,'Contraseña de 8 a 128 caracteres.')
  const dueno=await fila('select id from caida.users where email=$1 and pass',email)
  check(dueno,'No hay ninguna cuenta con este correo. Puedes crear una nueva.')
  await cambiarClave(dueno.id,pass)
  // La sesión nueva sustituye a cualquier otra que siguiera abierta con la clave anterior.
  cookie=uuid()+uuid();token=await digest(cookie)
  await db.unsafe('update caida.users set clave=true,token=$1,expires=$2 where id=$3',[token,now+2592000000,dueno.id])
 }
 if(op==='register')throw new Aviso('Actualiza la página para registrarte por correo.')
 if(['login','guest'].includes(op)){
  const guest=op==='guest',id=uuid(),n=guest?'Invitado_'+id.slice(0,7):name
  check(typeof n==='string'&&n.length<=254,'Usa de 3 a 16 letras, números o guiones bajos.')
  check(guest||typeof pass==='string'&&pass.length>=8&&pass.length<=128,'Contraseña de 8 a 128 caracteres.')
  const old=await fila('select id,pass,clave from caida.users where lower(name)=lower($1) or email=lower($1)',n)
  cookie=uuid()+uuid();token=await digest(cookie)
  if(op==='login'){
   check(old?.pass&&old.clave,'Usuario o clave incorrectos.')
   await identidad(old.id,pass,false)
   await db.unsafe('update caida.users set token=$1,expires=$2 where id=$3',[token,now+2592000000,old.id])
  }else{
   check(!old,'Ese nombre ya está ocupado.')
   if(!guest)await identidad(id,pass,true)
   await db.unsafe('insert into caida.users(id,name,pass,token,expires) values ($1,$2,$3,$4,$5)',[id,n,!guest,token,now+2592000000])
  }
 }
 if(!token&&op==='state')return [{}]
 return db.begin(async tx=>{
  await tx.unsafe('set local search_path = caida,pg_catalog')
  const q=(s,...p)=>{let j=0;const run=()=>tx.unsafe(s.replaceAll('?',()=>'$'+(++j)),p);return {first:async()=> (await run())[0],run:async()=>({meta:{changes:(await run()).count}})}}
  const one=(...args)=>q(...args).first()
  // El bloqueo por cuenta impide cobrar dos veces cuando se compra desde varias pestañas.
  const u=await one('select * from users where token=? and expires>? for update',token,now)
  if(!u){check(op==='state','Inicia sesión de nuevo.');return [{}]}
  const id=u.id,active='winner IS NULL AND (a=? OR b=?)'
  const current=()=>one('SELECT * FROM games WHERE '+active,id,id)
  let row=await current()
  if(op==='state'&&input.compacto&&row?.b&&row.code===code&&row.rev===input.rev&&now-Number(row.ts)<120000&&(row.b!=='bot'||JSON.parse(row.state).turn!==1))return [{sinCambios:true,left:Math.ceil((Number(row.ts)+120000-now)/1000)}]
  const compras=await tx.unsafe('select item,price from inventory where owner=$1',[id])
  const owned=compras.map(x=>x.item)
  let gasto=compras.reduce((n,x)=>n+x.price,0)
  async function info(){
   const x=await one('select coalesce(sum(case when winner=? then bet+15 else -bet end),0) as saldo,count(*) as total,count(*) filter(where winner=?) as wins from games where winner is not null and (a=? or b=?)',id,id,id,id)
   return {coins:1000+u.bonus+Number(x.saldo)-gasto,total:Number(x.total),wins:Number(x.wins)}
  }
  let stats=await info()
  if(op==='comprar'||op==='equipar'){
   check(u.pass&&!row,'Termina la partida e inicia sesión para personalizar.')
   const item=catalogo.find(x=>x[1]===input.item)
   check(item,'Artículo desconocido.')
   const [tipo,sku,,precio]=item
   if(precio&&!owned.includes(sku)){
    check(op==='comprar'&&stats.coins>=precio,'No tienes suficientes monedas o no has comprado el artículo.')
    await tx.unsafe('insert into inventory(owner,item,price) values($1,$2,$3)',[id,sku,precio])
    owned.push(sku);gasto+=precio
   }
   u.look[tipo]=sku
   await tx.unsafe('update users set look=$1::text::jsonb where id=$2',[JSON.stringify(u.look),id])
  }
  if(op==='perfil'){
   const historial=await tx.unsafe("select code,a,b,bet,ts,winner,state::jsonb->'names' as names,state::jsonb->'score' as score from games where (a=$1 or b=$1) and winner is not null order by ts desc,code desc",[id])
   const modos=[false,true].map(bot=>{
    let actual=0,record=0,ganadas=0,total=0
    for(const x of historial.slice().reverse().filter(x=>(x.b==='bot')===bot)){total++;if(x.winner===id){ganadas++;actual++}else actual=0;record=Math.max(actual,record)}
    return {actual,record,ganadas,total}
   })
   const lista=historial.map(x=>{const i=+(x.b===id),win=x.winner===id;return {rival:x.names[1-i],win,code:x.code,score:[x.score[i],x.score[1-i]],fecha:Number(x.ts),neto:win?x.bet+15:-x.bet}})
   return [{modos,lista}]
  }
  if(op==='detalle'){
   const x=await one('SELECT a,state FROM games WHERE code=? AND winner IS NOT NULL AND (a=? OR b=?)',code,id,id)
   check(x,'Partida no disponible.')
   return [{log:JSON.parse(x.state).log,i:+(x.a!==id)}]
  }
if(op==='logout'){
  check(!row,'Termina la partida antes de salir.')
  await q('UPDATE users SET token=NULL WHERE id=?',id).run();return [{},'']
 }
 // Cambio de apodo con las reglas del alta. Las partidas ya jugadas conservan el nombre con el que se jugaron.
 if(op==='apodo'){
  check(u.pass,'Crea una cuenta para elegir tu apodo.')
  check(!row,'Termina la partida antes de cambiar el apodo.')
  check(typeof name==='string'&&/^[a-zA-Z0-9_]{3,16}$/.test(name),'Apodo inválido. Usa de 3 a 16 letras, números o guiones bajos.')
  check(!await one('select id from users where lower(name)=lower(?) and id<>?',name,id),'Apodo ocupado. Elige otro.')
  // Si dos personas piden el mismo apodo a la vez, el índice único rechaza a la segunda.
  await q('UPDATE users SET name=? WHERE id=?',name,id).run().catch(e=>{throw e.code==='23505'?new Aviso('Apodo ocupado. Elige otro.'):e})
  u.name=name
 }
 // Baja: el perfil se vacía y pierde todo acceso. Las partidas se conservan porque son también el historial y el saldo de los rivales.
 if(op==='baja'){
  check(u.pass,'Este perfil no tiene una cuenta que borrar.')
  check(!row,'Termina la partida antes de borrar la cuenta.')
  check(input.confirma===u.name,'Escribe tu apodo tal como aparece para confirmar.')
  if(u.clave){
   check(typeof pass==='string'&&pass.length>=8&&pass.length<=128,'Escribe tu contraseña.')
   await identidad(id,pass,false).catch(e=>{throw e instanceof Aviso?new Aviso('Contraseña incorrecta.'):e})
  }
  await q('DELETE FROM inventory WHERE owner=?',id).run()
  await q("UPDATE users SET name=?,pass=false,clave=false,token=NULL,expires=0,email=NULL,google_id=NULL,bonus=0,look='{}' WHERE id=?",'borrado-'+id,id).run()
  // La identidad de Auth se quita al final: si falla, la transacción se deshace y la cuenta sigue intacta.
  await borrarIdentidad(id)
  return [{},'']
 }
 if(['bot','quick','room','join'].includes(op)){
  check(!row&&[0,50,100,250].includes(bet)&&stats.coins>=bet,'Comprueba tu saldo y tus mesas abiertas.')
  check(u.pass||op==='bot'&&!bet,'Crea una cuenta para jugar en línea o apostar.')
  let match=op==='quick'?await one('SELECT * FROM games WHERE quick=1 AND b IS NULL AND bet=? AND ts>? ORDER BY ts LIMIT 1',bet,now-300000):op==='join'?await one('SELECT * FROM games WHERE code=? AND b IS NULL AND ts>?',code,now-300000):null
  check(op!=='join'||match,'Sala ocupada, caducada o inexistente.')
  if(match){
   check(match.bet===bet,'Selecciona la apuesta de esta sala: '+match.bet+' monedas.')
   let g=nuevo((await one('SELECT name FROM users WHERE id=?',match.a)).name,u.name)
   g.looks=[(await one('select look from users where id=?',match.a)).look,u.look]
   check((await q('UPDATE games SET b=?,state=?,ts=?,rev=rev+1 WHERE code=? AND b IS NULL AND NOT EXISTS(SELECT 1 FROM games WHERE '+active+')',id,JSON.stringify(g),now,match.code,id,id).run()).meta.changes)
  }else{
   let bot=op==='bot',g=bot?nuevo(u.name,'Cacao IA'):null
   if(g)g.looks=[u.look,{avatar:'guaca',mano:'coral',cartas:'azul'}]
   check((await q('INSERT INTO games(code,a,b,bet,state,ts,quick) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM games WHERE '+active+')',uuid().slice(0,8).toUpperCase(),id,bot?'bot':null,bet,JSON.stringify(g),now,+(op==='quick'),id,id).run()).meta.changes)
  }
  row=await current()
 }
 if(row&&!row.b&&(now-row.ts>300000||op==='leave'&&row.code===code)){
  await q('DELETE FROM games WHERE code=? AND b IS NULL',row.code).run();row=await current()
 }
 if(row?.b){
  let g=JSON.parse(row.state),i=+(row.b===id),changed=false
  if(op==='leave'&&row.code===code&&input.rev===row.rev){g.win=1-i;log(g,'Abandono de '+g.names[i]);changed=true}
  else if(row.b!=='bot'&&now-row.ts>120000){g.win=1-g.turn;log(g,'Tiempo agotado');changed=true}
  else if(op==='play'||op==='echar'){
   check(row.code===code&&row.rev===input.rev&&g.turn===i)
   if(op==='echar')echar(g,input.orden)
   else jugar(g,input.card)
   changed=true
  }else if(row.b==='bot'&&g.turn===1&&now-row.ts>750){robot(g);changed=true}
  if(changed){
   cierre(g)
   await q('UPDATE games SET state=?,winner=?,ts=?,rev=rev+1 WHERE code=? AND rev=? AND winner IS NULL',JSON.stringify(g),g.win==null?null:g.win?row.b:row.a,now,row.code,row.rev).run()
   row=await one('SELECT * FROM games WHERE code=?',row.code)
  }
 }
 if(!row&&code&&op==='state')row=await one('SELECT * FROM games WHERE code=? AND (a=? OR b=?)',code,id,id)
 if(op==='state'&&input.compacto&&row?.b&&!row.winner&&row.code===code&&row.rev===input.rev){
  return [{sinCambios:true,left:Math.ceil((Number(row.ts)+120000-now)/1000)}]
 }
 let game
 if(row){
  let i=+(row.b===id),g=JSON.parse(row.state)
  game={code:row.code,bet:row.bet,quick:row.quick,rev:row.rev,i,bot:row.b==='bot',left:Math.ceil((Number(row.ts)+(row.b?120000:300000)-now)/1000)}
  if(g){
   Object.assign(game,{looks:g.looks,anuncios:g.anuncios,dealer:g.dealer,pendiente:g.pendiente,echada:g.echada,seq:g.seq,mov:g.mov,score:g.score,names:g.names,hand:g.h[i],opp:g.h[1-i].length,t:g.t,last:g.last,deck:g.deck.length,count:g.count,round:g.round,num:g.hand,turn:g.turn,win:g.win,log:g.log,song:canto(g.h[i])})
  }
 }
 stats=await info()
 return [{...stats,conCorreo:!!u.email,conGoogle:!!u.google_id,clave:u.clave,owned,look:u.look,name:u.name,guest:!u.pass,game,coins:stats.coins-(row&&!row.winner?row.bet:0)},cookie]

 })
}
// La clave del puente y las sesiones se cotejan por su huella.
Deno.serve(async req=>{
 try{
  if(req.method!=='POST'||await digest(req.headers.get('x-puente')||'')!==Deno.env.get('HUELLA_PUENTE'))return new Response(null,{status:403})
  const raw=req.headers.get('x-sesion')
  const [data,cookie]=await procesar(await req.json(),raw?await digest(raw):'',JSON.parse(req.headers.get('x-acceso')||'null'))
  return Response.json({data,cookie})
 }catch(e){
  if(!(e instanceof Aviso))console.error('Fallo interno',e.code,e.name,e.routine)
  return Response.json({data:{error:e instanceof Aviso?e.message:'No se pudo consultar la mesa.'}},{status:400})
 }
})