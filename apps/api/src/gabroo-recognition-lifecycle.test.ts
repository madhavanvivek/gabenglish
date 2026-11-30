import {EventEmitter} from "node:events";
import {describe,expect,it} from "vitest";
import type {IncomingMessage,ServerResponse} from "node:http";
import {createGabrooRecognitionRequestLifecycle} from "./gabroo-recognition-lifecycle.js";

function request(){return new EventEmitter() as IncomingMessage;}
function response(writableEnded=false){
 const emitter=new EventEmitter();
 Object.defineProperty(emitter,"writableEnded",{value:writableEnded,writable:true});
 return emitter as ServerResponse;
}

describe("Gabroo recognition HTTP abort lifecycle",()=>{
 it("aborts provider work when the incoming request is aborted",()=>{
  const req=request(),res=response();
  const lifecycle=createGabrooRecognitionRequestLifecycle(req,res);
  req.emit("aborted");
  expect(lifecycle.signal.aborted).toBe(true);
  lifecycle.cleanup();
 });

 it("aborts provider work when the response closes before it finishes",()=>{
  const req=request(),res=response(false);
  const lifecycle=createGabrooRecognitionRequestLifecycle(req,res);
  res.emit("close");
  expect(lifecycle.signal.aborted).toBe(true);
  lifecycle.cleanup();
 });

 it("does not abort successful work when the response closes after completion",()=>{
  const req=request(),res=response(true);
  const lifecycle=createGabrooRecognitionRequestLifecycle(req,res);
  res.emit("close");
  expect(lifecycle.signal.aborted).toBe(false);
  lifecycle.cleanup();
 });

 it("removes both lifecycle listeners after the route settles",()=>{
  const req=request(),res=response();
  const lifecycle=createGabrooRecognitionRequestLifecycle(req,res);
  expect(req.listenerCount("aborted")).toBe(1);
  expect(res.listenerCount("close")).toBe(1);
  lifecycle.cleanup();
  expect(req.listenerCount("aborted")).toBe(0);
  expect(res.listenerCount("close")).toBe(0);
 });
});
