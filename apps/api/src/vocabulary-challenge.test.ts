import {describe,expect,it} from "vitest";
import {buildVocabularyChallengeHistory,buildVocabularyChallengeReport,type VocabularyChallengeHistoryRow,type VocabularyChallengeWordRow} from "./vocabulary-challenge.js";

const row=(overrides:Partial<VocabularyChallengeWordRow>={}):VocabularyChallengeWordRow=>({
  id:"word-1",source_term:"സന്തോഷം",target_term:"happiness",
  detected_use_count:2,mention_count:1,sentence_attempt_count:1,feedback_count:1,
  latest_meaning_fit:"appropriate",latest_grammar:"needs_work",latest_context_naturalness:"unclear",
  latest_feedback:"Try the past tense in this context.",
  last_used_at:"2026-12-04T10:00:00.000Z",
  ...overrides,
});

describe("buildVocabularyChallengeReport",()=>{
  it("summarizes selected words independently within one conversation",()=>{
    const report=buildVocabularyChallengeReport("conversation-1",[
      row(),
      row({id:"word-2",source_term:"beautiful",target_term:"സുന്ദരം",detected_use_count:1,mention_count:1,sentence_attempt_count:0,feedback_count:0,latest_meaning_fit:null,latest_grammar:null,latest_context_naturalness:null,latest_feedback:null,last_used_at:"2026-12-04T10:05:00.000Z"}),
    ]);
    expect(report.conversation_id).toBe("conversation-1");
    expect(report.used_word_count).toBe(2);
    expect(report.words[0].latest_dimensions.grammar).toBe("needs_work");
    expect(report.words[1].latest_feedback).toBeNull();
  });

  it("keeps words not yet detected visible without implying failure",()=>{
    const report=buildVocabularyChallengeReport("conversation-2",[
      row({detected_use_count:0,mention_count:0,sentence_attempt_count:0,feedback_count:0,latest_meaning_fit:null,latest_grammar:null,latest_context_naturalness:null,latest_feedback:null,last_used_at:null}),
    ]);
    expect(report.used_word_count).toBe(0);
    expect(report.words[0].status).toBe("not_yet_detected");
    expect(report.words[0].last_used_at).toBeNull();
    expect(report.interpretation).toContain("not proof");
  });

  it("clamps negative and non-finite counters to safe non-negative integers",()=>{
    const report=buildVocabularyChallengeReport("conversation-safe-counts",[
      row({
        detected_use_count:-3,
        mention_count:Number.POSITIVE_INFINITY,
        sentence_attempt_count:Number.NaN,
        feedback_count:-1,
      }),
    ]);
    expect(report.words[0]).toMatchObject({
      detected_use_count:0,
      mention_count:0,
      sentence_attempt_count:0,
      feedback_count:0,
      status:"not_yet_detected",
    });
  });

  it("normalizes database numeric counts and date values",()=>{
    const report=buildVocabularyChallengeReport("conversation-3",[
      row({detected_use_count:"3" as unknown as number,last_used_at:new Date("2026-12-04T10:00:00.000Z")}),
    ]);
    expect(report.words[0].detected_use_count).toBe(3);
    expect(report.words[0].status).toBe("used_in_conversation");
    expect(report.words[0].last_used_at).toBe("2026-12-04T10:00:00.000Z");
  });
});


describe("buildVocabularyChallengeHistory",()=>{
  const historyRow=(overrides:Partial<VocabularyChallengeHistoryRow>={}):VocabularyChallengeHistoryRow=>({
    conversation_id:"conversation-1",started_at:"2026-12-01T09:00:00.000Z",updated_at:"2026-12-01T09:30:00.000Z",
    vocabulary_item_id:"word-1",source_term:"സന്തോഷം",target_term:"happiness",
    detected_use_count:2,sentence_attempt_count:1,feedback_count:1,
    latest_meaning_fit:"appropriate",latest_grammar:"needs_work",latest_context_naturalness:"unclear",
    latest_feedback:"Try the past tense.",last_used_at:"2026-12-01T09:20:00.000Z",...overrides,
  });
  it("groups selected words by role-play and keeps selection distinct from detected use",()=>{
    const history=buildVocabularyChallengeHistory([
      historyRow(),
      historyRow({vocabulary_item_id:"word-2",source_term:"beautiful",target_term:"സുന്ദരം",detected_use_count:0,sentence_attempt_count:0,feedback_count:0,latest_meaning_fit:null,latest_grammar:null,latest_context_naturalness:null,latest_feedback:null,last_used_at:null}),
      historyRow({conversation_id:"conversation-2",started_at:new Date("2026-12-02T09:00:00.000Z"),updated_at:new Date("2026-12-02T09:30:00.000Z"),vocabulary_item_id:"word-3",detected_use_count:1,sentence_attempt_count:0,feedback_count:0,latest_meaning_fit:null,latest_grammar:null,latest_context_naturalness:null,latest_feedback:null,last_used_at:new Date("2026-12-02T09:10:00.000Z")}),
    ]);
    expect(history).toHaveLength(2);
    expect(history[0].conversation_id).toBe("conversation-1");
    expect(history[0].selected_word_count).toBe(2);
    expect(history[0].used_word_count).toBe(1);
    expect(history[0].words[1].status).toBe("not_yet_detected");
    expect(history[0].words[1].latest_feedback).toBeNull();
    expect(history[0].interpretation).toContain("not proof");
    expect(history[1].started_at).toBe("2026-12-02T09:00:00.000Z");
  });
  it("counts a selected word only once when duplicate history rows appear",()=>{
    const duplicate=historyRow();
    const history=buildVocabularyChallengeHistory([
      duplicate,
      {...duplicate,detected_use_count:99,sentence_attempt_count:99},
    ]);
    expect(history[0].selected_word_count).toBe(1);
    expect(history[0].words).toHaveLength(1);
    expect(history[0].words[0].detected_use_count).toBe(2);
  });
  it("normalizes malformed history counters without negative activity",()=>{
    const history=buildVocabularyChallengeHistory([
      historyRow({
        detected_use_count:-2,
        sentence_attempt_count:Number.POSITIVE_INFINITY,
        feedback_count:Number.NaN,
      }),
    ]);
    expect(history[0].words[0]).toMatchObject({
      detected_use_count:0,
      sentence_attempt_count:0,
      feedback_count:0,
      status:"not_yet_detected",
    });
    expect(history[0].used_word_count).toBe(0);
  });
  it("returns an empty history for learners without challenges",()=>{
    expect(buildVocabularyChallengeHistory([])).toEqual([]);
  });
});
