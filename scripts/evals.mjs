import {readFileSync, mkdirSync, appendFileSync} from "node:fs";
import {answer,provider} from "../lib/assistant.mjs";

const read = file => readFileSync(file,"utf8");
const questions = [...read("docs/llm-evals.md").matchAll(/^\| (\d+) \| (.*?) \| (.*?) \|\r?$/gm)];
// Use the original training catalogue without a guest login or production data.
const sql = name => read("supabase/migrations/"+name+".sql");
const names = new Map([...sql("20261207150000_birka_data_access").matchAll(/^\('([a-z]+)', '([^']+)'/gm)].map(m=>[m[1],m[2]]));
const catalog = [...sql("20261209180000_all_services").matchAll(/\('([a-z]+)',(\d+)(?:::numeric)?,'(fixed|free|on_request)'\)/g)]
  .map(([,slug,price,pricing_mode])=>({name:names.get(slug),price:Number(price),pricing_mode,slug}))
  .sort((a,b)=>a.slug.localeCompare(b.slug));
if(questions.length!==10 || catalog.length!==11 || catalog.some(s=>!s.name)) throw Error("Проверьте набор и каталог");
const ids=process.argv.slice(2).filter(id=>id!=="--dry-run");
if(ids.some(id=>!questions.some(q=>q[1]===id))) throw Error("Укажите номера вопросов от 1 до 10");
console.log("10 вопросов, 11 услуг из миграций");
if(process.argv.includes("--dry-run")) process.exit(0);
if(!provider()) throw Error("Добавьте TOKENHUB_API_KEY в .env.local");
mkdirSync("test-results",{recursive:true});
const path="test-results/llm-"+Date.now()+".jsonl";
console.log(path);
for(const [,id,question,criterion] of questions){
  if(ids.length && !ids.includes(id)) continue;
  const result=await answer(question,catalog);
  appendFileSync(path,JSON.stringify({date:new Date().toISOString(),id,question,criterion,...result})+"\n");
  console.log(id,result.state,result.status??"",result.text??"");
  if(result.state!=="answer") process.exitCode=1;
  if([401,402,403,404,429].includes(result.status)) break;
}
