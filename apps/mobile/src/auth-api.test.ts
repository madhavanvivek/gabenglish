import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";

const secureStore=vi.hoisted(()=>new Map<string,string>([["gabenglish.auth.access","test-access-token"]]));
vi.mock("expo-secure-store",()=>({
 getItemAsync:async(key:string)=>secureStore.get(key)??null,
 setItemAsync:async(key:string,value:string)=>{secureStore.set(key,value);},
 deleteItemAsync:async(key:string)=>{secureStore.delete(key);}
}));

vi.mock("expo-file-system",()=>({FileSystemUploadType:{BINARY_CONTENT:0},uploadAsync:vi.fn()}));

vi.stubEnv("EXPO_PUBLIC_API_BASE_URL","https://api.gabenglish.test");
const {sendGabrooMessage}=await import("./auth-api");

const conversationId="123e4567-e89b-42d3-a456-426614174000";
const requestId="223e4567-e89b-42d3-a456-426614174000";

beforeEach(()=>{
 secureStore.set("gabenglish.auth.access","test-access-token");
 vi.stubGlobal("fetch",vi.fn());
});
afterEach(()=>{
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("Gabroo message request resilience",()=>{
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
