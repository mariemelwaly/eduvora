#!/usr/bin/env node
/**
 * GROUNDING SELF-TEST (no network). Runs the real AI-analysis code path (prompts, JSON
 * normalization, repair round, grounding) with a SIMULATED model that returns Gemini-shaped JSON
 * mixing faithful content and deliberate errors, and checks exactly what survives.
 * This tests EDUVORA's validation — it says nothing about Gemini's own quality.
 *   node scripts/eval/grounding-selftest.mjs
 */
import "./ts-loader.mjs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { projectRoot, toUrl } from "./ts-loader.mjs";

const mod = (p) => import(toUrl(join(projectRoot, "src", p)));
const { extractPdfDocument } = await mod("lib/pdf/extract.ts");
const { runAnalysis } = await mod("lib/ai/analysisSpec.ts");
const { groundResult } = await mod("lib/grounding/validate.ts");
const pdf = async (name) => new Uint8Array(await readFile(join(projectRoot, "scripts/fixtures/eval", `${name}.pdf`)));

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failed++;
};

/* ------------------------------------------------- simulated model: kinematics */
const calls = [];
const q = (prompt, choices, answerIndex, quote) => ({ prompt, choices, answerIndex, quote, explanation: "See the course." });
const lesson = (conceptIndex, extra) => ({
  conceptIndex,
  bigIdea: "",
  activity: { kind: "cards", cards: [], links: [], problem: "", steps: [], result: "", situation: "", question: "", options: [] },
  keyPoints: [],
  explanation: "",
  evidence: [],
  quiz: [],
  ...extra,
});

const kinematics = async (system, user, schema, attachment) => {
  calls.push({ kind: schema.properties.chapters ? "outline" : schema.properties.quizzes ? "repair" : "lessons", user, attachment: Boolean(attachment) });
  if (schema.properties.chapters)
    return {
      chapters: [
        {
          title: "Describing Motion", fromPage: 1, toPage: 1,
          concepts: [
            { title: "Displacement", type: "definition", fromPage: 1, toPage: 1, summary: "Displacement is the change in position of an object, measured in metres (m).", quote: "Displacement is the change in position of an object, measured in metres (m)." },
            { title: "Average velocity", type: "definition", fromPage: 1, toPage: 1, summary: "Average velocity is the displacement divided by the time taken.", quote: "Average velocity is the displacement divided by the time taken:" },
            // INVENTED concept: nothing like it in the PDF.
            { title: "Speed of light", type: "definition", fromPage: 1, toPage: 1, summary: "Light travels at 300000 km/s in a vacuum.", quote: "Light travels at 300000 km/s in a vacuum." },
          ],
        },
        {
          // WRONG PAGES: free fall is on page 3, not page 1.
          title: "Free Fall", fromPage: 1, toPage: 1,
          concepts: [{ title: "Free fall", type: "definition", fromPage: 1, toPage: 1, summary: "An object in free fall moves only under the influence of gravity.", quote: "An object in free fall moves only under the influence of gravity." }],
        },
      ],
    };
  if (schema.properties.quizzes)
    return { quizzes: [{ conceptIndex: 0, quiz: [q("What is the acceleration of an object in free fall near the Earth's surface?", ["g ≈ 9.8 m/s²", "g ≈ 98 m/s²", "g ≈ 0.98 m/s²", "g ≈ 1 m/s²"], 0, "Near the Earth's surface its acceleration is g ≈ 9.8 m/s², directed downwards.")] }] };
  if (user.includes('title="Describing Motion"'))
    return {
      lessons: [
        lesson(0, {
          bigIdea: "Displacement is a change of position, with a direction.",
          keyPoints: [
            "Unlike distance, displacement has a direction.", // faithful
            "Displacement is measured in kilograms.", // WRONG UNIT
          ],
          explanation: "Displacement is the change in position of an object. It is measured in metres. Light travels at 300000 km/s.", // last sentence INVENTED
          evidence: ["Displacement is the change in position of an object, measured in metres (m).", "Unlike distance, displacement has a direction."],
          activity: { ...lesson(0).activity, kind: "cards", cards: [{ term: "Displacement", meaning: "The change in position of an object, measured in metres.", example: "" }] }, // faithful paraphrase
          quiz: [
            q("Which statement about displacement is correct?", ["Displacement is measured in metres (m).", "Displacement has a direction.", "Displacement is measured in seconds.", "Displacement has no unit."], 1, "Unlike distance, displacement has a direction."), // AMBIGUOUS: option 0 is also true
            q("In which unit is displacement measured?", ["metres (m)", "seconds (s)", "kilograms (kg)", "newtons (N)"], 0, "Displacement is the change in position of an object, measured in metres (m)."), // GOOD
          ],
        }),
        lesson(1, {
          bigIdea: "Average velocity is displacement divided by time.",
          activity: { ...lesson(1).activity, kind: "cards", cards: [{ term: "v̄ = Δx / Δt", meaning: "Average velocity is the displacement divided by the time taken.", example: "" }, { term: "v̄ = Δx × Δt", meaning: "Average velocity is v̄ = Δx × Δt.", example: "" }] }, // second card: WRONG FORMULA
          evidence: ["Average velocity is the displacement divided by the time taken:"],
          quiz: [q("How is average velocity calculated?", ["v̄ = Δx / Δt", "v̄ = Δx × Δt", "v̄ = Δt / Δx", "v̄ = Δx + Δt"], 0, "Average velocity is the displacement divided by the time taken: v̄ = Δx / Δt")],
        }),
        lesson(2, { bigIdea: "Light is fast.", quiz: [q("How fast is light?", ["300000 km/s", "3 km/s", "30 km/s", "3000 km/s"], 0, "Light travels at 300000 km/s in a vacuum.")] }),
      ],
    };
  return {
    lessons: [
      lesson(0, {
        bigIdea: "In free fall, only gravity acts on the object.",
        explanation: "Near the Earth's surface the acceleration is about 9.81 m/s².", // WRONG NUMBER (9.8 in the PDF)
        evidence: ["An object in free fall moves only under the influence of gravity."],
        // INVENTED worked example (not in the PDF)
        activity: { ...lesson(0).activity, kind: "cards", cards: [{ term: "Free fall", meaning: "A train travels at 20 m/s for 3 s and stops.", example: "" }] },
        quiz: [
          q("A stone is dropped from 20 m. How long does it take to fall?", ["about 2.0 s", "about 20 s", "about 0.2 s", "about 9.8 s"], 1, "For example, a stone dropped from a height of 20 m takes t = √(2 × 20 / 9.8) ≈ 2.0 s to reach the ground."), // WRONG ANSWER INDEX
        ],
      }),
    ],
  };
};

const doc3 = await extractPdfDocument((await pdf("d3-formulas-kinematics-en")).slice());
const input3 = { title: "Kinematics", language: "en", pages: doc3.pages.map((p) => p.text), document: doc3 };
const raw = await runAnalysis(input3, async () => {}, kinematics, "gemini", await pdf("d3-formulas-kinematics-en"));
const g = groundResult(raw, doc3, "en");
const R = g.result;
const find = (title) => {
  for (const [c, ch] of R.chapters.entries()) for (const [k, concept] of ch.concepts.entries()) if (concept.title === title) return { concept, lesson: R.lessons[c][k], status: g.verification[c][k] };
  return null;
};
const disp = find("Displacement");
const vel = find("Average velocity");
const light = find("Speed of light");
const fall = find("Free fall");

console.log("\nSimulated AI output for the kinematics PDF:");
check(light === null, "invented concept 'Speed of light' (title nowhere in the PDF) → removed");
check(!JSON.stringify(R.chapters).includes("300000") && !JSON.stringify(R.lessons.flat().map((l) => [l.bigIdea, l.keyPoints, l.explanation, l.activity, l.quiz])).includes("300000"), "…and none of its invented content (300000 km/s) reaches the learner");
check(fall?.concept.pages.from === 3, `wrong page range of 'Free fall' corrected (1 → ${fall?.concept.pages.from})`);
check(disp?.lesson.keyPoints.includes("Unlike distance, displacement has a direction."), "faithful key point kept");
check(!disp?.lesson.keyPoints.some((k) => k.includes("kilograms")), "wrong unit ('measured in kilograms') removed");
check(!disp?.lesson.explanation.includes("Light"), "invented explanation sentence removed");
check(disp?.lesson.explanation.includes("measured in metres"), "faithful explanation sentences kept");
check(disp?.lesson.activity?.cards?.length === 1, "faithful paraphrased card kept");
check(!disp?.lesson.quiz.some((x) => x.prompt.startsWith("Which statement about displacement")), "ambiguous question (two true options) removed");
check(disp?.lesson.quiz.some((x) => x.prompt.startsWith("In which unit")), "good question kept");
check(vel?.lesson.activity?.cards?.length === 1 && vel.lesson.activity.cards[0].term === "v̄ = Δx / Δt", "card with a wrong formula (v̄ = Δx × Δt) removed, correct formula kept");
check(vel?.lesson.quiz.length === 1, "formula question with verbatim evidence kept");
check(!fall?.lesson.explanation.includes("9.81"), "wrong number (9.81 instead of 9.8) removed");
check(fall?.lesson.activity === null, "invented example card removed (no activity left)");
check(!fall?.lesson.quiz.some((x) => x.prompt.startsWith("A stone is dropped")), "question with a wrong answer index removed");
check(calls.some((c) => c.kind === "repair" && c.user.includes("Free fall")), "repair round asked for new questions for 'Free fall', with the rejection reasons");
check(fall?.lesson.quiz.some((x) => x.prompt.includes("acceleration of an object in free fall")), "repaired question (verified) added");
check(!calls.some((c) => c.attachment), "no PDF attached when every page is plain text");
console.log(`  grounding summary: ${JSON.stringify(g.summary)}`);

/* -------------------------------------------- PDF attachment for pictures */
const doc2 = await extractPdfDocument((await pdf("d2-tables-economie-fr")).slice());
let attached = false;
let pageNote = false;
await runAnalysis(
  { title: "Économie", language: "fr", pages: doc2.pages.map((p) => p.text), document: doc2 },
  async () => {},
  async (system, user, schema, attachment) => {
    if (schema.properties.chapters) {
      attached = Boolean(attachment?.pdf?.length);
      pageNote = /<page number="3" note="contains 1 picture/.test(user);
      return { chapters: [] };
    }
    return { lessons: [] };
  },
  "gemini",
  await pdf("d2-tables-economie-fr"),
).catch(() => {});
console.log("\nPictures:");
check(attached, "a PDF with a picture is sent to the model as a document");
check(pageNote, "the picture's page is flagged in the text sent to the model");

console.log(failed ? `\n${failed} check(s) failed` : "\nAll grounding self-test checks passed");
process.exit(failed ? 1 : 0);
