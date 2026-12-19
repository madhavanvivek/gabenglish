#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { summarizeEnrichmentOverlaps } from "./stage-one-enrichment-audit.mjs";

const directory = join(process.cwd(), "content", "editorial");
const files = (await readdir(directory))
  .filter(name => {
    const prefix = "stage-one-enrichment-batch-";
    const stem = name.slice(prefix.length, -" .json".trim().length);
    return name.startsWith(prefix) && name.endsWith(".json")
      && stem.length === 2 && [...stem].every(char => char >= "0" && char <= "9");
  })
  .sort();
const documents = [];

for (const fileName of files) {
  try {
    const document = JSON.parse(await readFile(join(directory, fileName), "utf8"));
    documents.push({ fileName, lessons: document?.lessons });
  } catch (error) {
    documents.push({
      fileName,
      lessons: null,
      parseError: error instanceof Error ? error.message : String(error),
    });
  }
}

const report = summarizeEnrichmentOverlaps(documents);
console.log(JSON.stringify(report, null, 2));
if (report.invalidEntryCount > 0) process.exitCode = 1;
