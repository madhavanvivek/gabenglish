import {describe,expect,it,vi} from "vitest";
import {createGabrooExpoAudioPlayerAdapter,type GabrooExpoAudioPlayerLike} from "./gabroo-expo-audio-player";

function setup(){
 let listener:((status:{isLoaded:boolean;playing:boolean;currentTime:number;duration:number;didJustFinish:boolean})=>void)|undefined;
 const remove=vi.fn();
 let loaded=false;
 const player:GabrooExpoAudioPlayerLike={
  get isLoaded(){return loaded;},
  addListener:vi.fn((_event,callback)=>{listener=callback;return {remove};}),
  play:vi.fn(),pause:vi.fn(),remove:vi.fn(),setPlaybackRate:vi.fn()
 };
 return {player,adapter:createGabrooExpoAudioPlayerAdapter(player),emit:(status:Parameters<NonNullable<typeof listener>>[0])=>{if(status.isLoaded)loaded=true;listener?.(status);},remove,setLoaded:(value:boolean)=>{loaded=value;}};
}

describe("Gabroo expo-audio playback adapter",()=>{
 it("waits for the native player to finish loading before playback",async()=>{
  const x=setup();
  const ready=x.adapter.waitUntilLoaded(1000);
  x.emit({isLoaded:true,playing:false,currentTime:0,duration:2,didJustFinish:false});
  await expect(ready).resolves.toBeUndefined();
 });
 it("returns immediately when the player is already loaded",async()=>{
  const x=setup();x.setLoaded(true);
  await expect(x.adapter.waitUntilLoaded()).resolves.toBeUndefined();
 });
 it("maps SDK playback status seconds into the legacy millisecond contract",()=>{
  const x=setup();const received:unknown[]=[];
  x.adapter.setOnPlaybackStatusUpdate(status=>received.push(status));
  x.emit({isLoaded:true,playing:true,currentTime:1.25,duration:4.5,didJustFinish:false});
  expect(received).toEqual([{isLoaded:true,isPlaying:true,positionMillis:1250,durationMillis:4500,didJustFinish:false}]);
 });
 it("normalizes invalid timing values without propagating NaN",()=>{
  const x=setup();let received:any;
  x.adapter.setOnPlaybackStatusUpdate(status=>{received=status;});
  x.emit({isLoaded:false,playing:false,currentTime:NaN,duration:Infinity,didJustFinish:false});
  expect(received.positionMillis).toBe(0);
  expect(received.durationMillis).toBe(0);
 });
 it("replaces and removes status subscriptions deterministically",()=>{
  const x=setup();const first=vi.fn();const second=vi.fn();
  x.adapter.setOnPlaybackStatusUpdate(first);
  x.adapter.setOnPlaybackStatusUpdate(second);
  expect(x.remove).toHaveBeenCalledOnce();
  x.emit({isLoaded:true,playing:false,currentTime:0,duration:1,didJustFinish:true});
  expect(first).not.toHaveBeenCalled();expect(second).toHaveBeenCalledOnce();
  x.adapter.setOnPlaybackStatusUpdate(null);
  expect(x.remove).toHaveBeenCalledTimes(2);
 });
 it("maps the existing sound lifecycle methods onto the SDK player",async()=>{
  const x=setup();
  await x.adapter.playAsync();await x.adapter.setRateAsync(1.15,true);
  await x.adapter.stopAsync();await x.adapter.unloadAsync();
  expect(x.player.play).toHaveBeenCalledOnce();
  expect(x.player.setPlaybackRate).toHaveBeenCalledWith(1.15,"high");
  expect(x.player.pause).toHaveBeenCalledOnce();
  expect(x.player.remove).toHaveBeenCalledOnce();
 });
});
