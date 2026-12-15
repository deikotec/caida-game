// Servidor V6. La sesión se conserva en una cookie que el navegador no expone a los scripts.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomInt,randomBytes,createPublicKey,verify} from 'node:crypto'
// Google Identity Services solo necesita el identificador público de cliente web.
const cliente=process.env.GOOGLE_CLIENT_ID||''
const page=readFileSync('caida-v6.html','utf8').replace('__CLIENTE_GOOGLE__',/^[\w-]+\.apps\.googleusercontent\.com$/.test(cliente)?cliente:'')
// Las láminas se guardan en la rama del juego y se sirven como WebP con caché.
const arteMesa=new Map(['manos','avatares','coleccion'].map(tipo=>['/arte/'+tipo+'-1.webp',Buffer.from(readFileSync('v6/'+tipo+'.b64','ascii'),'base64')]))
const retos=new Map(),limites=new Map(),pases=new Map()
setInterval(()=>{for(const tabla of [retos,limites,pases])for(const [k,v] of tabla)if(v.fin<Date.now())tabla.delete(k)},60000).unref()
let llaves=[],vence=0
async function google(jwt,nonce){
 if(!cliente||typeof jwt!=='string')return
 const partes=jwt.split('.')
 if(partes.length!==3)return
 const [a,b,f]=partes,leer=x=>JSON.parse(Buffer.from(x,'base64url').toString())
 const h=leer(a)
 if(h.alg!=='RS256')return
 if(vence<Date.now()){
  const r=await fetch('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(6000)})
  if(!r.ok)return
  llaves=(await r.json()).keys;vence=Date.now()+300000
 }
 const k=llaves.find(x=>x.kid===h.kid)
 if(!k||!verify('RSA-SHA256',Buffer.from(a+'.'+b),createPublicKey({key:k,format:'jwk'}),Buffer.from(f,'base64url')))return
 const p=leer(b)
 if(nonce&&p.nonce===nonce&&p.aud===cliente&&['accounts.google.com','https://accounts.google.com'].includes(p.iss)&&p.exp>Date.now()/1000&&p.email_verified===true&&typeof p.sub==='string'&&p.sub)return {sub:p.sub}
}
if(!process.env.PUENTE)throw Error('Falta configurar el puente privado')
// Limita los intentos de acceso y la creación masiva de usuarios durante la prueba.
const ventanas=new Map()
setInterval(()=>ventanas.clear(),60000).unref()
function permitir(ip,login){
 const clave=(login?'login:':'api:')+ip
 const usos=(ventanas.get(clave)||0)+1
 ventanas.set(clave,usos)
 return usos<=(login?15:240)
}
const puerto=Number(process.env.PORT||8301)
const servidor=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
 res.setHeader('Cache-Control','no-store')
 function fallo(status,error){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify({error}))
 }
 try{
  if(req.url==='/healthz'){res.end('ok');return}
  if(!['GET','HEAD','POST'].includes(req.method))return fallo(405,'Método inválido')
  const url=new URL(req.url,'https://'+req.headers.host)
  if(url.host!==req.headers.host||url.protocol!=='https:')return fallo(400,'Dirección inválida')
  if(arteMesa.has(url.pathname)&&req.method!=='POST'){
   const bin=arteMesa.get(url.pathname)
   res.writeHead(200,{'Content-Type':'image/webp','Content-Length':bin.length,'Cache-Control':'public,max-age=31536000,immutable'})
   return res.end(bin)
  }
  // Google envía el token por POST. Nunca lo añadimos a la URL ni al almacenamiento del navegador.
  if(url.pathname==='/auth/google'){
   const volver=estado=>{res.writeHead(303,{Location:'/?google='+estado});res.end()}
   if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))return volver('cancelado')
   let datos=''
   req.setEncoding('utf8')
   for await(const trozo of req){datos+=trozo;if(datos.length>16384)return volver('error')}
   const form=new URLSearchParams(datos)
   const cookies=String(req.headers.cookie||'').split(/;\s*/)
   const leer=k=>cookies.find(x=>x.startsWith(k+'='))?.slice(k.length+1)
   const csrf=leer('g_csrf_token'),nonce=leer('__Host-caidaInicio')
   if(!csrf||csrf!==form.get('g_csrf_token')||!nonce)return volver('cookies')
   const acceso=await google(form.get('credential'),nonce).catch(()=>null)
   if(!acceso)return volver('error')
   // El pase se consume una sola vez cuando el navegador ya ha regresado al juego.
   const ticket=randomBytes(32).toString('hex')
   pases.set(ticket,{acceso,fin:Date.now()+300000})
   res.setHeader('Set-Cookie',['__Host-caidaInicio=; Path=/; Secure; HttpOnly; SameSite=None; Max-Age=0','__Host-caidaPase='+ticket+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=300'])
   return volver('ok')
  }
  // Información accesible antes de identificarse, sin cargar scripts de terceros.
  if(url.pathname==='/privacidad'){
   res.setHeader('content-type','text/html;charset=utf-8')
   return res.end(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacidad · Caída Criolla</title>
   <style>body{background:#042c2c;color:#fff4d9;font:17px/1.6 system-ui;margin:auto;max-width:680px;padding:36px 22px 64px}a,h2{color:#ffd579}h2{font-size:21px;margin-top:32px}h1{line-height:1.15}</style>
   <a href="/">← Caída Criolla</a><h1>Privacidad de tu cuenta</h1>
   <p>Caída Criolla V6 · 14 de diciembre de 2026</p>
   <h2>Qué guardamos y para qué</h2>
   <p>Usamos tu apodo, identificador de jugador y sesión para darte acceso a la mesa. Guardamos tus partidas, jugadas, resultados, monedas virtuales, compras y preferencias para recuperar tu progreso y calcular tus estadísticas. Tu rival ve tu apodo, personalización y las jugadas compartidas.</p>
   <h2>Acceso con Google</h2>
   <p>El botón de Google carga Google Identity Services. Si eliges continuar, Google envía una credencial firmada que puede incluir nombre, foto, correo e identificador. El servidor comprueba la credencial y que el correo esté verificado. De esos datos, Caída conserva el identificador de Google para reconocer o vincular tu perfil. No usamos tu nombre ni tu foto de Google como perfil público.</p>
   <h2>Correo y sesión</h2>
   <p>Si registras o vinculas un correo, lo guardamos para identificarte y usamos Resend para entregar el código. El código caduca en diez minutos. Supabase Auth gestiona las contraseñas mediante un identificador interno. Una cookie de sesión dura hasta 30 días y el navegador recuerda tu preferencia de sonido.</p>
   <h2>Servicios y control de tus datos</h2>
   <p>Render aloja el juego y Supabase gestiona los datos y archivos. Los servidores pueden procesar información técnica como la IP para limitar abusos. Los audios de ElevenLabs están pregrabados. El juego no necesita tu micrófono.</p>
   <p>Los registros de juego y cuenta persisten después de cerrar sesión. Para consultar, corregir o solicitar la eliminación de tus datos, escribe al equipo de Caída en <a href="mailto:teributu.oficial@gmail.com">teributu.oficial@gmail.com</a> indicando tu apodo. Nunca envíes tu contraseña ni códigos. También puedes gestionar tus <a href="https://myaccount.google.com/connections">conexiones con Google</a>. Revocar el acceso en Google no elimina el historial de Caída.</p></html>`)
  }
  if(!['/','/api'].includes(url.pathname))return fallo(404,'Página no encontrada')
  let body=''
  if(url.pathname==='/api'){
   if(req.method!=='POST')return fallo(405,'Solicitud inválida')
   if(Number(req.headers['content-length'])>4096)return fallo(413,'Solicitud demasiado grande')
   req.setEncoding('utf8')
   for await(const parte of req){body+=parte;if(body.length>4096)return fallo(413,'Solicitud demasiado grande')}
   let x
   try{x=JSON.parse(body)}catch{return fallo(400,'Datos inválidos')}
   if(!x||typeof x.op!=='string'||(x.code!=null&&!/^[A-F0-9]{8}$/.test(x.code)))return fallo(400,'Comprueba el código de ocho caracteres.')
   const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').at(-1).trim()
   if(!permitir(ip,['login','register','guest','codigo','correo','clave','google','apodo','baja'].includes(x.op)))return fallo(429,'Demasiadas solicitudes. Espera un minuto.')
  }
  if(url.pathname==='/'){
   const nonce=randomBytes(24).toString('hex')
   res.setHeader('Set-Cookie','__Host-caidaInicio='+nonce+'; Path=/; Secure; HttpOnly; SameSite=None; Max-Age=3600')
   res.setHeader('content-type','text/html;charset=utf-8')
   return res.end(page.replace('__NONCE_GOOGLE__',nonce))
  }
  if(req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!==url.origin))return fallo(403,'Origen inválido')
  const sesion=req.headers.cookie?.match(/(?:^|; *)caida6=([a-f0-9]{64})\b/)?.[1]||''
  // Solo se remiten identidades verificadas aquí. No se reenvían cabeceras del navegador.
  let acceso=null
  const x=JSON.parse(body),ahora=Date.now()
  if(x.op==='codigo'){
   const email=String(x.email||'').trim().toLowerCase()
   if(email.length>254||!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))return fallo(400,'Revisa el correo electrónico.')
   if((limites.get(email)?.fin||0)>ahora)return fallo(429,'Espera un minuto para pedir otro código.')
   if(!permitir('envios',true))return fallo(429,'Espera un minuto antes de solicitar otro código.')
   // Un código de recuperación solo sirve para cambiar la contraseña, nunca para registrar o vincular.
   const recuperar=x.recuperar===true
   limites.set(email,{fin:ahora+60000})
   const pin=String(randomInt(100000,1000000)),reto=randomBytes(24).toString('hex')
   const envio=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'content-type':'application/json'},body:JSON.stringify({from:'Caída Criolla <caida@bastadeexcusas.com>',to:[email],subject:'Tu código de Caída Criolla',text:'Tu código para '+(recuperar?'restablecer tu contraseña':x.link?'vincular tu correo a tu perfil':'crear tu cuenta')+' es '+pin+'. Caduca en 10 minutos. No lo compartas. Si no lo solicitaste, ignora este correo.'}),signal:AbortSignal.timeout(10000)})
   if(!envio.ok){console.warn('Entrega de correo',envio.status);return fallo(502,'No se pudo enviar el código. Inténtalo más tarde.')}
   retos.set(reto,{email,pin,link:!recuperar&&!!x.link,recuperar,sesion,fin:ahora+600000,intentos:5})
   res.setHeader('content-type','application/json');return res.end(JSON.stringify({reto}))
  }
  if(x.op==='correo'||x.op==='clave'){
   const v=retos.get(x.reto)
   if(!v||v.fin<ahora||v.recuperar!==(x.op==='clave')||v.link!==(x.link===true)||v.sesion!==sesion)return fallo(400,'Solicita otro código.')
   if(--v.intentos<=0)retos.delete(x.reto)
   if(x.pin!==v.pin)return fallo(400,'Código incorrecto.')
   retos.delete(x.reto);acceso={email:v.email}
  }
  if(x.op==='google'){
   const ticket=req.headers.cookie?.match(/(?:^|; *)__Host-caidaPase=([a-f0-9]{64})\b/)?.[1]
   const pase=pases.get(ticket)
   if(!pase||pase.fin<Date.now())return fallo(400,'El acceso ha caducado. Vuelve a elegir tu cuenta de Google.')
   pases.delete(ticket)
   acceso=pase.acceso
  }
  const resp=await fetch('https://pxmwxjemratgxnkfpamc.supabase.co/functions/v1/caida',{method:'POST',headers:{'content-type':'application/json','x-puente':process.env.PUENTE,'x-sesion':sesion,'x-acceso':JSON.stringify(acceso)},body,signal:AbortSignal.timeout(25000)})
  const {data,cookie}=await resp.json()
  if(!data)return fallo(502,'Servicio de partidas no disponible.')
  if(typeof cookie==='string')res.setHeader('set-cookie','caida6='+cookie+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(cookie?2592000:0))
  res.writeHead(resp.status,{'content-type':'application/json;charset=utf-8'})
  res.end(JSON.stringify(data))
 }catch{fallo(500,'Error al consultar el servidor. Inténtalo otra vez.')}
})
servidor.listen(puerto,'0.0.0.0',()=>console.log('Caída v6 disponible en el puerto '+puerto))
process.on('SIGTERM',()=>servidor.close(()=>process.exit(0)))