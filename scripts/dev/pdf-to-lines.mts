// Run the app's own PDF extraction (pdfjs → src/transcript/layout.ts) on a PDF
// in node and print the text lines as a JSON array — the exact input the
// external-transcript parser sees in the browser. The output is verbatim
// text: a real transcript is read with it only inside a FERPA-approved tool,
// its output kept in a scratch folder outside the repo and never committed
// (CLAUDE.md, DGS 2026-12-04); anywhere else use
// scripts/diagnose-transcript.mjs, which prints shapes only. The pdfjs loop itself lives in
// scripts/dev/pdf-lines-node.mts, shared with the replay and the diagnoser.
//   node --experimental-strip-types scripts/dev/pdf-to-lines.mts sample.pdf > lines.json
import { pdfToLinesNode } from './pdf-lines-node.mts';

const file = process.argv[2];
if (!file) { console.error('usage: pdf-to-lines.mts <sample.pdf>'); process.exit(2); }
console.log(JSON.stringify(await pdfToLinesNode(file), null, 1));
