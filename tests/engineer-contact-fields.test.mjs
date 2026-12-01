import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import ts from 'typescript';
import { engineerKakaoChatUrl, withEngineerKakaoChat, newEngineerService, validateEngineerPublication } from '../lib/engineer-services.ts';

// Exercise the actual form normalization and DB payload without mounting the form.
const source = (await fs.readFile(new URL('../components/engineer-fields.tsx', import.meta.url), 'utf8'))
  .replace('@/lib/engineer-profile', new URL('../lib/engineer-profile.ts', import.meta.url).href)
  .replace('@/lib/engineer-services', new URL('../lib/engineer-services.ts', import.meta.url).href)
  .replace(/import \{ EngineerOfferingFields \} from [^;]+;/, 'const EngineerOfferingFields = () => null;')
  .replace(/import \{ EngineerProjectFields \} from [^;]+;/, 'const EngineerProjectFields = () => null;');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText.replace('"react/jsx-runtime"', JSON.stringify(import.meta.resolve('react/jsx-runtime')));
const { blankEngineerFields, engineerFieldsPayload, normalizeEngineerFields } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const url = 'https://open.kakao.com/o/example123';
const phone = '010-1234-5678';
const fields = () => ({ ...blankEngineerFields, display_name: '연락처 테스트', contact_url: phone, services: [{ ...newEngineerService(), amount: 250000 }], links: [{ kind: 'Website', label: 'Portfolio', url: 'https://example.test' }] });

test('homepage project fields and CV survive repeated form saves and removals', () => {
  const project = { artist: '아티스트', project: '공연', role: 'FOH', venue: '공연장', date: '2026', description: '공연 소개', url: 'https://example.test/video', category: 'research', imageUrl: 'https://example.test/photo.jpg', roleDescription: '시스템 측정 및 믹싱', featured: true, resources: [{ label: '보고서', url: 'https://example.test/report.pdf' }] };
  let payload = engineerFieldsPayload({ ...fields(), credits: [project], links: [{ kind: 'CV', label: '이력서', url: 'https://example.test/cv.pdf' }] });
  for (let i = 0; i < 3; i++) payload = engineerFieldsPayload(normalizeEngineerFields(payload));
  assert.deepEqual(payload.credits, [project]);
  assert.ok(payload.links.some(link => link.kind === 'CV'));
  assert.deepEqual(engineerFieldsPayload({ ...normalizeEngineerFields(payload), credits: [] }).credits, []);
});

test('separate Kakao field survives save and reload alongside a phone number', () => {
  const value = fields();
  const payload = engineerFieldsPayload({ ...value, links: withEngineerKakaoChat(value.links, ` ${url} `) });
  assert.equal(payload.contact_url, 'tel:01012345678');
  assert.equal(payload.links.filter(link => link.kind === 'KakaoTalk').length, 1);
  assert.equal(engineerKakaoChatUrl(payload.links), url);
  const reloaded = normalizeEngineerFields(payload);
  assert.equal(engineerKakaoChatUrl(reloaded.links, reloaded.contact_url), url);
  assert.equal(reloaded.contact_url, 'tel:01012345678');
  assert.equal(engineerFieldsPayload(reloaded).links.filter(link => link.kind === 'KakaoTalk').length, 1);
  assert.ok(reloaded.links.some(link => link.kind === 'Website'));
  assert.doesNotThrow(() => validateEngineerPublication({ ...payload, profile_image_url: 'https://example.test/photo.jpg' }));
});

test('Kakao links can be changed and removed without altering phone or portfolio', () => {
  const value = fields();
  const original = engineerFieldsPayload({ ...value, links: withEngineerKakaoChat(value.links, url) });
  const changed = engineerFieldsPayload({ ...normalizeEngineerFields(original), links: withEngineerKakaoChat(original.links, `${url}2`) });
  assert.equal(engineerKakaoChatUrl(changed.links), `${url}2`);
  const removed = engineerFieldsPayload({ ...normalizeEngineerFields(changed), links: withEngineerKakaoChat(changed.links, '') });
  assert.equal(engineerKakaoChatUrl(removed.links), '');
  assert.equal(removed.contact_url, original.contact_url);
  assert.ok(removed.links.some(link => link.kind === 'Website'));
});

test('old chat links in the contact field remain editable and save as one dedicated chat link', () => {
  const value = normalizeEngineerFields({ ...fields(), contact_url: url, links: [] });
  const payload = engineerFieldsPayload(value);
  assert.equal(payload.links.filter(link => link.url === url).length, 1);
  assert.equal(payload.links.find(link => link.url === url).kind, 'KakaoTalk');
  assert.doesNotThrow(() => validateEngineerPublication({ ...payload, profile_image_url: 'https://example.test/photo.jpg' }));
  const cleared = engineerFieldsPayload({ ...normalizeEngineerFields(payload), contact_url: '', links: withEngineerKakaoChat(payload.links, '') });
  assert.equal(cleared.contact_url, '');
  assert.equal(engineerKakaoChatUrl(cleared.links), '');
});

test('invalid Kakao input is rejected and clearing a phone removes its old link', () => {
  const value = fields();
  for (const invalid of ['https://example.test', 'http://open.kakao.com/o/example123', 'javascript:alert(1)']) {
    assert.throws(() => engineerFieldsPayload({ ...value, links: withEngineerKakaoChat(value.links, invalid) }), /카카오 오픈채팅/);
  }
  const payload = engineerFieldsPayload(value);
  const cleared = engineerFieldsPayload({ ...normalizeEngineerFields(payload), contact_url: '' });
  assert.equal(cleared.contact_url, '');
  assert.ok(!cleared.links.some(link => link.url.startsWith('tel:')));
});

test('phone, email and website contacts survive repeated saves together', () => {
  for (const kind of ['Contact', 'Email', 'Phone']) {
    let payload = engineerFieldsPayload({ ...fields(), links: [
      { kind, label: '이메일', url: 'crew@example.test' },
      { kind: 'Website', label: '웹페이지', url: 'example.test' },
      { kind: 'Phone', label: '사무실', url: '02-1234-5678' },
    ] });
    for (let i = 0; i < 3; i++) payload = engineerFieldsPayload(normalizeEngineerFields(payload));
    assert.deepEqual(payload.links.map(link => link.url), ['tel:01012345678', 'mailto:crew@example.test', 'https://example.test', 'tel:0212345678']);
    const reloaded = normalizeEngineerFields(payload);
    const changed = engineerFieldsPayload({ ...reloaded, contact_url: '010-2222-3333' });
    assert.ok(!changed.links.some(link => link.url === 'tel:01012345678'));
    assert.ok(changed.links.some(link => link.url === 'mailto:crew@example.test'));
    const removed = engineerFieldsPayload({ ...reloaded, links: reloaded.links.filter(link => link.url !== 'mailto:crew@example.test') });
    assert.ok(!removed.links.some(link => link.url.startsWith('mailto:')));
  }
});

test('certifications survive saving, reloading and removal while old profiles default to empty', () => {
  const certifications = [{ name: ' 무대예술전문인 음향 2급 ', issuer: ' 국립중앙극장 ', date: '2024-02-29' }, { name: 'Dante Level 3', issuer: 'Audinate', date: '' }];
  const payload = engineerFieldsPayload({ ...fields(), certifications });
  assert.equal(payload.certifications[0].name, '무대예술전문인 음향 2급');
  assert.deepEqual(normalizeEngineerFields(payload).certifications, payload.certifications);
  assert.deepEqual(engineerFieldsPayload({ ...normalizeEngineerFields(payload), certifications: [] }).certifications, []);
  assert.deepEqual(normalizeEngineerFields({}).certifications, []);
  for (const patch of [{ name: '', issuer: '기관', date: '' }, { name: '자격증', issuer: '', date: '2025-02-29' }]) {
    assert.throws(() => engineerFieldsPayload({ ...fields(), certifications: [patch] }), /자격증/);
  }
});

test('public profile shows rates only in the sidebar, alongside contacts', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  let source = await fs.readFile(new URL('../components/engineer-public-profile.tsx', import.meta.url), 'utf8');
  source = source.replace(/import \{ FavoriteButton \} from [^;]+;/, 'const FavoriteButton = () => null;');
  for (const name of ['engineer-profile', 'engineer-services', 'date-format']) source = source.replace(`@/lib/${name}`, new URL(`../lib/${name}.ts`, import.meta.url).href);
  source = source.replace('"lucide-react"', JSON.stringify(import.meta.resolve('lucide-react')));
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText.replace('"react/jsx-runtime"', JSON.stringify(import.meta.resolve('react/jsx-runtime')));
  const { EngineerPublicProfile } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const engineer = { id: 'test', slug: 'test', displayName: '테스트', roles: [], venues: [], links: [{ kind: 'Email', label: '이메일', url: 'crew@example.test' }], contactUrl: '010-1234-5678', portfolioUrl: 'example.test', snsUrl: 'https://instagram.com/example', certifications: [{ name: '무대예술전문인 음향 2급', issuer: '국립중앙극장', date: '2024-02-29' }] };
  const services = [{ ...newEngineerService(), title: '라이브 믹싱', amount: 350000 }];
  for (const kakao of ['', url]) {
    const html = renderToStaticMarkup(createElement(EngineerPublicProfile, { engineer: { ...engineer, homepageSlug: 'test-homepage', services, links: withEngineerKakaoChat(engineer.links, kakao) }, year: 2026 }));
    const sidebar = html.slice(html.indexOf('<aside'), html.indexOf('</aside>'));
    assert.match(sidebar, /<aside[^>]*><a class="ew-homepage-link" href="\/test-homepage">개인 페이지로 보기<\/a><section[^>]*><h2[^>]*>엔지니어 기술료/);
    assert.equal((html.match(/개인 페이지로 보기/g) ?? []).length, 1);
    assert.match(sidebar, /엔지니어 기술료/);
    assert.match(sidebar, /<li><span>라이브 믹싱<\/span><strong>350,000원 \/ 일<\/strong><\/li>/);
    assert.doesNotMatch(html.slice(0, html.indexOf('<aside')), /라이브 업무 · 요금|라이브 믹싱|350,000원/);
    assert.doesNotMatch(html, /href="#services"/);
    assert.match(sidebar, /01012345678/);
    assert.match(sidebar, /href="mailto:crew@example.test"/);
    assert.match(sidebar, /href="https:\/\/example.test\/"/);
    assert.match(sidebar, /href="tel:01012345678"/);
    assert.equal((sidebar.match(/href="tel:01012345678"/g) ?? []).length, 1);
    assert.ok(!sidebar.match(/href="(?:tel:|mailto:)[^"]*"[^>]*target="_blank"/));
    if (kakao) assert.ok(sidebar.includes(`href="${url}"`));
    else assert.ok(!sidebar.includes('href="https://open.kakao.com/'));
    assert.match(html, /id="certifications"/);
    assert.match(html, /무대예술전문인 음향 2급/);
    assert.match(html, /국립중앙극장/);
    assert.match(html, /dateTime="2024-02-29"/i);
  }
  const emptyHtml = renderToStaticMarkup(createElement(EngineerPublicProfile, { engineer: { ...engineer, certifications: [] }, year: 2026 }));
  assert.doesNotMatch(emptyHtml, /<nav/);
  assert.doesNotMatch(emptyHtml, /개인 페이지로 보기/);
  assert.equal((emptyHtml.match(/공개된 기술료가 없습니다\./g) ?? []).length, 1);
});

test('legacy bare website and Instagram handle remain visible and save as complete URLs', () => {
 const reloaded = normalizeEngineerFields({ contact_url: phone, portfolio_url: 'soundoo.kr', links: [{ kind: 'Instagram', label: '인스타그램', url: '@soon_doo_' }] });
 const payload = engineerFieldsPayload({ ...fields(), ...reloaded, services: fields().services });
 assert.ok(payload.links.some(link => link.url === 'https://soundoo.kr'));
 assert.ok(payload.links.some(link => link.url === 'https://www.instagram.com/soon_doo_/'));
});
