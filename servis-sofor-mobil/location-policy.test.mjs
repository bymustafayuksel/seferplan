import {test} from 'node:test';
import assert from 'node:assert/strict';
import {latestFresh} from './src/location-policy.ts';
const now=100000;
const point=(timestamp=now)=>({timestamp,coords:{latitude:40,longitude:31,accuracy:10,speed:4}});
test('Arka plan toplu noktalarında yalnız güncel ve geçerli son nokta kullanılır',()=>{
 const points=[point(now-5000),point(now-1000),point(now-40000)];
 assert.equal(latestFresh(points,now),points[1]);assert.equal(points[0].timestamp,now-5000);
});
test('Eski, gelecekte, hatalı veya doğruluğu yetersiz GPS gönderilmez',()=>{
 for(const p of [point(now-31000),point(now+6000),{...point(),coords:{...point().coords,latitude:NaN}},{...point(),coords:{...point().coords,accuracy:null}},{...point(),coords:{...point().coords,accuracy:150}}])assert.equal(latestFresh([p],now),undefined);
});
