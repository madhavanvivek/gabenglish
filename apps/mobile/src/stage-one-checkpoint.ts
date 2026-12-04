export type StageOneCheckpointDomain = {
 number: string;
 title: string;
 description: string;
 evidence: string;
};

export const stageOneCheckpointDomains: readonly StageOneCheckpointDomain[] = [
 {number:"01",title:"Everyday vocabulary",description:"Understand and use familiar words for home, food, family, work, shopping and daily routines.",evidence:"Meaning in context and independent word use in a new example."},
 {number:"02",title:"Grammar and sentence patterns",description:"Use basic be-verbs, simple present and past, questions, negatives, articles and common prepositions.",evidence:"Constructing a clear sentence and choosing a suitable pattern in context."},
 {number:"03",title:"Listening comprehension",description:"Understand short, clearly spoken everyday English, including simple shop and café exchanges.",evidence:"Responses to reviewed audio questions. Reading a transcript alone does not count as listening evidence."},
 {number:"04",title:"Sentence construction",description:"Build useful sentences and short connected responses instead of relying only on memorised phrases.",evidence:"More than one independently constructed response across separate practice sessions."},
 {number:"05",title:"Guided conversation",description:"Answer familiar questions, ask for clarification and keep a short practical conversation going.",evidence:"Conversation samples reviewed for relevance, clarity and ability to respond. A transcript cannot verify pronunciation."},
];
