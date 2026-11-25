import test from "node:test";
import assert from "node:assert/strict";
import {roomsInSpace} from "../dist/MatrixChat/matrix-spaces.js";
test("space selection follows actual nested child relationships, tolerating cycles and missing children",()=>{
 const account={rooms:[{id:"one"},{id:"two"},{id:"other"}],spaces:[{id:"root",children:["one","nested","not-joined"]},{id:"nested",children:["two","root"]}]};
 assert.deepEqual(roomsInSpace(account,"root"),account.rooms.slice(0,2));
 assert.deepEqual(roomsInSpace(account,null),account.rooms);
 assert.deepEqual(roomsInSpace(account,"missing"),[]);
});
