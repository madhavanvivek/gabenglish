import {describe,it,expect} from "vitest";
import {reserveGabrooVoiceReceipt,releaseGabrooVoiceReceiptReservation} from "./gabroo-voice-receipt-reservation.js";

describe("Gabroo voice receipt reservation",()=>{
 it("allows only one concurrent request to reserve a receipt",async()=>{
  let reservedBy:string|null=null;
  const client={query:async(_sql:string,values:unknown[])=>{
   const requestId=String(values[3]);
   if(reservedBy!==null&&reservedBy!==requestId)return {rows:[]};
   reservedBy=requestId;
   return {rows:[{id:String(values[0])}]};
  }} as any;
  const input={receiptId:"receipt-1",userId:"learner-1",conversationId:"conversation-1"};
  const results=await Promise.all([
   reserveGabrooVoiceReceipt(client,{...input,requestId:"request-a"}),
   reserveGabrooVoiceReceipt(client,{...input,requestId:"request-b"})
  ]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(results.filter(value=>!value)).toHaveLength(1);
 });
 it("allows the owning idempotent request to reacquire its reservation",async()=>{
  let reservedBy:string|null="request-a";
  const client={query:async(_sql:string,values:unknown[])=>{
   const requestId=String(values[3]);
   if(reservedBy!==null&&reservedBy!==requestId)return {rows:[]};
   reservedBy=requestId;
   return {rows:[{id:String(values[0])}]};
  }} as any;
  await expect(reserveGabrooVoiceReceipt(client,{receiptId:"receipt-1",userId:"learner-1",conversationId:"conversation-1",requestId:"request-a"})).resolves.toBe(true);
 });
 it("releases only the reservation owned by the request",async()=>{
  let reservedBy:string|null="request-a";
  const client={query:async(_sql:string,values:unknown[])=>{
   const requestId=String(values[1]);
   if(reservedBy===requestId)reservedBy=null;
   return {rows:[]};
  }} as any;
  await releaseGabrooVoiceReceiptReservation(client,"receipt-1","request-b");
  expect(reservedBy).toBe("request-a");
  await releaseGabrooVoiceReceiptReservation(client,"receipt-1","request-a");
  expect(reservedBy).toBeNull();
 });

 it("scopes receipt reservation to its owner and conversation and rejects consumed or expired receipts",async()=>{
  let sql="";
  let values:unknown[]=[];
  const client={query:async(statement:string,parameters:unknown[])=>{
   sql=statement;
   values=parameters;
   return {rows:[]};
  }} as any;
  const reserved=await reserveGabrooVoiceReceipt(client,{
   receiptId:"receipt-1",userId:"learner-1",conversationId:"conversation-1",requestId:"request-a"
  });
  expect(reserved).toBe(false);
  expect(sql).toContain("id=$1 AND user_id=$2 AND conversation_id=$3");
  expect(sql).toContain("consumed_at IS NULL");
  expect(sql).toContain("expires_at>now()");
  expect(values).toEqual(["receipt-1","learner-1","conversation-1","request-a"]);
 });
 it("does not release a consumed receipt even when the request still owns its reservation",async()=>{
  let sql="";
  const client={query:async(statement:string)=>{
   sql=statement;
   return {rows:[]};
  }} as any;
  await releaseGabrooVoiceReceiptReservation(client,"receipt-1","request-a");
  expect(sql).toContain("reservation_request_id=$2");
  expect(sql).toContain("consumed_at IS NULL");
 });

});
