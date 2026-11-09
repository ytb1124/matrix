import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
const values = new Set();
const normalize = value => value.replace(/\s+/g, ' ').trim();
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(item => item.isDirectory() ? (['ui', 'admin', 'scene'].includes(item.name) ? [] : walk(path.join(dir, item.name))) : /\.(tsx?|json)$/.test(item.name) ? [path.join(dir, item.name)] : []);
for (const filename of [...walk('components'), ...walk('app'), ...walk('lib')]) {
  if (/admin|language-provider|source-catalog|generated\.en|seed\.en|i18n|translation-service|translations\/model/.test(filename)) continue;
  const source = fs.readFileSync(filename, 'utf8');
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, filename.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const add = text => { const key = normalize(text); if (/[가-힣]/.test(key) && key.length <= 4000 && key.length > 0) values.add(key); };
  const visit = node => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node)) add(node.text);
    if (ts.isTemplateExpression(node)) add(node.head.text + node.templateSpans.map((span, index) => `{${index}}` + span.literal.text).join(''));
    ts.forEachChild(node, visit);
  };
  visit(file);
}
fs.mkdirSync('lib/translations', { recursive: true });
fs.writeFileSync('lib/translations/source-catalog.json', JSON.stringify([...values].sort(), null, 2) + '\n');
console.log(`[translations] ${values.size} public source strings collected`);
