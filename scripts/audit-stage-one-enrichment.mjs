#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { summarizeEnrichmentOverlaps } from "./stage-one-enrichment-audit.mjs";

const directory = join(process.cwd(), "content", "editorial");
const files = (await readdir(directory))
  .filter(name => /^stage-one-enrichment-batch-\\d{2}\\.json$/.test(name))
  .sort();
const documents = [];

for (const fileName of files) {
  const document = JSON.parse(await readFile(join(directory, fileName), "utf8"));
  documents.push({ fileName, lessons: document.lessons });
}

const report = summarizeEnrichmentOverlaps(documents);
console.log(JSON.stringify(report, null, 2));
if (report.invalidEntryCount > 0) process.exitCode = 1;
