import {describe,expect,it,vi} from "vitest";
import type {Pool} from "pg";
import {
 consumeGabrooRecognitionQuota,
 GABROO_RECOGNITION_PER_HOUR_LIMIT,
 GABROO_RECOGNITION_PER_MINUTE_LIMIT
} from "./gabroo-recognition-quota.js";

function poolReturning(minuteCount:number,hourCount:number){
 const query=vi.fn(async(_sql:string)=>({rows:[{minute_count:minuteCount,hour_count:hourCount}]}));
 return {pool:{query} as unknown as Pool,query};
}

describe("Gabroo recognition quota",()=>{
 it("allows a learner within both limits and uses one atomic PostgreSQL upsert",async()=>{
  const {pool,query}=poolReturning(2,12);
  await expect(consumeGabrooRecognitionQuota(pool,"learner-1")).resolves.toEqual({allowed:true,minuteCount:2,hourCount:12});
  expect(query).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0]?.[0]).toContain("ON CONFLICT(user_id) DO UPDATE");
  expect(query.mock.calls[0]?.[0]).toContain("date_trunc('minute'");
 });
 it("blocks the request that crosses the per-minute limit",async()=>{
  const {pool}=poolReturning(GABROO_RECOGNITION_PER_MINUTE_LIMIT+1,1);
  await expect(consumeGabrooRecognitionQuota(pool,"learner-1")).resolves.toMatchObject({allowed:false});
 });
 it("blocks the request that crosses the per-hour limit",async()=>{
  const {pool}=poolReturning(1,GABROO_RECOGNITION_PER_HOUR_LIMIT+1);
  await expect(consumeGabrooRecognitionQuota(pool,"learner-1")).resolves.toMatchObject({allowed:false});
 });
 it("fails closed if PostgreSQL does not return the quota row",async()=>{
  const pool={query:vi.fn(async()=>({rows:[]}))} as unknown as Pool;
  await expect(consumeGabrooRecognitionQuota(pool,"learner-1")).rejects.toThrow("quota could not be recorded");
 });
});
