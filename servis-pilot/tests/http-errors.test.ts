import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestJson,HttpError} from '../lib/http.ts';
test('401 oturumu kapatır, sunucu hatası kapatmaz',async t=>{
 let expired=0;
 const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({error:'Oturum kapandı'},{status:401}));
 await assert.rejects(()=>requestJson('/test',{},()=>expired++),e=>e instanceof HttpError&&e.status===401);assert.equal(expired,1);
 mock.mock.mockImplementation(async()=>Response.json({error:'Sunucu meşgul'},{status:503}));
 await assert.rejects(()=>requestJson('/test',{},()=>expired++),e=>e instanceof HttpError&&e.status===503);assert.equal(expired,1);
 await assert.rejects(()=>requestJson('/test',{method:'POST'},()=>expired++),e=>e instanceof HttpError&&e.status===503&&e.uncertain);assert.equal(expired,1);
});
test('Yazma isteğinde bağlantı kopması kesin başarısız diye gösterilmez ve tekrar gönderilmez',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>{throw Error('network');});
 await assert.rejects(()=>requestJson('/test',{method:'POST'}),e=>e instanceof HttpError&&e.uncertain);
 assert.equal(mock.mock.callCount(),1);
});
