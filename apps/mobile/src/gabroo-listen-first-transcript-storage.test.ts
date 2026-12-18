import {beforeEach,describe,expect,it,vi} from "vitest";

const secureStore=vi.hoisted(()=>({
  getItemAsync:vi.fn(),
  setItemAsync:vi.fn(),
}));

vi.mock("expo-secure-store",()=>secureStore);

import {
  getGabrooListenFirstReplyHeard,
  markGabrooListenFirstReplyHeard,
} from "./gabroo-listen-first-transcript-storage";

const conversationId="123e4567-e89b-12d3-a456-426614174000";

describe("Gabroo listen-first playback receipts",()=>{
  beforeEach(()=>{
    vi.clearAllMocks();
    secureStore.getItemAsync.mockResolvedValue(null);
    secureStore.setItemAsync.mockResolvedValue(undefined);
  });

  it("stores the heard tutor reply against the conversation on this device",async()=>{
    await markGabrooListenFirstReplyHeard(conversationId,"assistant-message-7");
    expect(secureStore.setItemAsync).toHaveBeenCalledWith(
      "gabroo_listen_first_heard_v1_"+conversationId,
      "assistant-message-7",
    );
  });

  it("returns the stored reply receipt for a valid conversation",async()=>{
    secureStore.getItemAsync.mockResolvedValue("assistant-message-7");
    await expect(getGabrooListenFirstReplyHeard(conversationId)).resolves.toBe("assistant-message-7");
    expect(secureStore.getItemAsync).toHaveBeenCalledWith(
      "gabroo_listen_first_heard_v1_"+conversationId,
    );
  });

  it("does not read secure storage for malformed conversation IDs",async()=>{
    for(const invalidId of [
      "not-a-uuid",
      "------------------------------------",
      "123e4567-e89b-12d3-a456-42661417400z",
      "123e4567-e89b12d3-a456-426614174000",
      " 123e4567-e89b-12d3-a456-426614174000",
    ]){
      await expect(getGabrooListenFirstReplyHeard(invalidId)).resolves.toBeNull();
    }
    expect(secureStore.getItemAsync).not.toHaveBeenCalled();
  });

  it("rejects invalid conversation IDs and empty message IDs before writing",async()=>{
    await expect(markGabrooListenFirstReplyHeard("not-a-uuid","reply")).rejects.toThrow(
      "Invalid Gabroo listening receipt.",
    );
    await expect(markGabrooListenFirstReplyHeard("------------------------------------","reply")).rejects.toThrow(
      "Invalid Gabroo listening receipt.",
    );
    await expect(markGabrooListenFirstReplyHeard("123e4567-e89b12d3-a456-426614174000","reply")).rejects.toThrow(
      "Invalid Gabroo listening receipt.",
    );
    await expect(markGabrooListenFirstReplyHeard(conversationId,"   ")).rejects.toThrow(
      "Invalid Gabroo listening receipt.",
    );
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
  });


  it("propagates secure storage read failures so the caller can avoid revealing the transcript",async()=>{
    secureStore.getItemAsync.mockRejectedValue(new Error("secure storage unavailable"));
    await expect(getGabrooListenFirstReplyHeard(conversationId)).rejects.toThrow(
      "secure storage unavailable",
    );
  });

  it("stores a newer heard reply as the current receipt for the same conversation",async()=>{
    await markGabrooListenFirstReplyHeard(conversationId,"assistant-message-7");
    await markGabrooListenFirstReplyHeard(conversationId,"assistant-message-8");
    expect(secureStore.setItemAsync).toHaveBeenNthCalledWith(
      1,
      "gabroo_listen_first_heard_v1_"+conversationId,
      "assistant-message-7",
    );
    expect(secureStore.setItemAsync).toHaveBeenNthCalledWith(
      2,
      "gabroo_listen_first_heard_v1_"+conversationId,
      "assistant-message-8",
    );
  });

  it("propagates secure storage write failures instead of pretending playback was recorded",async()=>{
    secureStore.setItemAsync.mockRejectedValue(new Error("secure storage unavailable"));
    await expect(markGabrooListenFirstReplyHeard(conversationId,"reply")).rejects.toThrow(
      "secure storage unavailable",
    );
  });
});
