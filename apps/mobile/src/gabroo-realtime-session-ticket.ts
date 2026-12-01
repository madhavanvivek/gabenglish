export type GabrooRealtimeSessionTicket={
 session_id:string;
 connection_ticket:string;
 expires_at:string;
 expires_in_seconds:number;
 single_use:true;
 transport:"websocket_handshake_pending";
};

const SESSION_ID_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONNECTION_TICKET_PATTERN=/^[0-9a-f]{64}$/;

/** Validate the untrusted ticket response before using it in a WebSocket handshake. */
export function parseGabrooRealtimeSessionTicket(payload:unknown,now=Date.now()):GabrooRealtimeSessionTicket{
 if(typeof payload!=="object"||payload===null||Array.isArray(payload))throw new Error("Invalid realtime session ticket.");
 const value=payload as Record<string,unknown>;
 const expiresAt=typeof value.expires_at==="string"?Date.parse(value.expires_at):Number.NaN;
 if(
  typeof value.session_id!=="string"||!SESSION_ID_PATTERN.test(value.session_id)||
  typeof value.connection_ticket!=="string"||!CONNECTION_TICKET_PATTERN.test(value.connection_ticket)||
  !Number.isFinite(expiresAt)||new Date(expiresAt).toISOString()!==value.expires_at||
  typeof value.expires_in_seconds!=="number"||!Number.isSafeInteger(value.expires_in_seconds)||
  value.expires_in_seconds<1||value.expires_in_seconds>60||
  !Number.isFinite(now)||!(expiresAt>now&&expiresAt<=now+65_000)||
  value.single_use!==true||value.transport!=="websocket_handshake_pending"
 ){
  throw new Error("Invalid realtime session ticket.");
 }
 return {
  session_id:value.session_id,
  connection_ticket:value.connection_ticket,
  expires_at:value.expires_at as string,
  expires_in_seconds:value.expires_in_seconds as number,
  single_use:true,
  transport:"websocket_handshake_pending"
 };
}
