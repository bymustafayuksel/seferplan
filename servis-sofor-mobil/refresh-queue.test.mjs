import assert from 'node:assert/strict';
import test from 'node:test';
import {createRefreshQueue} from './src/refresh-queue.ts';

function deferred(){
 let resolve;
 const promise=new Promise(done=>{resolve=done;});
 return {promise,resolve};
}

test('Periyodik yenilemeler aynı isteği paylaşır; işlem sonrası yenileme onun ardından yeni veri alır',async()=>{
 const requests=[];
 const load=createRefreshQueue(()=>{const next=deferred();requests.push(next);return next.promise;});
 const first=load();
 const periodic=load();
 const afterAction=load(true);
 assert.equal(requests.length,1);
 requests[0].resolve(true);
 assert.equal(await first,true);
 assert.equal(await periodic,true);
 await Promise.resolve();
 assert.equal(requests.length,2);
 requests[1].resolve(true);
 assert.equal(await afterAction,true);
});
