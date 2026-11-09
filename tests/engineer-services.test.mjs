import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newEngineerService,newCareerEntry,validateEngineerOfferings,formatServicePrice,serviceSummary,safeProfileLink,safeContactLink,safeKakaoChatLink,normalizeServices,offeringReviewText,liveServiceCategories,livePriceUnits,liveServiceModes,convertToLiveService,needsLiveServiceReview,liveRateUnitChange,validateEngineerPublication,normalizeContactInput,serviceCategoryLabel} from '../lib/engineer-services.ts';
const priced=()=>({...newEngineerService(),priceType:'from',amount:250000,unit:'day',includedHours:8,category:'foh',mode:'onsite',title:'페스티벌 FOH',eventTypes:['festival'],tax:'excluded',addons:[{id:'setup',kind:'setup',label:'전날 셋업',priceType:'fixed',amount:180000,unit:'day',note:'별도 소집 시'},{id:'rehearsal',kind:'rehearsal',label:'리허설',priceType:'included',amount:null,unit:'hour',note:'당일 기본 시간 안에서'}]});
test('rate cards preserve unit, starting price, included and negotiable conditions',()=>{
 const service=priced();assert.doesNotThrow(()=>validateEngineerOfferings([service],[]));
 assert.equal(formatServicePrice(service),'250,000원부터 / 일');assert.equal(formatServicePrice(service.addons[0]),'180,000원 / 일');assert.equal(formatServicePrice(service.addons[1]),'기본 요금에 포함');assert.equal(formatServicePrice(newEngineerService()),'별도 협의');
 assert.match(serviceSummary(service),/8시간 기준/);assert.match(offeringReviewText([service]),/페스티벌/);assert.match(offeringReviewText([service]),/전날 셋업/);assert.match(offeringReviewText([service]),/부가세 별도/);
});
test('only the three requested parts and custom other categories can be registered',()=>{
 for(const category of Object.keys(liveServiceCategories))assert.doesNotThrow(()=>validateEngineerOfferings([{...priced(),category,customCategory:category==='other'?'RF 관리':''}],[]));
 assert.doesNotThrow(()=>validateEngineerOfferings([],[]));
 assert.deepEqual(normalizeServices(null),[]);assert.deepEqual(normalizeServices([{title:'bad',category:'toString'}]),[]);
});
test('money and scope validation reject invalid or misleading quoted amounts',()=>{
 for(const amount of [-1,0,1.5,100000001,Infinity,NaN])assert.throws(()=>validateEngineerOfferings([{...priced(),amount}],[]),/요금/);
 assert.throws(()=>validateEngineerOfferings([{...priced(),priceType:'quote',amount:null}],[]),/가격/);
 assert.throws(()=>validateEngineerOfferings([{...priced(),addons:[{...priced().addons[1],amount:1000}]}],[]),/포함/);
 assert.throws(()=>validateEngineerOfferings([{...priced(),includedHours:25}],[]),/기준/);
 assert.throws(()=>validateEngineerOfferings([{...priced(),category:'admin'}],[]),/종류/);
 assert.throws(()=>validateEngineerOfferings(Array.from({length:13},newEngineerService),[]),/12개/);
});
test('career chronology and links protect public profiles while allowing ongoing freelance work',()=>{
 const career={...newCareerEntry(),organization:'테스트 크루',start:'2024-01',current:true};assert.doesNotThrow(()=>validateEngineerOfferings([],[career]));
 assert.throws(()=>validateEngineerOfferings([],[{...career,end:'2025-01'}]),/기간/);
 assert.throws(()=>validateEngineerOfferings([],[{...career,current:false,start:'2025-01',end:'2024-01'}]),/기간/);
 assert.throws(()=>validateEngineerOfferings([],[{...career,start:'2024-13'}]),/날짜/);
 assert.throws(()=>validateEngineerOfferings([],[{...career,url:'javascript:alert(1)'}]),/링크/);
 assert.equal(safeProfileLink('javascript:alert(1)'),null);assert.equal(safeProfileLink('data:text/html,hello'),null);assert.equal(safeContactLink('mailto:crew@example.test'),'mailto:crew@example.test');
});

test('new rate cards use onsite day rates with no studio work limits',()=>{
 const item=newEngineerService();
 assert.equal(item.category,'foh');assert.equal(item.mode,'onsite');assert.equal(item.unit,'day');
 assert.equal(item.priceType,'fixed');assert.equal(item.amount,null);
 for(const key of ['trackLimit','revisions','turnaroundDays'])assert.equal(item[key],null);
 assert.equal(Object.hasOwn(livePriceUnits,'track'),false);
 assert.equal(Object.hasOwn(liveServiceModes,'remote'),false);
});
test('studio categories and terms require explicit conversion while historical records stay readable',()=>{
 for(const category of ['mixing','mastering','recording']){
  const old={...newEngineerService(),title:'기존 스튜디오 작업',category,mode:'remote',unit:'track',priceType:'fixed',amount:150000,trackLimit:32,revisions:2,turnaroundDays:7,scope:'기존 설명',addons:[{id:'revision',kind:'other',label:'추가 작업',priceType:'fixed',amount:30000,unit:'track',note:'기존 조건'}]};
  assert.equal(normalizeServices([old])[0].amount,150000);
  assert.throws(()=>validateEngineerOfferings([old],[]),/라이브 현장 요금으로 전환/);
  const live=convertToLiveService(old,'foh');
  assert.equal(live.id,old.id);assert.equal(live.amount,null);assert.equal(live.priceType,'fixed');assert.equal(live.unit,'day');
  assert.equal(live.scope,'기존 설명');assert.equal(live.trackLimit,null);assert.equal(live.revisions,null);assert.equal(live.turnaroundDays,null);
  assert.equal(live.addons[0].amount,null);assert.equal(live.addons[0].priceType,'quote');assert.equal(live.addons[0].unit,'day');
  assert.equal(old.amount,150000);assert.equal(old.addons[0].amount,30000);
  assert.equal(needsLiveServiceReview(live),false);assert.doesNotThrow(()=>validateEngineerOfferings([live],[],{requirePrices:false}));
 }
 for(const patch of [{mode:'remote'},{unit:'track'},{trackLimit:32},{revisions:2},{turnaroundDays:7}])
  assert.throws(()=>validateEngineerOfferings([{...newEngineerService(),...patch}],[]),/라이브 현장 요금으로 전환/);
});
test('changing a legacy per-track unit cannot silently turn its amount into a day rate',()=>{
 assert.deepEqual(liveRateUnitChange({unit:'track'},'day'),{unit:'day',priceType:'fixed',amount:null});
 assert.deepEqual(liveRateUnitChange({unit:'day'},'hour'),{unit:'hour'});
});

test('required publication fields reject missing or invalid photo, name, contact and rates',()=>{
 const profile={display_name:'테스트 엔지니어',profile_image_url:'https://example.test/photo.jpg',contact_url:'010-1234-5678',services:[priced()]};
 assert.doesNotThrow(()=>validateEngineerPublication(profile));
 for(const [key,value,pattern] of [['display_name',' ',/이름/],['profile_image_url',null,/사진/],['contact_url','',/연락처/],['services',[],/가격/]])
  assert.throws(()=>validateEngineerPublication({...profile,[key]:value}),pattern);
 assert.throws(()=>validateEngineerPublication({...profile,contact_url:'javascript:alert(1)'}),/연락처/);
 assert.throws(()=>validateEngineerPublication({...profile,profile_image_url:'data:image/png;base64,fake'}),/사진/);
 for(const service of [{...priced(),amount:null},{...priced(),priceType:'quote',amount:null}])
  assert.throws(()=>validateEngineerPublication({...profile,services:[service]}),/요금|가격/);
 assert.doesNotThrow(()=>validateEngineerPublication({...profile,contact_url:'',links:[{kind:'Email',url:'mailto:crew@example.test'}]}));
 assert.throws(()=>validateEngineerPublication({...profile,contact_url:'',links:[{kind:'Portfolio',url:'https://example.test'}]}),/연락처/);
});
test('other work needs a custom classification that appears on the public card and review text',()=>{
 const service={...priced(),category:'other',customCategory:''};
 assert.throws(()=>validateEngineerOfferings([service],[]),/기타 업무 분류/);
 service.customCategory='RF 코디네이션';
 assert.doesNotThrow(()=>validateEngineerOfferings([service],[]));
 assert.equal(serviceCategoryLabel(service),'RF 코디네이션');
 assert.match(offeringReviewText([service]),/RF 코디네이션/);
 assert.deepEqual(Object.values(liveServiceCategories),['라이브 믹싱 (콘솔 운용)','스테이지 크루 (무대 진행)','셋팅 혹은 철수','기타']);
});
test('drafts can be incomplete while published work always needs a numeric base price',()=>{
 assert.doesNotThrow(()=>validateEngineerOfferings([newEngineerService()],[],{requirePrices:false}));
 assert.throws(()=>validateEngineerOfferings([newEngineerService()],[]),/요금/);
 assert.doesNotThrow(()=>validateEngineerOfferings([{...newEngineerService(),category:'other',customCategory:''}],[],{requirePrices:false}));
 assert.throws(()=>validateEngineerOfferings([{...newEngineerService(),amount:-1}],[],{requirePrices:false}),/요금/);
});
test('phone and email contacts normalize to working public links without allowing script schemes',()=>{
 assert.equal(normalizeContactInput(' 010-1234-5678 '),'tel:01012345678');
 assert.equal(safeContactLink('+82 10-1234-5678'),'tel:+821012345678');
 assert.equal(safeContactLink('crew@example.test'),'mailto:crew@example.test');
 assert.equal(safeContactLink('tel:01012345678'),'tel:01012345678');
 assert.equal(safeContactLink('tel:010;alert(1)'),null);
 assert.equal(safeContactLink('javascript:alert(1)'),null);
});

 test('Kakao chat links accept only HTTPS open chat and channel chat destinations',()=>{
  for(const url of ['https://open.kakao.com/o/example123','https://pf.kakao.com/_Ab123/chat']) assert.equal(safeKakaoChatLink(url),url);
  for(const url of ['https://accounts.kakao.com/','https://pf.kakao.com/_Ab123','http://open.kakao.com/o/example','https://open.kakao.com.evil.test/o/example','https://open.kakao.com@evil.test/o/example','https://evil.test/?next=https://open.kakao.com/o/example','https://open.kakao.com/o/example/other','mailto:crew@example.test','kakaotalk://chat?user=123','https://user@open.kakao.com/o/example']) assert.equal(safeKakaoChatLink(url),null);
 });

test('bare website domains normalize to HTTPS without permitting unsafe schemes',()=>{
 assert.equal(safeContactLink('example.com@evil.test'),'mailto:example.com@evil.test');
 for(const value of ['soundoo.kr','www.example.com','example.com/portfolio?lang=ko']) assert.equal(safeContactLink(value),`https://${value}${value.includes('/')?'':'/'}`);
 for(const value of ['javascript:alert(1)','data:text/html,test','/relative','not a website']) assert.equal(safeContactLink(value),null);
});
