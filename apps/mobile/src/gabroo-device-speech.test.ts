import {describe,expect,it,vi} from "vitest";
import {stopGabrooDeviceSpeech} from "./gabroo-device-speech.js";

describe("stopGabrooDeviceSpeech",()=>{
 it("returns true when native speech stops",async()=>{
  const stop=vi.fn(async()=>{});
  await expect(stopGabrooDeviceSpeech(stop)).resolves.toBe(true);
  expect(stop).toHaveBeenCalledOnce();
 });
 it("contains native stop failures",async()=>{
  const stop=vi.fn(async()=>{throw new Error("native speech unavailable");});
  await expect(stopGabrooDeviceSpeech(stop)).resolves.toBe(false);
  expect(stop).toHaveBeenCalledOnce();
 });
});

 it("contains synchronous native stop failures",async()=>{
  const stop=vi.fn(():Promise<void>=>{throw new Error("native bridge unavailable");});
  await expect(stopGabrooDeviceSpeech(stop)).resolves.toBe(false);
  expect(stop).toHaveBeenCalledOnce();
 });
