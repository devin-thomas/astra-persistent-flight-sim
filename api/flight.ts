import type {IncomingMessage,ServerResponse} from 'node:http'
import {Envelope,describe} from '../src/engine/commands.ts'
import {z} from 'zod'
import {providers} from '../server/signals.ts'
import {service} from '../server/storage.ts'
import {serveData} from '../server/data.ts'
import {fail,servePrivate,send} from '../server/http.ts'
export default async function flight(req:IncomingMessage,res:ServerResponse){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 try{
  const url=new URL(req.url??'/','http://localhost')
  if(req.method==='GET'&&url.searchParams.get('op')==='schema')return send(res,{...describe(),envelope:z.toJSONSchema(Envelope)})
  if(req.method==='GET'&&url.searchParams.get('op')==='data'){
   await serveData(url.searchParams,res)
   try{await providers((await service(req.headers.host??'')).db)}catch{/* Statistics cannot block or replace the provider result. */}
   return
  }
  return await servePrivate(req,res,url)
 }catch(e){fail(res,e)}
}
