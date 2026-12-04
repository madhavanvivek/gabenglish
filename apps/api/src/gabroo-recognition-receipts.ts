import type {Pool} from "pg";

/**
 * Opportunistically prune a bounded batch of old voice provenance metadata.
 * Runs during recognition traffic; raw audio and transcript text are never stored.
 * SKIP LOCKED avoids contending with concurrent receipt consumption.
 */
export async function pruneGabrooVoiceRecognitionReceipts(pool:Pool):Promise<number>{
 const result=await pool.query<{id:string}>(
  `WITH expired AS (
    SELECT id
    FROM gabroo_voice_recognition_receipts
    WHERE (consumed_at IS NULL AND expires_at < now() - interval '1 day')
       OR consumed_at < now() - interval '30 days'
    ORDER BY COALESCE(consumed_at,expires_at),id
    LIMIT 500
    FOR UPDATE SKIP LOCKED
   )
   DELETE FROM gabroo_voice_recognition_receipts AS receipt
   USING expired
   WHERE receipt.id=expired.id
   RETURNING receipt.id`
 );
 return result.rowCount??result.rows.length;
}
