import {describe,it,expect} from "vitest";
import {acquireGabrooRealtimeConnectionReservation,releaseGabrooRealtimeConnectionReservation} from "./gabroo-realtime-reservations.js";

const USER_ID="00000000-0000-4000-8000-000000000001";
const SESSION_ID="00000000-0000-4000-8000-000000000002";

describe("Gabroo shared realtime connection reservations",()=>{
 it("claims a lease using one atomic insert-or-expired-reclaim statement",async()=>{
  const calls:{sql:string;params?:unknown[]}[]=[];
  const pool={query:async(sql:string,params?:unknown[])=>{calls.push({sql,params});return {rows:[{reservation_id:"00000000-0000-4000-8000-000000000003"}]};}} as any;
  const reservation=await acquireGabrooRealtimeConnectionReservation(pool,USER_ID,SESSION_ID);
  expect(reservation).toEqual({reservationId:"00000000-0000-4000-8000-000000000003",sessionId:SESSION_ID,userId:USER_ID});
  expect(calls).toHaveLength(1);
  expect(calls[0]!.sql).toContain("ON CONFLICT(user_id) DO UPDATE");
  expect(calls[0]!.sql).toContain("WHERE gabroo_realtime_connection_reservations.expires_at<=now() RETURNING reservation_id");
  expect(calls[0]!.params).toEqual([USER_ID,reservation!.reservationId,SESSION_ID,"960"]);
 });
 it("returns no lease when another live connection owns the learner reservation",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  expect(await acquireGabrooRealtimeConnectionReservation(pool,USER_ID,SESSION_ID)).toBeUndefined();
 });
 it("releases only the exact reservation owner and session",async()=>{
  const calls:{sql:string;params?:unknown[]}[]=[];
  const pool={query:async(sql:string,params?:unknown[])=>{calls.push({sql,params});return {rows:[]};}} as any;
  await releaseGabrooRealtimeConnectionReservation(pool,{reservationId:"00000000-0000-4000-8000-000000000003",sessionId:SESSION_ID,userId:USER_ID});
  expect(calls[0]!.sql).toContain("WHERE user_id=$1 AND reservation_id=$2 AND session_id=$3");
  expect(calls[0]!.params).toEqual([USER_ID,"00000000-0000-4000-8000-000000000003",SESSION_ID]);
 });
});
