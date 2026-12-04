import {describe,it,expect} from "vitest";
import {formatVocabularyUsageContext} from "./vocabulary-usage-context";

describe("formatVocabularyUsageContext",()=>{
 it("shows no use without evidence",()=>expect(formatVocabularyUsageContext(0,0)).toBe("Not yet used in a Gabroo chat"));
 it("distinguishes repeated use within one conversation",()=>expect(formatVocabularyUsageContext(3,1)).toBe("Used 3 times in 1 chat"));
 it("highlights use across different conversations",()=>expect(formatVocabularyUsageContext(5,3)).toBe("Used 5 times across 3 chats"));
 it("handles singular use",()=>expect(formatVocabularyUsageContext(1,1)).toBe("Used 1 time in 1 chat"));
 it("clamps malformed and negative counters",()=>expect(formatVocabularyUsageContext(Number.NaN,-4)).toBe("Not yet used in a Gabroo chat"));
});
