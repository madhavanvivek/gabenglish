import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";

const secureStore=vi.hoisted(()=>new Map<string,string>([["gabenglish.auth.access","test-access-token"]]));
const uploadState=vi.hoisted(()=>({tasks:[] as Array<any>,hang:false,abortOnCreate:null as AbortController|null,result:{status:200,body:JSON.stringify({transcript:{text:"Hello Gabroo",languageDetected:"en"},review_required:true,request_id:"recognition-1"})}}));
vi.mock("expo-secure-store",()=>({
 getItemAsync:async(key:string)=>secureStore.get(key)??null,
 setItemAsync:async(key:string,value:string)=>{secureStore.set(key,value);},
 deleteItemAsync:async(key:string)=>{secureStore.delete(key);}
}));

vi.mock("expo-file-system",()=>({
 deleteAsync:vi.fn(),
 FileSystemUploadType:{BINARY_CONTENT:0},
 createUploadTask:vi.fn((_url:string,_uri:string,options:unknown)=>{
  let rejectUpload:(reason:unknown)=>void=()=>{};
  const task:any={
   options,
   cancelled:false,
   uploadAsync:vi.fn(()=>uploadState.hang?new Promise((_resolve,reject)=>{rejectUpload=reject;}):Promise.resolve(uploadState.result)),
   cancelAsync:vi.fn(async()=>{
    task.cancelled=true;
    rejectUpload(Object.assign(new Error("cancelled"),{name:"AbortError"}));
   })
  };
  uploadState.tasks.push(task);
  uploadState.abortOnCreate?.abort();
  return task;
 })
}));

vi.stubEnv("EXPO_PUBLIC_API_BASE_URL","https://api.gabenglish.test");
const {createGabrooConversation,getGabrooPracticeOutcomes,sendGabrooMessage,recognizeGabrooAudio,getPriorityLearnerVocabulary}=await import("./auth-api");

const conversationId="123e4567-e89b-42d3-a456-426614174000";
const requestId="223e4567-e89b-42d3-a456-426614174000";

beforeEach(()=>{
 secureStore.set("gabenglish.auth.access","test-access-token");
 uploadState.tasks.length=0;
 uploadState.hang=false;
 uploadState.abortOnCreate=null;
 uploadState.result={status:200,body:JSON.stringify({transcript:{text:"Hello Gabroo",languageDetected:"en"},review_required:true,request_id:"recognition-1"})};
 vi.stubGlobal("fetch",vi.fn());
});
afterEach(()=>{
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("Vocabulary review priority API",()=>{
 it("loads the ranked review queue using the authenticated learner session",async()=>{
  const payload={learning_direction:"ml_to_en",signal_basis:"learner_self_rating_and_review_timing",items:[{
   id:"word-1",source_term:"vellam",target_term:"water",due_at:"2026-12-04T08:00:00.000Z",
   review_count:2,latest_rating:"again",recall_signal:"needs_revisit",priority:1,action:"revisit_with_hint"
  }]};
  const fetchMock=vi.mocked(fetch);
  fetchMock.mockResolvedValue(new Response(JSON.stringify(payload),{status:200,headers:{"content-type":"application/json"}}));
  await expect(getPriorityLearnerVocabulary(12)).resolves.toEqual(payload);
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url,init]=fetchMock.mock.calls[0] as unknown as [string,RequestInit];
  expect(url).toContain("/api/v1/vocabulary/review/priority?limit=12");
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-access-token");
 });
});

describe("Gabroo lesson-linked conversation API",()=>{
 it("sends the selected published lesson and exercise IDs when creating a focused session",async()=>{
  const fetchMock=vi.mocked(fetch);
  const lessonId="323e4567-e89b-42d3-a456-426614174000";
  const input={mode:"topic_practice" as const,support_language:"ml" as const,current_lesson_id:lessonId,current_exercise_id:"clothing-size-0"};
  const response={conversation:{id:conversationId,current_lesson_id:lessonId,current_exercise_id:"clothing-size-0"}};
  fetchMock.mockResolvedValue(new Response(JSON.stringify(response),{status:201,headers:{"content-type":"application/json"}}));
  await expect(createGabrooConversation(input)).resolves.toEqual(response);
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url,init]=fetchMock.mock.calls[0] as unknown as [string,RequestInit];
  expect(url).toContain("/api/v1/gabroo/conversations");
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-access-token");
  expect(JSON.parse(String(init.body))).toEqual(input);
 });
});

describe("Gabroo practice outcomes API",()=>{
 it("loads persisted coaching notes for the selected conversation",async()=>{
  const payload={
   conversation_id:conversationId,
   practice_outcomes:{
    learner_attempts:2,assistant_responses:2,model_feedback_entries:1,
    model_feedback_needing_improvement:1,model_feedback_all_appropriate:0,model_feedback_unclear:0,
    retry_attempts:0,successful_retries:0,
    evidence_basis:"persisted_turns_and_model_generated_vocabulary_feedback",lesson_progress_updated:false
   },
   coaching_feedback:[{
    feedback_id:"423e4567-e89b-42d3-a456-426614174000",
    vocabulary_item_id:"323e4567-e89b-42d3-a456-426614174000",target_term:"book",
    learner_message_sequence:2,assistant_message_sequence:3,
    meaning_fit:"appropriate",grammar:"needs_work",context_naturalness:"appropriate",
    feedback:"Try the present-tense form."
   }],
   cross_session_retry_history:[{
    vocabulary_item_id:"323e4567-e89b-42d3-a456-426614174000",target_term:"book",
    retry_attempts:2,successful_retries:1,conversation_count:2,last_retry_at:"2026-12-12T12:00:00.000Z"
   }]
  };
  const fetchMock=vi.mocked(fetch);
  fetchMock.mockResolvedValue(new Response(JSON.stringify(payload),{status:200,headers:{"content-type":"application/json"}}));
  await expect(getGabrooPracticeOutcomes(conversationId)).resolves.toEqual(payload);
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url,init]=fetchMock.mock.calls[0] as unknown as [string,RequestInit];
  expect(url).toContain("/api/v1/gabroo/conversations/"+conversationId+"/practice-outcomes");
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-access-token");
 });
});

describe("Gabroo message request resilience",()=>{
 it("sends an explicit coaching-note retry link with the learner message",async()=>{
  const fetchMock=vi.mocked(fetch);
  const feedbackId="323e4567-e89b-42d3-a456-426614174000";
  fetchMock.mockResolvedValue(new Response(JSON.stringify({messages:[]}),{status:200,headers:{"content-type":"application/json"}}));
  await expect(sendGabrooMessage(conversationId,"I feel happiness when I help my family.",requestId,undefined,feedbackId)).resolves.toEqual({messages:[]});
  const [,init]=fetchMock.mock.calls[0] as unknown as [string,RequestInit];
  expect(JSON.parse(String(init.body))).toEqual({message:"I feel happiness when I help my family.",request_id:requestId,retry_of_feedback_id:feedbackId});
 });
 it("sends the stable request ID and learner text with a bounded timeout",async()=>{
  const fetchMock=vi.mocked(fetch);
  fetchMock.mockResolvedValue(new Response(JSON.stringify({messages:[]}),{status:200,headers:{"content-type":"application/json"}}));
  await expect(sendGabrooMessage(conversationId,"Hello Gabroo",requestId)).resolves.toEqual({messages:[]});
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url,init]=fetchMock.mock.calls[0] as unknown as [string,RequestInit];
  expect(url).toContain("/api/v1/gabroo/conversations/"+conversationId+"/messages");
  expect(JSON.parse(String(init.body))).toEqual({message:"Hello Gabroo",request_id:requestId});
  expect(init.signal).toBeInstanceOf(AbortSignal);
 });

 it("turns a message timeout into clear retry guidance",async()=>{
  vi.useFakeTimers();
  vi.mocked(fetch).mockImplementation((_input,init)=>new Promise((_resolve,reject)=>{
   init?.signal?.addEventListener("abort",()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"})),{once:true});
  }));
  const pending=sendGabrooMessage(conversationId,"മലയാളം practice",requestId);
  const rejection=expect(pending).rejects.toMatchObject({
   name:"AuthApiError",
   message:expect.stringContaining("message is safely saved for recovery")
  });
  await vi.advanceTimersByTimeAsync(20_000);
  await rejection;
 });

 it("turns offline transport failures into retry guidance without losing the request identity",async()=>{
  vi.mocked(fetch).mockRejectedValue(new TypeError("Network request failed"));
  await expect(sendGabrooMessage(conversationId,"Try again",requestId)).rejects.toMatchObject({
   name:"AuthApiError",
   message:expect.stringContaining("safely saved for recovery")
  });
 });
});

describe("Gabroo audio upload cancellation",()=>{
 const input={uri:"file:///cache/gabroo.m4a",mimeType:"audio/mp4" as const,language:"ml-en" as const,consentGranted:true as const};

 it("uploads with the learner consent headers and validates the unconfirmed transcript",async()=>{
  await expect(recognizeGabrooAudio(input)).resolves.toMatchObject({review_required:true,transcript:{text:"Hello Gabroo"}});
  expect(uploadState.tasks).toHaveLength(1);
  expect(uploadState.tasks[0].options).toMatchObject({
   httpMethod:"POST",
   uploadType:0,
   headers:{
    authorization:"Bearer test-access-token",
    "content-type":"audio/mp4",
    "x-gabroo-consent":"true",
    "x-gabroo-language":"ml-en"
   }
  });
 });

 it("cancels the native upload promptly when the app aborts transcription",async()=>{
  uploadState.hang=true;
  const controller=new AbortController();
  const pending=recognizeGabrooAudio({...input,signal:controller.signal});
  await Promise.resolve();
  await Promise.resolve();
  expect(uploadState.tasks).toHaveLength(1);
  controller.abort();
  await expect(pending).rejects.toMatchObject({name:"AuthApiError",message:"Speech recognition was cancelled."});
  expect(uploadState.tasks[0].cancelAsync).toHaveBeenCalledOnce();
 });

 it("does not create an upload task for an already-cancelled request",async()=>{
  const controller=new AbortController();controller.abort();
  await expect(recognizeGabrooAudio({...input,signal:controller.signal})).rejects.toMatchObject({name:"AuthApiError",message:"Speech recognition was cancelled."});
  expect(uploadState.tasks).toHaveLength(0);
 });

 it("does not start a task if cancellation happens during task creation",async()=>{
  const controller=new AbortController();
  uploadState.abortOnCreate=controller;
  await expect(recognizeGabrooAudio({...input,signal:controller.signal})).rejects.toMatchObject({name:"AuthApiError",message:"Speech recognition was cancelled."});
  expect(uploadState.tasks).toHaveLength(1);
  expect(uploadState.tasks[0].uploadAsync).not.toHaveBeenCalled();
  expect(uploadState.tasks[0].cancelAsync).not.toHaveBeenCalled();
 });
});
