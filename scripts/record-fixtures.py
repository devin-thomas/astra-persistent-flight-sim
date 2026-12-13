"""Normalize only the redistributable fields, never a raw response or a token."""
import datetime, json, pathlib, sys
root=pathlib.Path(sys.argv[1])
def read(name):
    return json.loads((root/(name+'.json')).read_text())
q=read('quakes')
a=read('atlas')['query']['geosearch']
w=read('weather')[0]
data={
 'weather':dict(station=w['icaoId'],speed=w['wspd'],direction=w['wdir'],observed=w['obsTime']*1000,clouds={'OVC':1,'BKN':.72,'SCT':.5,'FEW':.2}.get(w['cover'],0)),
 'quakes':[dict(lon=i['geometry']['coordinates'][0],lat=i['geometry']['coordinates'][1],km=i['geometry']['coordinates'][2],mag=i['properties']['mag'],time=i['properties']['time'],id=i['id']) for i in q['features']],
 'atlas':[dict(id=i['pageid'],title=i['title'],lat=i['lat'],lon=i['lon']) for i in a]
}
print('import type {Payload} from "./contracts.ts"')
print('// Recorded 2026-12-13, KSAT METAR and vicinity; USGS global M4.5+ day. See docs/SOURCES.md.')
print('export const recorded:Payload='+json.dumps(data,ensure_ascii=False,indent=2))
print('export const recordedAt='+str(q['metadata']['generated']))
