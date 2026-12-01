import {randomUUID} from "node:crypto";
import type {Pool} from "pg";

// Realtime sessions are capped at 15 minutes. A one-minute grace period lets
// normal close handlers release the lease while bounding crash leftovers.
const RESERVATION_TTL_SECONDS=16*60;

export type GabrooRealtimeConnectionReservation={reservationId:string;sessionId:string;userId:string};

/** Atomically claim a learner's cross-instance realtime connection lease. */
export async function acquireGabrooRealtimeConnectionReservation(
 pool:Pick<Pool,"query">,
 userId:string,
 sessionId:string
):Promise<GabrooRealtimeConnectionReservation|undefined>{
 const reservationId=randomUUID();
 const result=await pool.query<{reservation_id:string}>(
  "INSERT INTO gabroo_realtime_connection_reservations(user_id,reservation_id,session_id,expires_at) VALUES($1,$2,$3,now()+($4||' seconds')::interval) ON CONFLICT(user_id) DO UPDATE SET reservation_id=EXCLUDED.reservation_id,session_id=EXCLUDED.session_id,acquired_at=now(),expires_at=EXCLUDED.expires_at WHERE gabroo_realtime_connection_reservations.expires_at<=now() RETURNING reservation_id",
  [userId,reservationId,sessionId,String(RESERVATION_TTL_SECONDS)]
 );
 const row=result.rows[0];
 return row?{reservationId:row.reservation_id,sessionId,userId}:undefined;
}

/** Release only the lease owned by this connection; stale close events cannot release a newer lease. */
export async function releaseGabrooRealtimeConnectionReservation(
 pool:Pick<Pool,"query">,
 reservation:GabrooRealtimeConnectionReservation
):Promise<void>{
 await pool.query(
  "DELETE FROM gabroo_realtime_connection_reservations WHERE user_id=$1 AND reservation_id=$2 AND session_id=$3",
  [reservation.userId,reservation.reservationId,reservation.sessionId]
 );
}
