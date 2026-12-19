import test from "node:test";
import assert from "node:assert/strict";
import {
  assertState,
  canEarthAdvance,
  createCampaignState,
  createEarthAdvanceState,
  createPeriodState,
  createSuccessorState,
} from "../src/state.js";
import { transition } from "../src/engine.js";
import { legalActions } from "../src/moves.js";
import { stageComplete, stageProgress } from "../src/geology.js";
import { deserialize } from "../src/storage.js";

function playOne(state, roll) {
  const actions = legalActions(state);
  const action = state.notices.length
    ? { type: "ACK_NOTICE", id: state.notices[0].id }
    : state.phase === "origin"
      ? { type: "ORIGIN_CLICK" }
      : (actions[roll % actions.length] ?? { type: "PASS" });
  return transition(state, action);
}

for (const seed of [7, 19, 43]) {
  test(`Vida na Terra: Hadeano permite avançar ou continuar na semente ${seed}`, () => {
    let state = createCampaignState(seed, "earth");
    let rng = seed;
    assert.equal(canEarthAdvance(state), false);
    assert.equal(createEarthAdvanceState(state), state);
    // Check both voluntary exit and the former late climate crash.
    let continued = null;
    for (
      let command = 0;
      command < 400 && state.turn < 115 && !state.result;
      command++
    ) {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      state = playOne(state, rng);
      if (!continued && canEarthAdvance(state)) continued = state;
    }
    assert.ok(continued, "the tutorial unlocked progression");
    assert.deepEqual(stageProgress(continued).missing, []);
    assert.ok(continued.pieces.length);
    assert.equal(continued.result, null);
    assert.equal(state.severePopulationLatched, false);
    const restored = deserialize(JSON.stringify(continued));
    assert.equal(canEarthAdvance(restored), true);
    const next = createEarthAdvanceState(restored, seed + 1);
    assert.equal(next.geologicalStage, "eoarchean");
    assert.equal(next.result, null);
    assert.equal(next.cycle, 1);
    assert.equal(continued.geologicalStage, "hadean");
    assertState(next);
  });
}

test("Vida na Terra: manter o período é uma escolha mesmo após concluí-lo", () => {
  const state = createPeriodState("cambrian", 3, null, "earth");
  state.cycle = 9;
  state.historicalTraits.push("Percepção Espacial", "Carapaça");
  state.earthMilestones.cambrian = ["Percepção Espacial", "Carapaça"];
  assert.equal(stageComplete(state), true);
  const same = createSuccessorState(state, 4, { advance: false });
  assert.equal(same.geologicalStage, "cambrian");
  assert.equal(same.cycle, 10);
  assert.equal(canEarthAdvance(same), true);
  assert.deepEqual(same.earthMilestones, state.earthMilestones);
  assert.notEqual(same.earthMilestones, state.earthMilestones);
  assert.equal(createEarthAdvanceState(same, 5).geologicalStage, "ordovician");
  const chained = { ...same, chain: same.pieces[0].id };
  assert.equal(createEarthAdvanceState(chained), chained);
});

test("Vida na Terra: concluir o último período preserva o tabuleiro", () => {
  const state = createPeriodState("holocene", 8, null, "earth");
  state.cycle = 3;
  const required = [
    "Plantas Domesticadas",
    "Animais Domésticos",
    "Antropização",
  ];
  state.historicalTraits = [
    ...new Set([...state.historicalTraits, ...required]),
  ];
  state.earthMilestones.holocene = required;
  assert.equal(canEarthAdvance(state), true);
  const completed = createEarthAdvanceState(state, 9);
  assert.deepEqual(completed.pieces, state.pieces);
  assert.deepEqual(completed.board, state.board);
  assert.equal(completed.turn, state.turn);
  assert.equal(completed.result, state.result);
  assert.equal(canEarthAdvance(completed), false);
  assert.equal(
    deserialize(JSON.stringify(completed)).earthCampaignCompleted,
    true,
  );
  assert.equal(
    createSuccessorState(completed, 10, { advance: false })
      .earthCampaignCompleted,
    true,
  );
});

test("Vida na Terra: importação preserva crédito anterior sem inventar novos marcos", () => {
  const state = createPeriodState("cambrian", 22, null, "earth");
  const snapshot = structuredClone(state);
  delete snapshot.earthMilestones;
  const current = deserialize(JSON.stringify(snapshot));
  assert.ok(
    current.earthMilestones.cambrian.every((trait) =>
      state.historicalTraits.includes(trait),
    ),
  );
  assert.throws(
    () =>
      deserialize(
        JSON.stringify({
          ...state,
          earthMilestones: { cambrian: ["<inválida>"] },
        }),
      ),
    /Progresso de Vida na Terra inválido/,
  );
});
