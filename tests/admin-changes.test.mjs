import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAdminIdentity } from '../lib/admin-identity.ts';
import { planEditableRows } from '../lib/admin-row-sync.ts';
import { changeValue, changeFieldLabel, loadAdminChanges } from '../lib/admin-change-history.ts';
test('identities display names with their emails and avoid repeated email labels',()=>{
 assert.equal(formatAdminIdentity('유태빈','ytb1124@naver.com'),'유태빈 (ytb1124@naver.com)');
 assert.equal(formatAdminIdentity('same@example.test','same@example.test'),'same@example.test');
});
test('unchanged linked data is retained without false delete/insert audit events',()=>{
 const row={id:'a',day_type:'weekday',price_krw:100,raw_text:'평일',notes:'keep'};
 assert.deepEqual(planEditableRows([row],[{day_type:'weekday',price_krw:100,raw_text:'평일'}],'day_type'),{inserts:[],updates:[],removes:[]});
 const plan=planEditableRows([row],[{day_type:'weekday',price_krw:200,raw_text:'평일'}],'day_type');
 assert.equal(plan.updates[0].id,'a');assert.equal(plan.updates[0].value.price_krw,200);assert.deepEqual(plan.removes,[]);
 assert.deepEqual(planEditableRows([row],[],'day_type').removes,['a']);
});
test('history queries use server-side filters and bounded pagination and propagate failures',async()=>{
 const calls=[];const query={};
 for(const name of ['select','order','eq','ilike','range']) query[name]=(...args)=>{calls.push([name,...args]);return query};
 query.then=(resolve)=>Promise.resolve({data:[],count:23,error:null}).then(resolve);
 const result=await loadAdminChanges({from:(table)=>{assert.equal(table,'admin_change_events');return query}},1,20,'venue','50%');
 assert.equal(result.total,23);assert.ok(calls.some(c=>c[0]==='range'&&c[1]===20&&c[2]===39));
 assert.ok(calls.some(c=>c[0]==='eq'&&c[1]==='entity_type'&&c[2]==='venue'));
 assert.ok(calls.some(c=>c[0]==='ilike'&&c[2]==='%50\\%%'));
 query.then=(resolve)=>Promise.resolve({data:null,error:new Error('denied')}).then(resolve);
 await assert.rejects(()=>loadAdminChanges({from:()=>query},0,20,'all',''),/denied/);
});
test('diff labels preserve false, zero and nested values',()=>{
 assert.equal(changeValue(false),'아니요');assert.equal(changeValue(0),'0');assert.equal(changeValue(null),'미설정');
 assert.equal(changeFieldLabel('price_krw'),'대관료(원)');assert.match(changeValue([{name:'M32'}]),/M32/);
});
