import {describe,expect,it} from "vitest";
import {isGabrooAppForeground} from "./gabroo-app-lifecycle";

describe("Gabroo app foreground gate",()=>{
 it("allows microphone capture only in the active native app state",()=>{
  expect(isGabrooAppForeground("active")).toBe(true);
  expect(isGabrooAppForeground("background")).toBe(false);
  expect(isGabrooAppForeground("inactive")).toBe(false);
  expect(isGabrooAppForeground(null)).toBe(false);
  expect(isGabrooAppForeground(undefined)).toBe(false);
 });
});
