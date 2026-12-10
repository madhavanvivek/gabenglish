import {describe,expect,it} from "vitest";
import {appendUniqueMessagesById} from "./gabroo-message-merge";

type Message={id:string;role:"user"|"assistant";content:string};
const message=(id:string,content=id):Message=>({id,role:"assistant",content});

describe("Gabroo idempotent message replay",()=>{
 it("does not append a server-replayed response already in the conversation",()=>{
  const current=[message("user-1","Hello"),message("assistant-1","Hi there")];
  expect(appendUniqueMessagesById(current,[message("user-1","Hello"),message("assistant-1","Hi there")])).toEqual(current);
 });
 it("appends only new messages and preserves the existing order",()=>{
  const current=[message("user-1","Hello")];
  expect(appendUniqueMessagesById(current,[message("user-1","Hello"),message("assistant-1","Hi"),message("user-2","Thanks")])).toEqual([...current,message("assistant-1","Hi"),message("user-2","Thanks")]);
 });
 it("deduplicates repeated IDs within one replay payload",()=>{
  expect(appendUniqueMessagesById([],[message("assistant-1","First"),message("assistant-1","Duplicate")])).toEqual([message("assistant-1","First")]);
 });
});
