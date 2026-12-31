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
});
