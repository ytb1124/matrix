import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyMemberDraft, validateMemberDraft, normalizeNickname, memberProfileError } from '../lib/member-profile.ts';
const valid=()=>({...emptyMemberDraft(),nickname:'무대사람',roles:['audience'],privacy_agreed:true,service_notice_agreed:true});
test('nickname normalization and validation block reserved, invalid and oversized names',()=>{
  assert.equal(normalizeNickname('  무대  사람  '),'무대 사람');
  assert.equal(validateMemberDraft({...valid(),nickname:'  무대  사람 '}).nickname,'무대 사람');
  for(const nickname of ['','a','x'.repeat(21),'<script>','admin','MATRIX','관리자'])assert.throws(()=>validateMemberDraft({...valid(),nickname}),/닉네임/);
});
test('multiple roles require matching parts, artist type, instruments and industry work',()=>{
  assert.throws(()=>validateMemberDraft({...valid(),roles:['engineer']}),/파트/);
  assert.throws(()=>validateMemberDraft({...valid(),roles:['artist']}),/활동/);
  assert.throws(()=>validateMemberDraft({...valid(),roles:['artist'],artist_types:['instrumentalist']}),/악기/);
  assert.throws(()=>validateMemberDraft({...valid(),roles:['industry']}),/업무/);
  assert.deepEqual(validateMemberDraft({...valid(),roles:['engineer','artist'],engineer_parts:['foh','monitor'],artist_types:['instrumentalist'],instruments:['guitar','bass']}).instruments,['guitar','bass']);
});
test('unselected sections are cleared and forged choices cannot grant roles',()=>{
  const draft=validateMemberDraft({...valid(),engineer_parts:['foh'],artist_types:['instrumentalist'],instruments:['drums'],industry_jobs:['venue']});
  for(const key of ['engineer_parts','artist_types','instruments','industry_jobs'])assert.deepEqual(draft[key],[]);
  for(const role of ['admin','toString'])assert.throws(()=>validateMemberDraft({...valid(),roles:[role]}),/다시 선택/);
  assert.throws(()=>validateMemberDraft({...valid(),roles:[]}),/하나 이상/);
});
test('required service and privacy agreements never imply marketing consent',()=>{
  assert.equal(validateMemberDraft(valid()).marketing_agreed,false);
  assert.equal(validateMemberDraft({...valid(),marketing_agreed:true}).marketing_agreed,true);
  for(const key of ['privacy_agreed','service_notice_agreed'])assert.throws(()=>validateMemberDraft({...valid(),[key]:false}),/필수/);
  assert.match(memberProfileError({code:'23505'}),/닉네임/);
});
