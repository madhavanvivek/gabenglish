import {mkdir,mkdtemp,readFile,readdir,rm,symlink,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach,describe,it,expect,vi} from "vitest";
import {assertGabrooAuditionOutputDirectoryRealPath,createGabrooGoogleTtsAuditionPack,resolveGabrooAuditionOutputDirectory} from "./gabroo-google-tts-audition-cli.js";

describe("Gabroo Google TTS audition pack",()=>{
 let directory:string|undefined;
 afterEach(async()=>{
  if(directory)await rm(directory,{recursive:true,force:true});
  directory=undefined;
 });
 it("keeps repository-local output inside the ignored audition directory",()=>{
  expect(resolveGabrooAuditionOutputDirectory()).toContain(".local/gabroo-voice-auditions");
  expect(()=>resolveGabrooAuditionOutputDirectory("artifacts/voice-samples")).toThrow(/git-ignored/i);
 });
 it("rejects a repository-local output whose parent resolves through a symlink",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  const repository=join(directory,"repository");
  const outside=join(directory,"outside");
  const linkedLocal=join(repository,".local");
  const defaultOutput=join(linkedLocal,"gabroo-voice-auditions");
  const output=join(defaultOutput,"run-1");
  await mkdir(repository);
  await mkdir(outside);
  await symlink(outside,linkedLocal,"dir");
  await mkdir(output,{recursive:true});
  await expect(assertGabrooAuditionOutputDirectoryRealPath(repository,defaultOutput,output))
   .rejects.toThrow(/real git-ignored.*symbolic-link parents/i);
 });
 it("rejects a symbolic-link output directory before synthesis",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  const target=join(directory,"target");
  const linked=join(directory,"linked");
  await mkdir(target);
  await symlink(target,linked,"dir");
  const synthesize=vi.fn(async()=>new Uint8Array([1,2,3]));
  await expect(createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:linked,
   synthesize
  })).rejects.toThrow(/real directory.*symbolic link/i);
  expect(synthesize).not.toHaveBeenCalled();
  await expect(readdir(target)).resolves.toEqual([]);
 });
 it("creates randomized paired plain-text and SSML blind variants for four voices",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  const synthesize=vi.fn(async(voice:string,text:string,inputMode:"text"|"ssml")=>new Uint8Array([voice.length,text.length,inputMode==="ssml"?1:2]));
  const result=await createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize
  });
  expect(result).toEqual({outputDirectory:directory,variantCount:8,sampleCount:56});
  expect(synthesize).toHaveBeenCalledTimes(56);
  expect(synthesize.mock.calls.filter(call=>call[2]==="text")).toHaveLength(28);
  expect(synthesize.mock.calls.filter(call=>call[2]==="ssml")).toHaveLength(28);
  const manifest=JSON.parse(await readFile(join(directory,"reviewer-manifest.json"),"utf8")) as {
   variants:{blind_code:string;samples:{file:string}[]}[]
  };
  expect(manifest.variants.map(candidate=>candidate.blind_code).sort()).toEqual(["SAMPLE-01","SAMPLE-02","SAMPLE-03","SAMPLE-04","SAMPLE-05","SAMPLE-06","SAMPLE-07","SAMPLE-08"]);
  expect(manifest.variants.every(candidate=>candidate.samples.length===7)).toBe(true);
  expect(JSON.stringify(manifest)).not.toMatch(/Standard-B|Wavenet-B|Google Cloud/);
  const mapping=JSON.parse(await readFile(join(directory,"mapping.private.json"),"utf8")) as {
   variants:{blind_code:string;voice_id:string;input_mode:"text"|"ssml"}[]
  };
  expect(mapping.variants).toHaveLength(8);
  for(const voice of ["ml-IN-Standard-B","ml-IN-Standard-D","ml-IN-Wavenet-B","ml-IN-Wavenet-D"]){
   expect(mapping.variants.filter(candidate=>candidate.voice_id===voice).map(candidate=>candidate.input_mode).sort()).toEqual(["ssml","text"]);
  }
  const candidateFiles=await readdir(join(directory,"SAMPLE-01"));
  expect(candidateFiles).toHaveLength(7);
  const sample=await readFile(join(directory,"SAMPLE-01",candidateFiles[0]!));
  expect(sample.byteLength).toBe(3);
  expect(sample[0]).toBeGreaterThan(0);
 });
 it("refuses a non-empty destination before making any provider requests",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  await writeFile(join(directory,"reviewer-manifest.json"),"previous-review-packet",{mode:0o600});
  const synthesize=vi.fn(async()=>new Uint8Array([1,2,3]));
  await expect(createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize
  })).rejects.toThrow(/not empty.*fresh directory/i);
  expect(synthesize).not.toHaveBeenCalled();
  await expect(readFile(join(directory,"reviewer-manifest.json"),"utf8")).resolves.toBe("previous-review-packet");
 });
 it("preserves a reviewer manifest created during synthesis",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  const protectedManifest="concurrent-review-packet";
  let created=false;
  const synthesize=vi.fn(async()=>{
   if(!created){
    created=true;
    await writeFile(join(directory!,"reviewer-manifest.json"),protectedManifest,{mode:0o600});
   }
   return new Uint8Array([1,2,3]);
  });
  await expect(createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize
  })).rejects.toMatchObject({code:"EEXIST"});
  expect(synthesize).toHaveBeenCalledTimes(56);
  await expect(readFile(join(directory,"reviewer-manifest.json"),"utf8")).resolves.toBe(protectedManifest);
  const mapping=JSON.parse(await readFile(join(directory,"mapping.private.json"),"utf8")) as {variants:unknown[]};
  expect(mapping.variants).toHaveLength(8);
 });
 it("does not publish the reviewer manifest when the private mapping path is claimed concurrently",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  const protectedMapping="pre-existing-private-mapping";
  let created=false;
  const synthesize=vi.fn(async()=>{
   if(!created){
    created=true;
    await writeFile(join(directory!,"mapping.private.json"),protectedMapping,{mode:0o600});
   }
   return new Uint8Array([1,2,3]);
  });
  await expect(createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize
  })).rejects.toMatchObject({code:"EEXIST"});
  expect(synthesize).toHaveBeenCalledTimes(56);
  await expect(readFile(join(directory,"mapping.private.json"),"utf8")).resolves.toBe(protectedMapping);
  await expect(readFile(join(directory,"reviewer-manifest.json"),"utf8")).rejects.toMatchObject({code:"ENOENT"});
 });
 it("does not publish either manifest when synthesis fails partway through",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  let calls=0;
  const synthesize=vi.fn(async()=>{
   calls+=1;
   if(calls===3)throw new Error("simulated provider failure");
   return new Uint8Array([1,2,3]);
  });
  await expect(createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize
  })).rejects.toThrow("simulated provider failure");
  expect(synthesize).toHaveBeenCalledTimes(3);
  await expect(readFile(join(directory,"reviewer-manifest.json"),"utf8")).rejects.toMatchObject({code:"ENOENT"});
  await expect(readFile(join(directory,"mapping.private.json"),"utf8")).rejects.toMatchObject({code:"ENOENT"});
  const entries=await readdir(directory);
  expect(entries.length).toBeGreaterThan(0);
 });
 it("blocks a concurrent audition run before it can make provider requests",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  let releaseFirst!:()=>void;
  let announceFirst!:()=>void;
  const firstStarted=new Promise<void>(resolve=>{announceFirst=resolve;});
  const firstGate=new Promise<void>(resolve=>{releaseFirst=resolve;});
  const firstSynthesize=vi.fn(async()=>{announceFirst();await firstGate;return new Uint8Array([1,2,3]);});
  const firstRun=createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize:firstSynthesize
  });
  await firstStarted;
  const secondSynthesize=vi.fn(async()=>new Uint8Array([4,5,6]));
  await expect(createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize:secondSynthesize
  })).rejects.toThrow(/another audition run is already using this directory/i);
  expect(secondSynthesize).not.toHaveBeenCalled();
  releaseFirst();
  await expect(firstRun).resolves.toMatchObject({variantCount:8,sampleCount:56});
  await expect(readdir(directory)).resolves.not.toContain(".gabroo-audition.lock");
 });
 it("does not generate an empty sample",async()=>{
  directory=await mkdtemp(join(tmpdir(),"gabroo-audition-"));
  await expect(createGabrooGoogleTtsAuditionPack({
   apiKey:"server-only-test-key",
   outputDirectory:directory,
   synthesize:async()=>new Uint8Array()
  })).rejects.toThrow(/empty audio/i);
 });
});
