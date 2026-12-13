import type {IncomingMessage,ServerResponse} from 'node:http'
import {Envelope,describe} from '../src/engine/commands.ts'
import {z} from 'zod'
import {send} from '../server/http.ts'
import {serveData} from '../server/data.ts'
import {fail,servePrivate} from '../server/http.ts'
export default async function flight(req:IncomingMessage,res:ServerResponse){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 try{
  const url=new URL(req.url??'/','http://localhost')
  if(req.method==='GET'&&url.searchParams.get('op')==='schema')return send(res,{...describe(),envelope:z.toJSONSchema(Envelope)})
  if(req.method==='GET'&&url.searchParams.get('op')==='data')return await serveData(url.searchParams,res)
  return await servePrivate(req,res,url)
 }catch(e){fail(res,e)}
}
