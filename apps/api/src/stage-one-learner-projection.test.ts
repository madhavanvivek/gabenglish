import {describe,it,expect} from "vitest";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {stageOneSeedSchema,mapStageOneSeedItem} from "./stage-one-seed.js";
import {projectLearnerLessonContent} from "@gabenglish/contracts";

describe("Stage 1 learner projection answer-key boundary",()=>{
  it("removes authoring and answer-key fields from every learner-facing lesson projection",async()=>{
    const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
    const seed=stageOneSeedSchema.parse(raw);

    expect(seed.items).toHaveLength(37);
    for(const item of seed.items){
      const authored=mapStageOneSeedItem(item);
      expect(authored.authoring).toHaveProperty("quick_check_reference_answer");
      expect(authored.authoring).toHaveProperty("speaking_completion_evidence");

      const authoredQuickCheck=authored.blocks.find(block=>block.type==="text"&&block.heading==="Quick check");
      expect(authoredQuickCheck).toHaveProperty("reference_answer");

      const learner=projectLearnerLessonContent(authored);
      expect(learner,item.id+" must produce learner-safe content").not.toBeNull();
      expect(learner).not.toHaveProperty("authoring");

      const speakingBlock=learner!.blocks.find(block=>block.type==="speaking");
      expect(speakingBlock,item.id+" must retain its learner-facing Gabroo speaking task").toBeDefined();
      if(speakingBlock?.type==="speaking"){
        expect(speakingBlock.id).toBe(item.id.replace(/[^a-z0-9_-]/gi,"-")+"-speaking");
        expect(speakingBlock.instruction).toBe(item.body.speaking_prompt_ml);
        expect(speakingBlock.prompt).toBe(item.body.speaking_prompt);
        expect(speakingBlock.sentence_frame).toBe(item.body.speaking_sentence_frame);
        expect(speakingBlock).not.toHaveProperty("speaking_completion_evidence");
      }

      for(const block of learner!.blocks){
        if(block.type==="exercise"){
          expect(block,item.id+" exercise must not expose accepted answers").not.toHaveProperty("accepted_answers");
          expect(block,item.id+" exercise must not expose assessment domain metadata").not.toHaveProperty("stage_one_domain");
        }
        if(block.type==="text"&&block.heading==="Quick check"){
          expect(block,item.id+" quick-check text must not expose its reference answer").not.toHaveProperty("reference_answer");
        }
      }
    }
  });
});
