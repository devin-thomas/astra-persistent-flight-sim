import type {IncomingMessage,ServerResponse} from 'node:http'
import {serveData} from '../server/data.ts'
export default async function flight(req:IncomingMessage,res:ServerResponse){
 const url=new URL(req.url??'/','http://localhost')
 res.setHeader('Cache-Control','no-store')
 if(req.method==='GET'&&url.searchParams.get('op')==='data')return serveData(url.searchParams,res)
 res.statusCode=404;res.end('Not found')
}
