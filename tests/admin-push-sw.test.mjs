import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const script=fs.readFileSync('public/admin-push-sw.js','utf8');
function fixture(windows=[]){
 const handlers={},shown=[],opened=[];
 const self={addEventListener:(name,fn)=>{handlers[name]=fn},registration:{showNotification:async(...args)=>{shown.push(args)}},location:{origin:'https://stagematrix.site'},clients:{matchAll:async()=>windows,openWindow:async(url)=>{opened.push(url)}}};
 vm.runInNewContext(script,{self,URL});return{handlers,shown,opened};
}
test('every push displays a notification, even when its payload cannot be parsed',async()=>{
 const {handlers,shown}=fixture();let pending;
 handlers.push({data:{json(){throw new Error('invalid')}},waitUntil:p=>{pending=p}});await pending;
 assert.equal(shown.length,1);assert.equal(shown[0][1].data.url,'/admin');
});
test('push links stay inside admin and duplicate events share one notification tag',async()=>{
 const {handlers,shown}=fixture();let pending;
 handlers.push({data:{json:()=>({title:'요청',url:'https://evil.test',tag:'event-1'})},waitUntil:p=>{pending=p}});await pending;
 assert.equal(shown[0][1].data.url,'/admin');assert.equal(shown[0][1].tag,'event-1');
});
test('click opens the appropriate admin review list; foreign destinations are ignored',async()=>{
 const {handlers,opened}=fixture();let pending;
 handlers.notificationclick({notification:{close(){},data:{url:'/admin?tab=corrections'}},waitUntil:p=>{pending=p}});await pending;
 assert.deepEqual(opened,['https://stagematrix.site/admin?tab=corrections']);
 handlers.notificationclick({notification:{close(){},data:{url:'https://evil.test/admin'}},waitUntil(){assert.fail('external target')}});
});
test('clicking a notification focuses the existing admin editor without reloading or changing its URL',async()=>{
 let focused=0;
 const {handlers,opened}=fixture([{url:'https://stagematrix.site/admin?tab=venues',focus:async()=>{focused++},navigate:async()=>{assert.fail('must preserve the open editor')}}]);
 let pending;
 handlers.notificationclick({notification:{close(){},data:{url:'/admin?tab=requests'}},waitUntil:p=>{pending=p}});await pending;
 assert.equal(focused,1);assert.deepEqual(opened,[]);
});
