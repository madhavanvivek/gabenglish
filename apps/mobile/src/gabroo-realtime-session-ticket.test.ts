import {describe,expect,it} from "vitest";
import {parseGabrooRealtimeSessionTicket} from "./gabroo-realtime-session-ticket";

const NOW=Date.parse("2026-12-01T00:00:00.000Z");
const valid={
 session_id:"00000000-0000-4000-8000-000000000002",
 connection_ticket:"a".repeat(64),
 expires_at:"2026-12-01T00:01:00.000Z",
 expires_in_seconds:60,
 single_use:true,
 transport:"websocket_handshake_pending"
};

describe("Gabroo realtime session ticket validation",()=>{
 it("accepts a valid one-use, short-lived session ticket",()=>{
  expect(parseGabrooRealtimeSessionTicket(valid,NOW)).toEqual(valid);
 });
 it.each([
  null,
  [],
  {},
  {...valid,session_id:""},
  {...valid,session_id:"not-a-uuid"},
  {...valid,connection_ticket:"A".repeat(64)},
  {...valid,connection_ticket:"a".repeat(63)},
  {...valid,expires_at:"not-a-date"},
  {...valid,expires_at:"2026-11-30T23:59:59.999Z"},
  {...valid,expires_at:"2026-12-01T00:02:00.001Z"},
  {...valid,expires_at:"November 30, 2026"},
  {...valid,expires_in_seconds:0},
  {...valid,expires_in_seconds:61},
  {...valid,expires_in_seconds:1.5},
  {...valid,single_use:false},
  {...valid,transport:"http"}
 ])("rejects malformed or unsafe ticket metadata: %j",payload=>{
  expect(()=>parseGabrooRealtimeSessionTicket(payload,NOW)).toThrow("Invalid realtime session ticket.");
 });
});
