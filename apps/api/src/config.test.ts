import {describe,it,expect} from "vitest";
import {loadConfig} from "./config.js";

describe("Gabroo provider environment configuration",()=>{
 it("allows the provider to remain unconfigured for local development",()=>{
  const config=loadConfig({NODE_ENV:"development"});
  expect(config.GABROO_PROVIDER_URL).toBeUndefined();
  expect(config.GABROO_PROVIDER_API_KEY).toBeUndefined();
  expect(config.GABROO_PROVIDER_MODEL).toBeUndefined();
 });
 it("requires URL, API key and model to be configured together",()=>{
  expect(()=>loadConfig({NODE_ENV:"test",GABROO_PROVIDER_URL:"https://provider.example/v1/chat/completions"})).toThrow("Invalid environment configuration");
  expect(()=>loadConfig({NODE_ENV:"test",GABROO_PROVIDER_API_KEY:"secret",GABROO_PROVIDER_MODEL:"model"})).toThrow("Invalid environment configuration");
 });
 it("rejects non-HTTPS provider URLs in production",()=>{
  expect(()=>loadConfig({NODE_ENV:"production",AUTH_TOKEN_SECRET:"x".repeat(48),GABROO_PROVIDER_URL:"http://provider.example/v1/chat/completions",GABROO_PROVIDER_API_KEY:"secret",GABROO_PROVIDER_MODEL:"model"})).toThrow("Invalid environment configuration");
 });
 it("rejects provider URLs with embedded credentials or unsupported protocols",()=>{
  expect(()=>loadConfig({NODE_ENV:"test",GABROO_PROVIDER_URL:"https://user:pass@provider.example/v1/chat/completions",GABROO_PROVIDER_API_KEY:"secret",GABROO_PROVIDER_MODEL:"model"})).toThrow("Invalid environment configuration");
  expect(()=>loadConfig({NODE_ENV:"test",GABROO_PROVIDER_URL:"ftp://provider.example/v1/chat/completions",GABROO_PROVIDER_API_KEY:"secret",GABROO_PROVIDER_MODEL:"model"})).toThrow("Invalid environment configuration");
 });
 it("accepts a complete HTTPS provider configuration in production",()=>{
  const config=loadConfig({NODE_ENV:"production",AUTH_TOKEN_SECRET:"x".repeat(48),GABROO_PROVIDER_URL:"https://provider.example/v1/chat/completions",GABROO_PROVIDER_API_KEY:"secret",GABROO_PROVIDER_MODEL:"model"});
  expect(config.GABROO_PROVIDER_MODEL).toBe("model");
 });
});
