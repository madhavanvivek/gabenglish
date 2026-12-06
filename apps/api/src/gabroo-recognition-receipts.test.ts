import {describe,expect,it,vi} from "vitest";
import type {Pool} from "pg";
import {pruneGabrooVoiceRecognitionReceipts} from "./gabroo-recognition-receipts.js";

describe("Gabroo voice receipt retention",()=>{
 it("prunes at most one bounded batch and skips rows locked by active consumption",async()=>{
  const query=vi.fn(async(_sql:string)=>({rows:[{id:"receipt-1"},{id:"receipt-2"}],rowCount:2}));
  const pool={query} as unknown as Pool;
  await expect(pruneGabrooVoiceRecognitionReceipts(pool)).resolves.toBe(2);
  expect(query).toHaveBeenCalledTimes(1);
  const sql=query.mock.calls[0]?.[0]??"";
  expect(sql).toContain("LIMIT 500");
  expect(sql).toContain("FOR UPDATE SKIP LOCKED");
  expect(sql).toContain("consumed_at < now() - interval '30 days'");
  expect(sql).toContain("expires_at < now() - interval '1 day'");
  expect(sql).toContain("DELETE FROM gabroo_voice_recognition_receipts");
 });
 it("returns zero when no old receipts are eligible",async()=>{
  const pool={query:vi.fn(async()=>({rows:[],rowCount:0}))} as unknown as Pool;
  await expect(pruneGabrooVoiceRecognitionReceipts(pool)).resolves.toBe(0);
 });
 it("propagates database failures rather than claiming cleanup succeeded",async()=>{
  const pool={query:vi.fn(async()=>{throw new Error("database unavailable");})} as unknown as Pool;
  await expect(pruneGabrooVoiceRecognitionReceipts(pool)).rejects.toThrow("database unavailable");
 });
});
