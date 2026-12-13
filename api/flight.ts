import type {IncomingMessage,ServerResponse} from 'node:http'
import {serveData} from '../server/data.ts'
import {fail,servePrivate} from '../server/http.ts'
export default async function flight(req:IncomingMessage,res:ServerResponse){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 try{
  const url=new URL(req.url??'/','http://localhost')
  if(req.method==='GET'&&url.searchParams.get('op')==='data')return await serveData(url.searchParams,res)
  return await servePrivate(req,res,url)
 }catch(e){fail(res,e)}
}
