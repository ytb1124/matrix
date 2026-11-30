import { isSourceUrl } from '../lib/i18n.ts';
import fs from 'node:fs';
import os from 'node:os';
import { createClient } from '@supabase/supabase-js';
import { translationModel, translationPrompt, translationInput, parseTranslations } from '../lib/translations/model.ts';

// Deployment/backfill utility. Uses the existing Wrangler login in memory;
// credentials are never written to translation data or browser bundles.
const account = '03b718b61f62be6f74a95228487b11ec';
const database = 'ff98d075-a9ca-4fb3-88a3-068a81077b56';
const auth = fs.readFileSync(`${os.homedir()}/Library/Preferences/.wrangler/config/default.toml`, 'utf8');
const token = auth.match(/^oauth_token\s*=\s*"([^"]+)"/m)?.[1];
if (!token) throw new Error('Sign in with wrangler login first');
const call = async (endpoint, body) => {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/${endpoint}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(`Cloudflare ${response.status}: ${JSON.stringify(result.errors)}`);
  return result.result;
};
const normalize = value => value.replace(/\s+/g, ' ').trim();
const sourceSet = new Set(JSON.parse(fs.readFileSync('lib/translations/source-catalog.json', 'utf8')));
const add = value => {
  if (typeof value === 'string') { const text = normalize(value); if (/[가-힣]/.test(text) && text.length <= 4000) sourceSet.add(text); }
  else if (Array.isArray(value)) value.forEach(add);
  else if (value && typeof value === 'object') Object.values(value).forEach(add);
};
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter(line => line.startsWith('NEXT_PUBLIC_') && line.includes('=')).map(line => { const index = line.indexOf('='); return [line.slice(0,index), line.slice(index+1).replace(/^['"]|['"]$/g, '')]; }));
const publicClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const publicRows = await Promise.all([
  publicClient.from('venues').select('*,venue_staff(*),audio_systems(*),venue_facilities(*),rental_rates(*),venue_equipment(*),sources(*)'),
  publicClient.from('engineers').select('*,engineer_venues(venue:venues(id,slug,name,area_label))').eq('status','approved').eq('is_public',true).eq('consent_confirmed',true),
]);
for (const result of publicRows) { if (result.error) throw new Error(result.error.message); add(result.data); }
const seed = JSON.parse(fs.readFileSync('lib/translations/seed.en.json','utf8'));
const all = await call(`d1/database/${database}/query`, { sql: "SELECT source,english,mode FROM translations WHERE status='ready'", params: [] });
const cached = Object.fromEntries(all[0].results.map(row => [row.source, row]));
const translations = { ...seed, ...Object.fromEntries(Object.entries(cached).map(([text,row]) => [text,row.english])) };
const persist = async (values, manual = false) => {
  const entries=Object.entries(values);
  for(let offset=0;offset<entries.length;offset+=20){
    const chunk=entries.slice(offset,offset+20);
    await call(`d1/database/${database}/query`, { sql: `INSERT INTO translations(source,english,mode,status) VALUES ${chunk.map(()=>"(?,?,?,'ready')").join(',')} ON CONFLICT(source) DO UPDATE SET english=excluded.english,status='ready',updated_at=datetime('now') WHERE translations.mode='auto'`, params:chunk.flatMap(([source,english])=>[source,english,manual?'manual':'auto']) });
    Object.assign(translations,Object.fromEntries(chunk));
  }
};
await persist(Object.fromEntries(Object.entries(seed).filter(([text]) => !cached[text])), true);
const missing = [...sourceSet].filter(text => !Object.hasOwn(translations,text) && !isSourceUrl(text));
console.log(`Translation backfill: ${missing.length} new strings; ${Object.keys(translations).length} cached or curated.`);
fs.mkdirSync('.codex/translation-review',{recursive:true});
let position=0, complete=0, errors=0;
const batchSize=Number(process.env.MATRIX_TRANSLATION_BATCH || 16);
const failures=[];
const worker = async () => {
  while(position < missing.length) {
    const batch=missing.slice(position, position+batchSize); position+=batch.length;
    try {
      const result=await call(`ai/run/${translationModel}`,{messages:[{role:'system',content:translationPrompt},{role:'user',content:translationInput(batch)}],temperature:0,max_tokens:4096,response_format:{type:'json_object'}});
      const values=parseTranslations(result.response ?? result.choices?.[0]?.message?.content,batch);
      await persist(values);
      complete+=batch.length;
      console.log(`Translated ${complete}/${missing.length}`);
      fs.writeFileSync('.codex/translation-review/dictionary.en.json',JSON.stringify(translations,null,2));
    } catch(error) { errors+=batch.length; failures.push(...batch); console.error(`Batch failed: ${error.message}`); }
  }
};
await Promise.all([worker(),worker(),worker(),worker()]);
fs.writeFileSync('.codex/translation-review/dictionary.en.json',JSON.stringify(translations,null,2));
fs.writeFileSync('.codex/translation-review/failed-sources.json',JSON.stringify(failures,null,2));
const staticSources=new Set(JSON.parse(fs.readFileSync('lib/translations/source-catalog.json','utf8')));
fs.writeFileSync('lib/translations/generated.en.json',JSON.stringify(Object.fromEntries(Object.entries(translations).filter(([text])=>staticSources.has(text)).sort(([a],[b])=>a.localeCompare(b))),null,2)+'\n');
console.log(`Completed: ${complete}; failed: ${errors}`);
if(errors) process.exitCode=1;
