// Servidor V6. La sesión se conserva en una cookie que el navegador no expone a los scripts.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const page=readFileSync('caida-v6.html')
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
 res.setHeader('Referrer-Policy','no-referrer')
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
   if(!permitir(ip,['login','register','guest'].includes(x.op)))return fallo(429,'Demasiadas solicitudes. Espera un minuto.')
  }
  if(url.pathname==='/'){res.setHeader('content-type','text/html;charset=utf-8');return res.end(page)}
  if(req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!==url.origin))return fallo(403,'Origen inválido')
  const sesion=req.headers.cookie?.match(/(?:^|; *)caida6=([a-f0-9]{64})\b/)?.[1]||''
  const resp=await fetch('https://pxmwxjemratgxnkfpamc.supabase.co/functions/v1/caida',{method:'POST',headers:{'content-type':'application/json','x-puente':process.env.PUENTE,'x-sesion':sesion},body,signal:AbortSignal.timeout(25000)})
  const {data,cookie}=await resp.json()
  if(!data)return fallo(502,'Servicio de partidas no disponible.')
  if(typeof cookie==='string')res.setHeader('set-cookie','caida6='+cookie+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(cookie?2592000:0))
  res.writeHead(resp.status,{'content-type':'application/json;charset=utf-8'})
  res.end(JSON.stringify(data))
 }catch{fallo(500,'Error al consultar el servidor. Inténtalo otra vez.')}
})
servidor.listen(puerto,'0.0.0.0',()=>console.log('Caída v6 disponible en el puerto '+puerto))
process.on('SIGTERM',()=>servidor.close(()=>process.exit(0)))