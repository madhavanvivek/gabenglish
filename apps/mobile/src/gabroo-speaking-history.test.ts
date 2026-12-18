import {describe,it,expect} from "vitest";
import {isGabrooSpeakingHistoryRequestCurrent,mergeGabrooSpeakingHistoryPageForRequest,mergeGabrooSpeakingHistoryPages} from "./gabroo-speaking-history";
import type {GabrooSpeakingActivity} from "./auth-api";

function activity(overrides:Partial<GabrooSpeakingActivity>={}):GabrooSpeakingActivity{
 return {
  started_at:"2026-12-18T00:00:00.000Z",status:"active",total_turns:4,
  has_more:false,next_before:null,turns:[],...overrides
 };
}
function turn(id:string,sequence_number:number,input_text:string){
 return {id,sequence_number,input_text,output_text:"Tutor reply",input_language:"en",output_language:"ml",created_at:"2026-12-18T00:00:00.000Z"};
}

describe("Gabroo speaking-history page merge",()=>{
 it("merges older and current turns in chronological order",()=>{
  const current=activity({turns:[turn("t3",3,"third"),turn("t4",4,"fourth")]});
  const older=activity({has_more:false,next_before:null,turns:[turn("t1",1,"first"),turn("t2",2,"second")]});
  const result=mergeGabrooSpeakingHistoryPages(current,older);
  expect(result.turns.map(item=>item.sequence_number)).toEqual([1,2,3,4]);
  expect(result.total_turns).toBe(4);
 });
 it("deduplicates overlapping page results and keeps the currently displayed turn",()=>{
  const current=activity({turns:[turn("t2",2,"current copy"),turn("t3",3,"third")]});
  const older=activity({turns:[turn("t1",1,"first"),turn("t2",2,"older copy")]});
  const result=mergeGabrooSpeakingHistoryPages(current,older);
  expect(result.turns).toHaveLength(3);
  expect(result.turns.find(item=>item.id==="t2")?.input_text).toBe("current copy");
 });
 it("uses the older response pagination metadata",()=>{
  const current=activity({has_more:true,next_before:3,turns:[turn("t4",4,"fourth")]});
  const older=activity({total_turns:7,has_more:true,next_before:1,turns:[turn("t2",2,"second"),turn("t3",3,"third")]});
  expect(mergeGabrooSpeakingHistoryPages(current,older)).toMatchObject({total_turns:7,has_more:true,next_before:1});
 });
 it("does not mutate either source page",()=>{
  const current=activity({turns:[turn("t2",2,"second")]});
  const older=activity({turns:[turn("t1",1,"first")]});
  const currentSnapshot=structuredClone(current),olderSnapshot=structuredClone(older);
  mergeGabrooSpeakingHistoryPages(current,older);
  expect(current).toEqual(currentSnapshot);
  expect(older).toEqual(olderSnapshot);
 });
});

describe("Gabroo speaking-history request identity",()=>{
 const request={activeConversationId:"conversation-a",requestedConversationId:"conversation-a",actionGeneration:4,currentActionGeneration:4};
 it("accepts a response while its conversation and action generation are current",()=>{
  expect(isGabrooSpeakingHistoryRequestCurrent(request)).toBe(true);
 });
 it("rejects a response after the learner switches conversations",()=>{
  expect(isGabrooSpeakingHistoryRequestCurrent({...request,activeConversationId:"conversation-b"})).toBe(false);
 });
 it("rejects a response after a newer conversation action starts",()=>{
  expect(isGabrooSpeakingHistoryRequestCurrent({...request,currentActionGeneration:5})).toBe(false);
 });
 it("rejects a response when no conversation is active",()=>{
  expect(isGabrooSpeakingHistoryRequestCurrent({...request,activeConversationId:null})).toBe(false);
 });
});

describe("Gabroo speaking-history deferred state updates",()=>{
 const request={activeConversationId:"conversation-a",requestedConversationId:"conversation-a",actionGeneration:4,currentActionGeneration:4};
 it("merges a page when the request is still current at update time",()=>{
  const current=activity({turns:[turn("t2",2,"second")]});
  const older=activity({turns:[turn("t1",1,"first")]});
  let liveRequest=request;
  const isCurrent=()=>isGabrooSpeakingHistoryRequestCurrent(liveRequest);
  expect(mergeGabrooSpeakingHistoryPageForRequest(current,older,isCurrent)?.turns.map(item=>item.id)).toEqual(["t1","t2"]);
 });
 it("keeps the newly selected conversation state when the request becomes stale before update",()=>{
  const current=activity({turns:[turn("new",1,"new conversation")]});
  const older=activity({turns:[turn("old",1,"old conversation")]});
  let liveRequest=request;
  const isCurrent=()=>isGabrooSpeakingHistoryRequestCurrent(liveRequest);
  liveRequest={...request,currentActionGeneration:5};
  expect(mergeGabrooSpeakingHistoryPageForRequest(current,older,isCurrent)).toBe(current);
 });
 it("does not repopulate a cleared history after the conversation changes",()=>{
  const older=activity({turns:[turn("old",1,"old conversation")]});
  let liveRequest=request;
  const isCurrent=()=>isGabrooSpeakingHistoryRequestCurrent(liveRequest);
  liveRequest={...request,activeConversationId:"conversation-b"};
  expect(mergeGabrooSpeakingHistoryPageForRequest(null,older,isCurrent)).toBeNull();
 });
});
