import {describe,it,expect} from "vitest";
import {gabrooAudioBytesToBase64} from "./gabroo-tts-audio.js";

describe("Gabroo audio base64 encoding",()=>{
 it("encodes empty audio",()=>expect(gabrooAudioBytesToBase64(new Uint8Array())).toBe(""));
 it("encodes a one-byte tail with padding",()=>expect(gabrooAudioBytesToBase64(new Uint8Array([77]))).toBe("TQ=="));
 it("encodes a two-byte tail with padding",()=>expect(gabrooAudioBytesToBase64(new Uint8Array([77,97]))).toBe("TWE="));
 it("encodes complete three-byte groups",()=>expect(gabrooAudioBytesToBase64(new Uint8Array([77,97,110]))).toBe("TWFu"));
 it("encodes multiple groups without changing byte order",()=>expect(gabrooAudioBytesToBase64(new Uint8Array([0,1,2,253,254,255]))).toBe("AAEC/f7/"));
});
