import {randomUUID} from "node:crypto";
import {afterAll,afterEach,beforeAll,beforeEach,describe,it,expect} from "vitest";
import {Pool} from "pg";
import {runMigrations} from "./migrate.js";
import {acquireGabrooRealtimeConnectionReservation,releaseGabrooRealtimeConnectionReservation} from "./gabroo-realtime-reservations.js";

const databaseUrl=process.env.DATABASE_URL;
const integration=describe.skipIf(!databaseUrl);

integration("Gabroo realtime reservations against PostgreSQL",()=>{
 let replicaA!:Pool;
 let replicaB!:Pool;
 let userId="";

 beforeAll(async()=>{
  replicaA=new Pool({connectionString:databaseUrl,max:2});
  replicaB=new Pool({connectionString:databaseUrl,max:2});
  await runMigrations(replicaA);
 });

 beforeEach(async()=>{
  userId=randomUUID();
  await replicaA.query(
   "INSERT INTO users(id,email,email_normalized,status) VALUES($1,$2,$2,'active')",
   [userId,"gabroo-reservation-"+userId+"@example.test"]
  );
 });

 afterEach(async()=>{
  if(userId)await replicaA.query("DELETE FROM users WHERE id=$1",[userId]);
 });

 afterAll(async()=>{
  await Promise.all([replicaA?.end(),replicaB?.end()]);
 });

 it("allows exactly one concurrent lease claim across independent API database pools",async()=>{
  const [first,second]=await Promise.all([
   acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID()),
   acquireGabrooRealtimeConnectionReservation(replicaB,userId,randomUUID())
  ]);

  expect([first,second].filter(Boolean)).toHaveLength(1);
  const stored=await replicaA.query(
   "SELECT reservation_id,session_id FROM gabroo_realtime_connection_reservations WHERE user_id=$1",
   [userId]
  );
  expect(stored.rows).toHaveLength(1);
  expect(stored.rows[0]?.reservation_id).toBe((first??second)?.reservationId);
 });

 it("stores the configured 16-minute lease lifetime in PostgreSQL",async()=>{
  const reservation=await acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID());
  expect(reservation).toBeDefined();

  const stored=await replicaA.query<{lease_seconds:string}>(
   "SELECT extract(epoch FROM expires_at-acquired_at)::text AS lease_seconds FROM gabroo_realtime_connection_reservations WHERE user_id=$1 AND reservation_id=$2",
   [userId,reservation?.reservationId]
  );

  expect(stored.rows).toHaveLength(1);
  expect(Number(stored.rows[0]?.lease_seconds)).toBe(16*60);
 });

 it("reclaims an expired lease and protects the new owner from a stale release",async()=>{
  const original=await acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID());
  expect(original).toBeDefined();

  await replicaB.query(
   "UPDATE gabroo_realtime_connection_reservations SET acquired_at=now()-interval '2 seconds',expires_at=now()-interval '1 second' WHERE user_id=$1",
   [userId]
  );

  const replacement=await acquireGabrooRealtimeConnectionReservation(replicaB,userId,randomUUID());
  expect(replacement).toBeDefined();
  expect(replacement?.reservationId).not.toBe(original?.reservationId);

  await releaseGabrooRealtimeConnectionReservation(replicaA,original!);

  const stored=await replicaB.query(
   "SELECT reservation_id,session_id FROM gabroo_realtime_connection_reservations WHERE user_id=$1",
   [userId]
  );
  expect(stored.rows).toHaveLength(1);
  expect(stored.rows[0]).toMatchObject({
   reservation_id:replacement?.reservationId,
   session_id:replacement?.sessionId
  });
 });

 it("reclaims a lease whose expiry timestamp is exactly now",async()=>{
  const original=await acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID());
  expect(original).toBeDefined();

  await replicaB.query(
   "UPDATE gabroo_realtime_connection_reservations SET acquired_at=now()-interval '2 seconds',expires_at=now() WHERE user_id=$1",
   [userId]
  );

  const replacement=await acquireGabrooRealtimeConnectionReservation(replicaB,userId,randomUUID());
  expect(replacement).toBeDefined();
  expect(replacement?.reservationId).not.toBe(original?.reservationId);

  const stored=await replicaA.query(
   "SELECT reservation_id,session_id FROM gabroo_realtime_connection_reservations WHERE user_id=$1",
   [userId]
  );
  expect(stored.rows).toHaveLength(1);
  expect(stored.rows[0]).toMatchObject({
   reservation_id:replacement?.reservationId,
   session_id:replacement?.sessionId
  });
 });

 it("allows only one replica to reclaim the same expired lease",async()=>{
  const original=await acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID());
  expect(original).toBeDefined();

  await replicaA.query(
   "UPDATE gabroo_realtime_connection_reservations SET acquired_at=now()-interval '2 seconds',expires_at=now()-interval '1 second' WHERE user_id=$1",
   [userId]
  );

  const [first,second]=await Promise.all([
   acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID()),
   acquireGabrooRealtimeConnectionReservation(replicaB,userId,randomUUID())
  ]);

  expect([first,second].filter(Boolean)).toHaveLength(1);
  const winner=first??second;
  const stored=await replicaA.query(
   "SELECT reservation_id,session_id FROM gabroo_realtime_connection_reservations WHERE user_id=$1",
   [userId]
  );
  expect(stored.rows).toHaveLength(1);
  expect(stored.rows[0]).toMatchObject({
   reservation_id:winner?.reservationId,
   session_id:winner?.sessionId
  });
 });

 it("does not release a lease when the session identity no longer matches",async()=>{
  const reservation=await acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID());
  expect(reservation).toBeDefined();

  const replacementSessionId=randomUUID();
  await replicaB.query(
   "UPDATE gabroo_realtime_connection_reservations SET session_id=$2 WHERE user_id=$1",
   [userId,replacementSessionId]
  );

  await releaseGabrooRealtimeConnectionReservation(replicaA,reservation!);

  const stored=await replicaB.query(
   "SELECT reservation_id,session_id FROM gabroo_realtime_connection_reservations WHERE user_id=$1",
   [userId]
  );
  expect(stored.rows).toHaveLength(1);
  expect(stored.rows[0]).toMatchObject({
   reservation_id:reservation?.reservationId,
   session_id:replacementSessionId
  });
 });

 it("releases the active lease so another API replica can claim it",async()=>{
  const first=await acquireGabrooRealtimeConnectionReservation(replicaA,userId,randomUUID());
  expect(first).toBeDefined();

  await releaseGabrooRealtimeConnectionReservation(replicaA,first!);
  const second=await acquireGabrooRealtimeConnectionReservation(replicaB,userId,randomUUID());

  expect(second).toBeDefined();
  expect(second?.reservationId).not.toBe(first?.reservationId);
 });
});
