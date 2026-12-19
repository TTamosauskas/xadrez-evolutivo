import assert from "node:assert/strict";
import test from "node:test";
import { createPeriodState, clone } from "../src/state.js";
import {
  earthUsageInstruction,
  recordEarthUsage,
  stageComplete,
  stageProgress,
} from "../src/geology.js";
import { hostileHazardKills, transition } from "../src/engine.js";
import { fixture } from "./helpers.js";

test("Earth separates Carapaça discovery from using its protection", () => {
  const state = createPeriodState("cambrian", 42, null, "earth");
  state.cycle = 2;
  state.historicalTraits = [...new Set([
    ...state.historicalTraits,
    "Percepção Espacial",
    "Carapaça",
  ])];
  assert.equal(stageComplete(state), false);
  assert.deepEqual(stageProgress(state).usagePending, [
    { trait: "Carapaça", instruction: earthUsageInstruction("Carapaça") },
  ]);
  const piece = state.pieces.find((p) => p.traits.includes("Carapaça")) ??
    { ...state.pieces[0], traits: ["Carapaça"] };
  hostileHazardKills(state, piece, true);
  assert.equal(stageComplete(state), true);
  assert.deepEqual(stageProgress(clone(state)).usagePending, []);
  assert.equal(recordEarthUsage(state, "Carapaça"), false);
  assert.equal(recordEarthUsage(state, "Lactação"), false);
});

test("Alternatives keep their discovery-based requirements unchanged", () => {
  const state = createPeriodState("cambrian", 42, null, "alternative");
  state.cycle = 2;
  state.historicalTraits = [...new Set([
    ...state.historicalTraits,
    "Percepção Espacial",
    "Carapaça",
  ])];
  assert.equal(recordEarthUsage(state, "Carapaça"), false);
  assert.equal(stageComplete(state), true);
});

test("a valid nitrogen-fixation command records the realized milestone atomically", () => {
  const s = fixture([
    { owner: "blue", r: 4, c: 4, traits: ["Fixação de Nitrogênio"] },
    { owner: "amber", r: 0, c: 0 },
  ]);
  s.scenario = "earth";
  s.geologicalStage = "mesoarchean";
  s.cycle = 2;
  s.totalCycles = 2;
  s.historicalTraits = [...new Set([
    ...s.historicalTraits, "Reparo Celular", "Fixação de Nitrogênio",
  ])];
  assert.equal(stageComplete(s), false);
  const next = transition(s, {
    type: "FIX_NITROGEN", id: s.pieces[0].id, r: 3, c: 4,
  });
  assert.equal(stageComplete(s), false);
  assert.equal(stageComplete(next), true);
  assert.deepEqual(next.earthMilestones.mesoarchean, ["Fixação de Nitrogênio"]);
});
