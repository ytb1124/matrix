import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSourceUrl, localizedHref, translateText, translationKey, translationCandidates } from '../lib/i18n.ts';
import { parseTranslations, translationInput } from '../lib/translations/model.ts';
import { collectPublicStrings } from '../lib/translation-service.ts';
import { transformLocalizedUi } from '../build/localized-ui.ts';
import { safeAuthNext, authCompletionPath } from '../lib/account-auth.ts';

test('localized URLs preserve encoded slugs, filters and fragments without changing APIs or external links', () => {
  for (const path of ['/venues?q=Hongdae&day=saturday#stage','/engineers/Sung%20Min%20Kwak','/resources#ear-training']) {
    const english=localizedHref(path,'en');
    assert.equal(localizedHref(english,'en'),english);
    assert.equal(localizedHref(english,'ko'),path);
  }
  for (const path of ['/api/translations','/admin?tab=venues','/auth/callback','/files/venue-equipment/a.pdf','//external.test','https://external.test/a','#audio']) assert.equal(localizedHref(path,'en'),path);
  for (const suffix of ['?q=Hongdae', '#explore', '?q=Hongdae#explore']) {
    assert.equal(localizedHref('/'+suffix,'en'),'/en'+suffix);
    assert.equal(localizedHref('/en'+suffix,'ko'),'/'+suffix);
  }
});

test('translation uses current source, preserves equipment models and substitutes quantities', () => {
  const dictionary={'공연장 찾기':'Find venues','좌석 {0}명':'{0} seated','홍대':'Hongdae'};
  assert.equal(translateText('공연장 찾기','en',dictionary),'Find venues');
  assert.equal(translateText('공연장 찾아보기','en',dictionary),'공연장 찾아보기');
  assert.equal(translateText('공연장 찾기','ko',dictionary),'공연장 찾기');
  assert.equal(translateText('MIDAS M32R · 32ch · 48kHz','en',dictionary),'MIDAS M32R · 32ch · 48kHz');
  assert.equal(translateText('좌석 150명','en',dictionary),'150 seated');
  assert.equal(translateText('홍대 · MIDAS M32','en',dictionary),'Hongdae · MIDAS M32');
  const numbered = {...dictionary, '녹번':'Nokbeon', '{0}번 {1} {2}':'No. {0} {1} {2}'};
  assert.equal(translateText('녹번 · 좌석 350명','en',numbered),'Nokbeon · 350 seated');
  assert.equal(translateText('2번 XLR IN','en',numbered),'No. 2 XLR IN');
  assert.equal(translateText('좌석 150명 · 스탠딩 300명','en',{...dictionary,'스탠딩 {0}명':'{0} standing'}),'150 seated · 300 standing');
  assert.equal(translateText('200,000원 / 일','en',{'{0}원{1} / {2}':'KRW {0}{1} / {2}','일':'day'}),'KRW 200,000 / day');
  assert.equal(translationKey('좌석 150명'),'좌석 {0}명');
  assert.ok(translationCandidates('새 이름 | MATRIX 엔지니어').includes('새 이름'));
});

test('AI output must contain every requested field and preserve placeholders', () => {
  assert.deepEqual(parseTranslations({0:'Venue hire',1:'Capacity: {0}'},['대관','수용 {0}명']),{'대관':'Venue hire','수용 {0}명':'Capacity: {0}'});
  assert.throws(()=>parseTranslations({0:'Capacity'},['수용 {0}명']),/placeholder/);
  assert.throws(()=>parseTranslations({},['대관']),/Missing translation/);
  assert.throws(()=>parseTranslations('not JSON',['대관']));
});

test('source extraction ignores nontext primitives and overlong content', () => {
  assert.deepEqual([...collectPublicStrings({description:'  공개된   설명 ',url:'https://example.test',capacity:100,notes:['반입 안내'],empty:null,long:'가'.repeat(4001)})],['공개된 설명','반입 안내']);
  assert.ok(collectPublicStrings('월~목 대학생 80만원 / 일반 90만원 · 금 110만원').has('월~목 대학생 80만원 / 일반 90만원'));
});

test('render transform localizes displayed values while retaining original form state and handlers', () => {
  const source=`'use client'; export function Filter(){ return <form action="/venues"><input value="홍대" placeholder="지역 검색" onChange={save}/><select value={area} onChange={pick}><option>홍대</option><option value="전체">전체</option></select><a href="/venues">공연장 찾기</a></form> }`;
  const result=transformLocalizedUi(source,'filter.tsx');
  assert.match(result,/^'use client';/);
  assert.match(result,/value="홍대"/);
  assert.match(result,/onChange=\{save\}/);
  assert.match(result,/onChange=\{pick\}/);
  assert.match(result,/as="option">홍대<\/MxL>/);
  assert.match(result,/as="a" href="\/venues"/);
  assert.match(result,/MxT/);
});

test('authentication preserves English destinations without permitting login loops or external redirects', () => {
  assert.equal(safeAuthNext('/en/venues?q=Hongdae'),'/en/venues?q=Hongdae');
  assert.equal(safeAuthNext('/en/login?next=/en/account'),'/');
  assert.equal(safeAuthNext('/en/auth/callback'),'/');
  assert.equal(safeAuthNext('//evil.test/en/account'),'/');
  assert.match(authCompletionPath('/en/venues',true,false),/^\/en\/account\?/);
  assert.equal(new URL(authCompletionPath('/en/account',true,false),'https://matrix.test').searchParams.get('next'),'/en');
  assert.equal(authCompletionPath('/en/venues',true,true),'/en/venues');
});

test('venue rates retain their won value through translation, including ranges and mixed units', () => {
  const sources = ['65만~75만원, 연장 12만원, 부속 3,000원, 대관 181만5천원'];
  assert.equal(JSON.parse(translationInput(sources))[0], '[[KRW_0]]–[[KRW_1]], 연장 [[KRW_2]], 부속 [[KRW_3]], 대관 [[KRW_4]]');
  const result = parseTranslations({0: '[[KRW_0]]–[[KRW_1]]; overtime [[KRW_2]], extras [[KRW_3]], hire [[KRW_4]]'}, sources);
  assert.equal(result[sources[0]], 'KRW 650,000–KRW 750,000; overtime KRW 120,000, extras KRW 3,000, hire KRW 1,815,000');
  assert.throws(() => parseTranslations({0:'KRW 12,000'}, ['12만원']), /currency placeholder/);
});

test('source URLs with spaces stay intact while URL input instructions are translated', () => {
  assert.equal(isSourceUrl('https://example.com/조명 회로.pdf'), true);
  assert.equal(isSourceUrl('https://로 시작하는 주소를 입력하세요.'), false);
  assert.equal(isSourceUrl('https:// (선택)'), false);
});
