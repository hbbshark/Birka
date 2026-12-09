import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(file, dependencies={}) {
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:name=>{if(name in dependencies)return dependencies[name];throw Error(name);},FormData});return exports;
}
const validation=load('lib/auth-validation.ts');
test('contact phone normalizes formatting and domestic prefixes',()=>{
 for(const value of ['+7 (999) 123-45-67','8 999 123 45 67','9991234567'])assert.equal(validation.normalizeContactPhone(value),'+79991234567');
 assert.equal(validation.normalizeContactPhone('+44 20 7946 0958'),'+442079460958');
});
test('contact phone rejects invalid, oversized and non-string values',()=>{
 for(const value of ['',null,{},'123','+00000000000','+79991234567abc','++79991234567','+1234567890123456',' '.repeat(41)])assert.equal(validation.normalizeContactPhone(value),undefined);
});
function setup(){let captured,clients=0;
 const actions=load('app/auth/actions.ts',{
 'next/headers':{headers:async()=>new Headers({origin:'http://localhost:3000'})},
 'next/navigation':{redirect:()=>{throw Error('Unexpected redirect');}},
 'next/cache':{revalidatePath:()=>{}},
 '@/lib/auth-validation':validation,
 '@/lib/supabase/server':{createClient:async()=>{clients++;return{auth:{signUp:async payload=>{captured=payload;return{data:{session:null},error:null};}}};}},
 });return{actions,captured:()=>captured,clients:()=>clients};
}
function form(phone){const f=new FormData();for(const [k,v]of Object.entries({email:'guest@example.invalid',password:'Synthetic-password-123',name:'Тест',phone}))f.set(k,v);return f;}
test('signup rejects missing/invalid phone before contacting Auth',async()=>{
 for(const phone of ['', 'bad']){const run=setup();assert.ok((await run.actions.signUp({},form(phone))).error);assert.equal(run.clients(),0);}
});
test('signup saves normalized contact in metadata without phone auth or role assignment',async()=>{
 const run=setup();assert.ok((await run.actions.signUp({},form('8 (999) 123-45-67'))).notice);
 const payload=run.captured();assert.equal(payload.options.data.contact_phone,'+79991234567');assert.equal(payload.phone,undefined);assert.equal(payload.options.data.role,undefined);
});
