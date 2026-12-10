# Stage 1 batch 11 lesson proposals

**Status:** proposal only; not learner-importable.  
**Source:** `content/editorial/stage-one-enrichment-batch-11.json`  
**Current Stage 1 seed:** 32 lessons. These three IDs are not present in the seed.

This document translates the three unseeded enrichment entries into implementation-ready proposals. A separate draft authoring pack now contains complete lesson and paired listening-script drafts outside the learner seed and learner listening pack. Neither this document nor that authoring pack changes the production curriculum, review register, or approval status.

## 1. Ask about a course

- **Proposed ID:** `ml-en.stage1.ask-about-a-course`
- **Working title:** Ask about a course
- **Functional outcome:** A learner can enquire about a class, understand when it begins and how often it meets, and ask how to enrol.
- **Prerequisites to consider:** `ml-en.stage1.work-and-study`, `ml-en.stage1.simple-questions`, `ml-en.stage1.polite-requests`.
- **Why:** Learners reuse familiar question formation and polite requests in an education/enrolment context. This is a sensible consolidation lesson rather than a new grammar-heavy unit.
- **Listening-script proposal:** A learner calls or speaks to a course coordinator. Include course name, start date, two weekly class days, and an enrolment instruction. Avoid adding fees or seat availability unless the dialogue explicitly states them.
- **Listening checks:** (1) Which course is discussed? (2) When does it start? (3) On which days does it meet? (4) How can the learner enrol?
- **Language focus:** `I'm interested in ...`, `When does the course start?`, `How often does it meet?`, `How can I enrol?`, and the embedded-question contrast `Could you tell me when it starts?`
- **Editorial risk:** Teach direct versus embedded question word order without suggesting that one is always more polite or always correct. Accept enrol/enroll spelling variants.

## 2. Ask about an event

- **Proposed ID:** `ml-en.stage1.ask-about-an-event`
- **Working title:** Ask about an event
- **Functional outcome:** A learner can find an event's venue and start time and check ticket, entry-fee, or registration requirements.
- **Prerequisites to consider:** `ml-en.stage1.plans-and-invitations`, `ml-en.stage1.simple-questions`, `ml-en.stage1.permissions-and-availability`.
- **Why:** The lesson combines question forms with practical event planning and availability language.
- **Listening-script proposal:** Two people discuss a local public or community event. State one venue, one start time, and whether a ticket or advance registration is required. Make ticketing and registration facts explicit and internally consistent.
- **Listening checks:** (1) What is the event? (2) Where will it take place? (3) What time does it start? (4) Is a ticket or registration required?
- **Language focus:** `Where will it take place?`, `What time does it start?`, `Do I need a ticket?`, `Is there an entry fee?`, and `Do I need to register?`
- **Editorial risk:** Distinguish ticket, entry fee, and registration. A free event can still require registration; do not treat these as synonyms.

## 3. Explain a simple process

- **Proposed ID:** `ml-en.stage1.explain-a-simple-process`
- **Working title:** Explain a simple process
- **Functional outcome:** A learner can give a short, ordered set of everyday instructions using sequence markers and clear verbs.
- **Prerequisites to consider:** `ml-en.stage1.daily-routine`, `ml-en.stage1.work-and-study`, `ml-en.stage1.opinions-and-reasons`.
- **Why:** The lesson reuses familiar verbs and sequencing, while extending learners from describing routines to guiding another person.
- **Listening-script proposal:** One speaker explains a safe, familiar three-step task (for example, saving a document or preparing a simple drink). The other speaker asks one clarification question. Avoid electrical, medical, chemical, or other potentially hazardous instructions.
- **Listening checks:** (1) What is the task? (2) What is the first step? (3) What happens next? (4) What is the final step?
- **Language focus:** `First ...`, `Next/Then ...`, `Finally ...`; imperative/base verb instructions; optional `because` or a simple caution.
- **Editorial risk:** Accept both imperative instructions (`Press the button`) and natural subject-led alternatives (`You need to press the button`). Do not penalise `then` versus `next` when sequencing is clear.

## 4. Integration checklist

Before adding any proposal to the seed:

1. Review and approve the enrichment content with the required English educator, Kerala Malayalam editor, and learning designer.
2. Confirm final titles, learning objectives, beginner difficulty, skill tags, topic tags, age suitability, and accepted alternatives.
3. Verify that every prerequisite ID exists and that the proposed edges do not create a cycle.
4. Author one listening script per new lesson, then register it for Malayalam, English, listening-assessment, and audio QA review as applicable.
5. Add one lesson-review entry per new lesson and one listening-review entry per script.
6. Run curriculum validation, review-register validation, listening importer smoke tests, API tests, and mobile tests.
7. Keep all three lessons excluded from learner imports and playback until human editorial decisions and separate audio-release gates are complete.

## 5. Current disposition

No new lesson has been added to the 32-item seed, and no prerequisite edges have been committed. Three draft lesson records and three paired script drafts now exist in `content/editorial/stage-one-lessons-33-35-authoring-pack.json`; they remain outside the learner seed and learner listening pack. The scripts are text-only (`script_only`), not recorded or approved audio. No reviewer sign-off has been fabricated. Human editorial review remains required before any integration.
