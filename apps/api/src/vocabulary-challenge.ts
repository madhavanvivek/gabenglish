function safeCount(value: number): number {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

export type VocabularyChallengeWordRow = {
  id: string;
  source_term: string;
  target_term: string;
  detected_use_count: number;
  mention_count: number;
  sentence_attempt_count: number;
  feedback_count: number;
  latest_meaning_fit: "appropriate" | "needs_work" | "unclear" | null;
  latest_grammar: "appropriate" | "needs_work" | "unclear" | null;
  latest_context_naturalness: "appropriate" | "needs_work" | "unclear" | null;
  latest_feedback: string | null;
  last_used_at: Date | string | null;
};

export function buildVocabularyChallengeReport(conversationId: string, rows: VocabularyChallengeWordRow[]) {
  const words = rows.map(row => {
    const detectedUseCount = safeCount(row.detected_use_count);
    return {
      vocabulary_item_id: row.id,
      source_term: row.source_term,
      target_term: row.target_term,
      detected_use_count: detectedUseCount,
      mention_count: safeCount(row.mention_count),
      sentence_attempt_count: safeCount(row.sentence_attempt_count),
      feedback_count: safeCount(row.feedback_count),
      latest_feedback: row.latest_feedback,
      latest_dimensions: {
        meaning_fit: row.latest_meaning_fit,
        grammar: row.latest_grammar,
        context_naturalness: row.latest_context_naturalness,
      },
      last_used_at: row.last_used_at === null
        ? null
        : row.last_used_at instanceof Date
          ? row.last_used_at.toISOString()
          : new Date(row.last_used_at).toISOString(),
      status: detectedUseCount > 0 ? "used_in_conversation" as const : "not_yet_detected" as const,
    };
  });
  return {
    conversation_id: conversationId,
    words,
    used_word_count: words.filter(word => word.detected_use_count > 0).length,
    selected_word_count: words.length,
    interpretation: "Conversation-scoped detected word occurrences and Gabroo-generated notes. A detected occurrence is not proof of correct meaning, grammar, or mastery; feedback is not independently verified.",
  };
}


export type VocabularyChallengeHistoryRow = {
  conversation_id:string;
  started_at:Date|string;
  updated_at:Date|string;
  vocabulary_item_id:string;
  source_term:string;
  target_term:string;
  detected_use_count:number;
  sentence_attempt_count:number;
  feedback_count:number;
  latest_meaning_fit:"appropriate"|"needs_work"|"unclear"|null;
  latest_grammar:"appropriate"|"needs_work"|"unclear"|null;
  latest_context_naturalness:"appropriate"|"needs_work"|"unclear"|null;
  latest_feedback:string|null;
  last_used_at:Date|string|null;
};

function isoDate(value:Date|string):string{
  return value instanceof Date?value.toISOString():new Date(value).toISOString();
}

export function buildVocabularyChallengeHistory(rows:VocabularyChallengeHistoryRow[]){
  const sessions=new Map<string,{
    conversation_id:string;started_at:string;updated_at:string;
    words:Array<{
      vocabulary_item_id:string;source_term:string;target_term:string;
      detected_use_count:number;sentence_attempt_count:number;feedback_count:number;
      latest_dimensions:{meaning_fit:"appropriate"|"needs_work"|"unclear"|null;grammar:"appropriate"|"needs_work"|"unclear"|null;context_naturalness:"appropriate"|"needs_work"|"unclear"|null};
      latest_feedback:string|null;last_used_at:string|null;
      status:"used_in_conversation"|"not_yet_detected";
    }>;
  }>();
  const seenWords=new Map<string,Set<string>>();
  for(const row of rows){
    let session=sessions.get(row.conversation_id);
    if(!session){
      session={conversation_id:row.conversation_id,started_at:isoDate(row.started_at),updated_at:isoDate(row.updated_at),words:[]};
      sessions.set(row.conversation_id,session);
      seenWords.set(row.conversation_id,new Set<string>());
    }
    const seen=seenWords.get(row.conversation_id)!;
    if(seen.has(row.vocabulary_item_id))continue;
    seen.add(row.vocabulary_item_id);
    const detectedUseCount=safeCount(row.detected_use_count);
    session.words.push({
      vocabulary_item_id:row.vocabulary_item_id,source_term:row.source_term,target_term:row.target_term,
      detected_use_count:detectedUseCount,sentence_attempt_count:safeCount(row.sentence_attempt_count),
      feedback_count:safeCount(row.feedback_count),
      latest_dimensions:{meaning_fit:row.latest_meaning_fit,grammar:row.latest_grammar,context_naturalness:row.latest_context_naturalness},
      latest_feedback:row.latest_feedback,last_used_at:row.last_used_at===null?null:isoDate(row.last_used_at),
      status:detectedUseCount>0?"used_in_conversation":"not_yet_detected",
    });
  }
  return [...sessions.values()].map(session=>({
    ...session,selected_word_count:session.words.length,
    used_word_count:session.words.filter(word=>word.detected_use_count>0).length,
    interpretation:"Selected words and detected learner-message occurrences are activity records, not proof of correct use or mastery. Gabroo feedback is AI-generated and not independently verified.",
  }));
}
