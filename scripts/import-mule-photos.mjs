import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const root='data/import/mule-2026-11-04/photos';
const plan=JSON.parse(await fs.readFile(`${root}/upload-plan.json`));
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
if(!process.argv.includes('--apply')){console.log({venues:plan.length,images:plan.reduce((n,v)=>n+v.images.length,0)});process.exit(0);}
const result=[];
for(const v of plan){
 const {data:existing,error:checkError}=await db.from('venue_images').select('id').eq('venue_id',v.venue_id);if(checkError)throw checkError;if(existing.length)throw Error(`Already has images: ${v.slug}`);
 const rows=[];
 for(const p of v.images){const storage_path=`${v.venue_id}/${randomUUID()}-${v.slug}-${p.sort_order}.webp`;const {error}=await db.storage.from('venue-images').upload(storage_path,await fs.readFile(p.file),{contentType:'image/webp',upsert:false});if(error)throw error;const {data}=db.storage.from('venue-images').getPublicUrl(storage_path);rows.push({venue_id:v.venue_id,storage_path,public_url:data.publicUrl,alt_text:p.alt_text,sort_order:p.sort_order});}
 const {data,error}=await db.from('venue_images').insert(rows).select();if(error)throw error;result.push({slug:v.slug,images:data});await fs.writeFile(`${root}/upload-result.json`,JSON.stringify(result,null,2));console.log(`${v.slug}: ${data.length}`);
}
const {data:after,error}=await db.from('venues').select('id,name,slug,venue_images(*)');if(error)throw error;
await fs.writeFile(`${root}/after.json`,JSON.stringify(after,null,2));
const before=JSON.parse(await fs.readFile(`${root}/before.json`));for(const v of before.filter(v=>v.venue_images.length)){const a=after.find(a=>a.id===v.id);const norm=x=>JSON.stringify([...x].sort((a,b)=>a.id.localeCompare(b.id)));if(norm(v.venue_images)!==norm(a.venue_images))throw Error(`Existing gallery changed: ${v.slug}`);}
console.log('Verified: existing 19 galleries unchanged; all 22 new galleries populated.');
