import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeCredits, validateCredits, engineerHomepagePath } from '../lib/engineer-profile.ts';

const moduleUrl = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText.replaceAll('"react/jsx-runtime"', JSON.stringify(import.meta.resolve('react/jsx-runtime')))
  .replaceAll('"react"', JSON.stringify(import.meta.resolve('react')))).toString('base64')}`;
const actions = moduleUrl(await fs.readFile(new URL('../components/engineer-homepage-actions.tsx', import.meta.url), 'utf8'));
let source = await fs.readFile(new URL('../components/engineer-homepage.tsx', import.meta.url), 'utf8');
source = source.replace('@/components/engineer-homepage-actions', actions)
  .replace(/import styles from [^;]+;/, 'const styles = new Proxy({}, { get: (_, key) => key });');
for (const name of ['engineer-profile', 'engineer-services']) source = source.replace(`@/lib/${name}`, new URL(`../lib/${name}.ts`, import.meta.url).href);
const { EngineerHomepage } = await import(moduleUrl(source));
const base = { id: 'test', slug: 'sound-engineer', displayName: '홈페이지 테스트', roles: ['Live sound'], venues: [], links: [], profileImageUrl: null };
const credit = (project, props = {}) => ({ artist: '', project, role: 'FOH', venue: '', date: '2026', description: '작업 소개', url: '', ...props });
const render = (props = {}, preview = false) => renderToStaticMarkup(createElement(EngineerHomepage, { engineer: { ...base, ...props }, preview }));

test('legacy and malformed project data are normalized without losing existing work', () => {
  assert.deepEqual(normalizeCredits(null), []);
  const items = normalizeCredits([null, 7, credit('기존 공연'), { project: '기술 작업', category: 'bad', resources: [null, { label: '자료', url: 'https://example.test' }] }]);
  assert.equal(items.length, 2);
  assert.equal(items[0].category, 'live');
  assert.deepEqual(items[0].resources, []);
  assert.equal(items[1].resources.length, 1);
  assert.doesNotThrow(() => validateCredits(items));
  assert.equal(engineerHomepagePath('한글 이름/a'), '/e/%ED%95%9C%EA%B8%80%20%EC%9D%B4%EB%A6%84%2Fa');
});

test('each work appears once, selected work leads and archive remains complete', () => {
  const credits = Array.from({ length: 7 }, (_, index) => credit(`작업-${index}`, { featured: index === 4, category: index % 2 ? 'music' : 'research', imageUrl: 'https://example.test/photo.jpg' }));
  const html = render({ credits });
  for (let i = 0; i < 7; i++) assert.equal((html.match(new RegExp(`<h3>작업-${i}</h3>`, 'g')) ?? []).length, 1);
  assert.ok(html.indexOf('<h3>작업-4</h3>') < html.indexOf('id="work-music"'));
  assert.match(html, /id="work-research"/);
  assert.match(html, /id="work-music"/);
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(match => match[1]));
  for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(match[1]), `Missing anchor ${match[1]}`);
});

test('optional sections disappear and sparse profiles remain useful', () => {
  const html = render();
  assert.match(html, /홈페이지 테스트/);
  assert.match(html, /id="about"/);
  assert.doesNotMatch(html, /href="#selected-work"|id="selected-work"|href="#contact"|id="contact"|id="work-/);
  assert.match(html, /주소 복사/);
  assert.doesNotMatch(render({}, true), /주소 복사|업무 · 요금 \/ MATRIX/);
  assert.doesNotMatch(render({ links: [{ kind: 'CV', label: 'CV', url: 'https://example.test/cv.pdf' }] }), /id="contact"/);
  assert.doesNotMatch(render({ credits: [credit('사진 없는 작업')] }), /class="projectImage"/);
});

test('project images, roles, resources, CV and complete background are rendered safely', () => {
  const html = render({
    credits: [credit('기술 연구', { roleDescription: '측정과 구현 담당', imageUrl: 'https://example.test/work.jpg', resources: [{ label: '논문', url: 'https://example.test/paper.pdf' }, { label: '위험 링크', url: 'javascript:alert(1)' }] })],
    links: [{ kind: 'CV', label: '이력서', url: 'https://example.test/cv.pdf' }, { kind: 'Email', label: '이메일', url: 'crew@example.test' }],
    contactUrl: '010-1234-5678',
    careerHistory: [{ id: 'a', role: '하우스 엔지니어', organization: '공연장', start: '2020', current: true, description: '시스템 운영', url: '' }],
    certifications: [{ name: '음향 자격', issuer: '발급기관', date: '2024-02-29' }],
  });
  for (const text of ['측정과 구현 담당', 'https://example.test/work.jpg', 'https://example.test/paper.pdf', 'https://example.test/cv.pdf', '하우스 엔지니어', '시스템 운영', '음향 자격', 'mailto:crew@example.test', '01012345678']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /javascript:|href="tel:/);
  for (const patch of [{ imageUrl: 'data:text/html,hi' }, { url: 'javascript:alert(1)' }, { resources: [{ label: '자료', url: 'ftp://example.test' }] }]) assert.throws(() => validateCredits(normalizeCredits([credit('작업', patch)])), /프로젝트/);
});
