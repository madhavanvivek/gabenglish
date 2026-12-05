import type {Pool} from "pg";

export const GABROO_RECOGNITION_PER_MINUTE_LIMIT=10;
export const GABROO_RECOGNITION_PER_HOUR_LIMIT=60;

/**
 * Atomically consume a learner-scoped recognition slot.
 * Counters live in PostgreSQL so limits apply across API instances and restarts.
 * Only syntactically valid, consented audio uploads should consume a slot.
 */
export async function consumeGabrooRecognitionQuota(pool:Pool,userId:string):Promise<{
 allowed:boolean;
 minuteCount:number;
 hourCount:number;
}>{
 const result=await pool.query<{minute_count:number;hour_count:number}>(
  `INSERT INTO gabroo_recognition_rate_limits
   (user_id,minute_bucket,minute_count,hour_bucket,hour_count,updated_at)
   VALUES($1,date_trunc('minute',clock_timestamp()),1,date_trunc('hour',clock_timestamp()),1,now())
   ON CONFLICT(user_id) DO UPDATE SET
    minute_count=CASE
     WHEN gabroo_recognition_rate_limits.minute_bucket=EXCLUDED.minute_bucket
     THEN gabroo_recognition_rate_limits.minute_count+1 ELSE 1 END,
    minute_bucket=EXCLUDED.minute_bucket,
    hour_count=CASE
     WHEN gabroo_recognition_rate_limits.hour_bucket=EXCLUDED.hour_bucket
     THEN gabroo_recognition_rate_limits.hour_count+1 ELSE 1 END,
    hour_bucket=EXCLUDED.hour_bucket,
    updated_at=now()
   RETURNING minute_count,hour_count`,
  [userId]
 );
 const row=result.rows[0];
 if(!row)throw new Error("Gabroo recognition quota could not be recorded.");
 return {
  allowed:row.minute_count<=GABROO_RECOGNITION_PER_MINUTE_LIMIT&&row.hour_count<=GABROO_RECOGNITION_PER_HOUR_LIMIT,
  minuteCount:row.minute_count,
  hourCount:row.hour_count
 };
}
