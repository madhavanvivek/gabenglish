import {describe,expect,it} from "vitest";
import {appendUniqueGabrooMessages} from "./gabroo-message-history";

describe("Gabroo message history merging",()=>{
 it("appends new server messages in order",()=>{
  const current=[{id:"user-1",content:"Hello"}];
  const incoming=[{id:"assistant-1",content:"Hi there"},{id:"user-2",content:"How are you?"}];
  expect(appendUniqueGabrooMessages(current,incoming)).toEqual([...current,...incoming]);
 });

 it("does not duplicate messages returned again after an idempotent retry",()=>{
  const current=[{id:"user-1",content:"Hello"},{id:"assistant-1",content:"Hi there"}];
  const retried=[{id:"user-1",content:"Hello"},{id:"assistant-1",content:"Hi there"},{id:"user-2",content:"Thanks"}];
  expect(appendUniqueGabrooMessages(current,retried)).toEqual([...current,retried[2]]);
 });

 it("keeps the first occurrence when an incoming batch repeats an ID",()=>{
  const incoming=[{id:"assistant-1",content:"First"},{id:"assistant-1",content:"Duplicate"}];
  expect(appendUniqueGabrooMessages([],incoming)).toEqual([incoming[0]]);
 });


 it("preserves the already displayed message when the server repeats its ID",()=>{
  const displayed={id:"assistant-1",content:"The first saved reply."};
  const replayed={id:"assistant-1",content:"A conflicting duplicate payload."};
  expect(appendUniqueGabrooMessages([displayed],[replayed])).toEqual([displayed]);
 });

 it("removes duplicates already present in the displayed history and keeps the first payload",()=>{
  const first={id:"assistant-1",content:"First displayed reply."};
  const duplicate={id:"assistant-1",content:"Stale duplicate reply."};
  const next={id:"user-2",content:"Thanks"};
  expect(appendUniqueGabrooMessages([first,duplicate],[next])).toEqual([first,next]);
 });

 it("does not mutate either input array",()=>{
  const current=[{id:"user-1",content:"Hello"}];
  const incoming=[{id:"assistant-1",content:"Hi"}];
  const result=appendUniqueGabrooMessages(current,incoming);
  expect(current).toHaveLength(1);
  expect(incoming).toHaveLength(1);
  expect(result).not.toBe(current);
 });
});
