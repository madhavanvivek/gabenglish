export function formatVocabularyUsageContext(useCount:number|undefined,contextCount:number|undefined):string {
 const uses=Number.isFinite(useCount)?Math.max(0,Math.floor(useCount??0)):0;
 const contexts=Number.isFinite(contextCount)?Math.max(0,Math.floor(contextCount??0)):0;
 if(uses===0||contexts===0)return "Not yet used in a Gabroo chat";
 if(contexts===1)return "Used "+uses+" time"+(uses===1?"":"s")+" in 1 chat";
 return "Used "+uses+" time"+(uses===1?"":"s")+" across "+contexts+" chats";
}
