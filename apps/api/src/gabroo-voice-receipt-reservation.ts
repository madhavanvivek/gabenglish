import type {PoolClient} from "pg";

type ReceiptReservationClient=Pick<PoolClient,"query">;

export async function reserveGabrooVoiceReceipt(
 client:ReceiptReservationClient,
 input:{receiptId:string;userId:string;conversationId:string;requestId:string}
):Promise<boolean>{
 const result=await client.query<{id:string}>(
  "UPDATE gabroo_voice_recognition_receipts SET reservation_request_id=$4,reserved_at=now() WHERE id=$1 AND user_id=$2 AND conversation_id=$3 AND consumed_at IS NULL AND expires_at>now() AND (reservation_request_id=$4 OR reserved_at IS NULL OR reserved_at<now()-interval '60 seconds') RETURNING id",
  [input.receiptId,input.userId,input.conversationId,input.requestId]
 );
 return Boolean(result.rows[0]);
}

export async function releaseGabrooVoiceReceiptReservation(
 client:ReceiptReservationClient,
 receiptId:string,
 requestId:string
):Promise<void>{
 await client.query(
  "UPDATE gabroo_voice_recognition_receipts SET reservation_request_id=NULL,reserved_at=NULL WHERE id=$1 AND reservation_request_id=$2 AND consumed_at IS NULL",
  [receiptId,requestId]
 );
}
