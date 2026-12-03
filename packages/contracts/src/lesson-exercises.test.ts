import {describe,expect,it} from "vitest";
import {authoredExerciseSchema,evaluateAuthoredExercise} from "./lesson-exercises.js";

describe("authored exercise evaluation",()=>{
 const choice={type:"exercise",id:"greeting",instruction:"Choose the greeting",prompt:"Morning",response_type:"single_choice",options:[{id:"morning",label:"Good morning"},{id:"night",label:"Good night"}],correct_option_id:"morning",correct_feedback:"Exactly right.",incorrect_feedback:"Try the time-of-day clue."};
 it("validates choice answer keys against available options",()=>{
  expect(authoredExerciseSchema.safeParse(choice).success).toBe(true);
  expect(authoredExerciseSchema.safeParse({...choice,correct_option_id:"missing"}).success).toBe(false);
 });
 it("checks choice responses without returning the answer key",()=>{
  expect(evaluateAuthoredExercise(choice,"morning")).toEqual({correct:true,feedback:"Exactly right."});
  expect(evaluateAuthoredExercise({...choice,incorrect_feedback_category:"meaning"},"night")).toEqual({correct:false,feedback:"Try the time-of-day clue.",feedback_category:"meaning"});
  expect(evaluateAuthoredExercise(choice,"unknown")).toBeNull();
 });
 it("returns educator-authored feedback categories only for incorrect answers",()=>{
  const exercise={type:"exercise",id:"q1",instruction:"Translate",prompt:"Say hello",response_type:"text",accepted_answers:["Hello"],incorrect_feedback_category:"spelling"};
  expect(authoredExerciseSchema.safeParse(exercise).success).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"Hello")).toEqual({correct:true,feedback:"Good work. Your answer is correct."});
  expect(evaluateAuthoredExercise(exercise,"Helo")).toEqual({correct:false,feedback:"Not quite. Review the lesson and try again.",feedback_category:"spelling"});
  expect(authoredExerciseSchema.safeParse({...exercise,incorrect_feedback_category:"pronunciation"}).success).toBe(false);
 });
 it("normalises accepted text answers",()=>{
  const exercise={type:"exercise",id:"hello",instruction:"Translate",prompt:"Hello",response_type:"text",accepted_answers:["Hello","Hi there"]};
  expect(evaluateAuthoredExercise(exercise,"  HELLO  ")?.correct).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"  Hi   there  ")?.correct).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"\tＨＥＬＬＯ\u00a0")?.correct).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"  hello\n  ")?.correct).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"Goodbye")?.correct).toBe(false);
 });
 it("accepts harmless sentence-final punctuation without erasing meaningful internal punctuation",()=>{
  const exercise={type:"exercise",id:"hello",instruction:"Answer the prompt",prompt:"Say hello",response_type:"text",accepted_answers:["Hello","What's your name?"]};
  expect(evaluateAuthoredExercise(exercise,"  HELLO!!! ")?.correct).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"What's your name")?.correct).toBe(true);
  expect(evaluateAuthoredExercise({...exercise,accepted_answers:["Let's eat"]},"Lets eat")?.correct).toBe(false);
 });
 it("normalises equivalent apostrophe and dash typography without erasing meaningful punctuation",()=>{
  const exercise={type:"exercise",id:"punctuation",instruction:"Answer the prompt",prompt:"Use the phrase",response_type:"text",accepted_answers:["I'm ready","well-known"]};
  expect(evaluateAuthoredExercise(exercise,"I’m ready")?.correct).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"I＇m ready")?.correct).toBe(true);
  expect(evaluateAuthoredExercise(exercise,"well‑known")?.correct).toBe(true);
  expect(evaluateAuthoredExercise({...exercise,accepted_answers:["Let's eat"]},"Lets eat")?.correct).toBe(false);
 });
 it("rejects duplicate choice IDs and duplicate text aliases after normalisation",()=>{
  expect(authoredExerciseSchema.safeParse({...choice,options:[{id:"same",label:"Morning"},{id:"same",label:"Night"}],correct_option_id:"same"}).success).toBe(false);
  const duplicateAliases={type:"exercise",id:"aliases",instruction:"Translate",prompt:"Hello",response_type:"text",accepted_answers:["Hello","  HELLO!!! "]};
  expect(authoredExerciseSchema.safeParse(duplicateAliases).success).toBe(false);
 });
 it("rejects missing or malformed answer rubrics and unsafe runtime responses",()=>{
  expect(evaluateAuthoredExercise({type:"exercise",id:"q",response_type:"text"},"answer")).toBeNull();
  expect(evaluateAuthoredExercise(choice," ".repeat(3))).toBeNull();
  expect(evaluateAuthoredExercise(choice,null)).toBeNull();
  expect(evaluateAuthoredExercise(choice,42)).toBeNull();
  expect(evaluateAuthoredExercise(choice,"x".repeat(2001))).toBeNull();
 });
});
