import test from "node:test";
import assert from "node:assert/strict";
import {answer,allowQuestion,validQuestion} from "../lib/assistant.mjs";
const config={url:"https://example.invalid",model:"fake",key:"test"};
const catalog=[{name:"Подушка",pricing_mode:"fixed",price:100,private:"hidden"}];
test("Лимиты длины и частоты для каждого гостя",()=>{
  assert.ok(validQuestion("а".repeat(600)));
  assert.ok(!validQuestion(" ") && !validQuestion("а".repeat(601)));
  for(let i=0;i<5;i++) assert.ok(allowQuestion("A",0));
  assert.ok(!allowQuestion("A",1) && allowQuestion("B",1) && allowQuestion("A",60000));
});
test("Модель получает только каталог и вопрос",async()=>{
  let payload;
  const result=await answer("Цена?",catalog,config,async(_,options)=>{
    payload=options.body;
    return Response.json({choices:[{message:{content:"100 ₽"}}]});
  });
  assert.equal(result.text,"100 ₽");
  assert.match(payload,/100 ₽/);
  assert.doesNotMatch(payload,/hidden/);
});
test("Ошибки поставщика, таймаут и отсутствие каталога",async()=>{
  assert.equal((await answer("?",catalog,config,async()=>new Response(null,{status:429}))).state,"limit");
  assert.equal((await answer("?",catalog,config,async()=>{throw new DOMException("","TimeoutError")})).state,"timeout");
  assert.equal((await answer("?",[],config)).state,"error");
});
