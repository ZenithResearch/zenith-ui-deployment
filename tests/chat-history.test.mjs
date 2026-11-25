import test from "node:test";
import assert from "node:assert/strict";
import {hermesChatHistory,retainHermesTurns,HERMES_HISTORY_LIMIT} from "../dist/HubSetup/chat-history.js";
test("history keeps complete successful exchanges in order, excluding errors and pending requests",()=>{
 assert.deepEqual(hermesChatHistory([{id:1,question:"one",reply:"answer"},{id:2,question:"failed",reply:"error",failed:true},{id:3,question:"pending"},{id:4,question:"two",reply:"second"}]),[{role:"user",content:"one"},{role:"assistant",content:"answer"},{role:"user",content:"two"},{role:"assistant",content:"second"}]);
});
test("the history budget keeps the newest whole exchanges without splitting text",()=>{
 const turns=Array.from({length:10},(_,id)=>({id,question:String(id).repeat(2000),reply:"a".repeat(2000)}));
 const history=hermesChatHistory(turns);
 assert.equal(history.length,6);assert.equal(history[0].content,turns[7].question);
 assert.ok(history.reduce((n,m)=>n+m.content.length,0)<=HERMES_HISTORY_LIMIT);
 assert.deepEqual(hermesChatHistory([{id:1,question:"q",reply:"a".repeat(13000)}]),[]);
});
test("the browser transcript remains bounded and preserves pending and failed exchanges",()=>{
 const turns=Array.from({length:50},(_,id)=>({id,question:"q",...(id%2?{reply:"answer"}:{failed:true})}));
 const kept=retainHermesTurns(turns);
 assert.equal(kept.length,40);assert.equal(kept[0].id,10);assert.equal(kept.at(-1).id,49);
});
