import { has, canPhotosynthesize, purePredatoryBranch, inside, square, other, OWNERS, coord, distance, TRAITS, PIECES, functionalSizeClass } from "./constants.js";
import {
  applyEnergyDelta,
  canSpendEnergy,
  energyCapacity,
  HADEAN_FERTILE_ENERGY_GAIN,
  energyValue,
  movementEnergyCost,
  reproductionEnergyCost,
  restoreEnergy,
  spendEnergy,
  normalizeEnergy,
} from "./energy.js";
import {
  activateOrigin,
  clone,
  at,
  eggAt,
  plantSeedAt,
  fragmentAt,
  barrierAt,
  terrain,
  round,
  random,
  pick,
  shuffle,
  log,
  notice,
  emitPassiveEffect,
  assertState,
  fertilityPaused,
  consumeFertileTerrain,
  restoreAquaticFertility,
  photosynthesisDelayTurns,
  photosynthesisHasSpace,
  naturalDeathChance,
  naturalAgeProfile,
  pieceAge,
  juvenile,
  ECOLOGICAL_DOMAIN_STALEMATE_ROUNDS,
  ECOLOGICAL_DOMAIN_LOW_PRESSURE_ROUNDS,
  ecologicalDomainBlocked,
  organicResidueAt,
  carcassAt,
  lethalHazardAt,
  organicResidueHazardousTo,
  inkCloudAt,
  allelopathySourceAt,
  mineralRemnantAt,
  stomataOpen,
  releaseEukaryoteBuffers,
  hadeanCentralCell,
  hadeanOuterCell,
  hadeanPlayableCell,
  recordDemographicDelta,
  eoarcheanOpeningBranchesPending,
} from "./state.js";
import {
  movesFor,
  partnersFor,
  aggressivePartnersFor,
  parthenogenesisAvailable,
  sexualReproductionResource,
  legalActions,
  canWaitForRest,
  canWaitForBirth,
  dormant,
  hibernating,
  estivating,
  estivationAvailable,
  adjacentAlliesCount,
  intoxicationResting,
  parasitismEncapsulated,
  manipulationTargets,
  constructionTargets,
  nicheConstructionTargets,
  nursingTargets,
  eggPlacementTargets,
  domesticPlacementTargets,
  socialDefenseTargets,
  radialSymmetryEscapeCells,
  radialRepositionTargets,
  serotoninRepositionTargets,
  ovoviviparousPlacementTargets,
  canParasitize,
  canParasitizeSelf,
  parasitismTargets,
  biologicalProjectileTargets,
  electricDischargeTargets,
  feedingReachTargets,
  extendedCaptureTargets,
  rhizomeTargets,
  hematophagyTargets,
  broodParasitismTargets,
  canRejectBroodParasite,
  detoxificationAvailable,
  chemosynthesisAvailable,
  nitrogenFixationTargets,
  pheromoneTargets,
  bioluminescentLureTargets,
  sexualMimicryBridge,
  monocarpismStoreAvailable,
  monocarpismBloomAvailable,
  NITROGEN_FIXATION_COOLDOWN_ROUNDS,
  PHEROMONE_COOLDOWN_ROUNDS,
  BIOLUMINESCENT_LURE_COOLDOWN_ROUNDS,
  TENTACLE_COOLDOWN_ROUNDS,
  CHROMATIC_COOLDOWN_ROUNDS,
  radulaTargets,
  byssusTargets,
  tentacleTargets,
  chromaticCrypsisAvailable,
} from "./moves.js";
import {
  reproduce,
  metabolicReproductionCooldown,
  harvest,
  scatterSeeds,
  tickReproduction,
  placePendingAmnioticEgg,
  placePendingDomesticChild,
  placeOvoviviparousEgg,
  consumeReproductionResource,
  resolveSemelparityDeath,
  bud,
  rhizome,
  fragmentOnCapture,
  releaseMarsupialPouch,
  consumeCollectorSeed,
  releaseCarriedPlantSeeds,
  monocarpicBloom,
} from "./reproduction.js";
import {
  checkPopulation,
  tickDiseases,
  infect,
  infectByIngestion,
  leaveBacterialTrail,
  exposePathogenCell,
  exposeFecalResidue,
  fecalPathogenDiseaseIdsForHost,
} from "./disease.js";
import {
  aquaticFertilityRegime,
  conwayUnlocked,
  recordEarthUsage,
  currentGeologicalStage,
  stageComplete,
} from "./geology.js";
import { cloneGenome } from "./genetics.js";
import {
  attemptHorizontalTransfer,
  canBud,
  canPupate,
  canUseBasalFertility,
  canUseFertileResource,
  biofilmResource,
  markBiofilmResourceUsed,
  monogamySurvivalBonus,
  bioluminescentPartner,
  paedogenesisReady,
  parentalCareProtects,
  predatoryReproductionAvailable,
  predatoryVivificationAvailable,
  trophicSpecializationMatches,
  functionallySessile,
} from "./reproduction-traits.js";
import {
  consumeOrganicResidue,
  hasOrganicResidue,
  consumeCarcass,
  markCarcass,
  markOrganicResidue,
  beginPredationFeedingSite,
  finalizePredationFeedingSite,
  settlePredationFeedingSites,
  advanceConway,
  advanceHostileCorrosion,
  severeEventActive,
  tickSevereEventTurn,
  tickEnvironment,
  checkPopulationClimate,
  offensiveActionCount,
} from "./environment.js";

function grantPredationVivification(
  state,
  attacker,
  victim,
  { force = false } = {},
) {
  if (!force && !predatoryVivificationAvailable(attacker, victim)) return false;
  const fresh = !attacker.predationEnergy;
  attacker.predationEnergy = true;
  if (trophicSpecializationMatches(attacker, victim))
    attacker.predationEnergyEfficient = true;
  beginPredationFeedingSite(state, attacker, square(attacker.r, attacker.c));
  if (fresh) {
    log(
      state,
      `${OWNERS[attacker.owner]}: 🟩 Predação tornou o local de alimentação fértil para uma reprodução.`,
    );
    if (!state.seen.includes("tutorial-predation-fertility")) {
      state.seen.push("tutorial-predation-fertility");
      emitPassiveEffect(
        state,
        "Predação",
        "Predação fertilizou a casa",
        {
          pieceId: attacker.id,
          outcome: "tutorial-predation-fertility",
          theme: "tutorial-tooltip",
          targetR: attacker.r,
          targetC: attacker.c,
        },
      );
    }
  }
  return true;
}

function consumePredationVivification(state, piece) {
  if (!piece?.predationEnergy) return false;
  return finalizePredationFeedingSite(state, piece.id);
}
function applyCnidocyteRetaliation(state, attacker, victim) {
  if (
    !attacker ||
    !victim ||
    attacker.owner === victim.owner ||
    !has(victim, "Cnidócitos") ||
    distance(attacker, victim) !== 1 ||
    !state.pieces.some((piece) => piece.id === attacker.id)
  )
    return false;

  applyEnergyDelta(attacker, -1, state.turn);
  const toxic = has(victim, "Toxicidade"),
    venomous = has(victim, "Veneno");
  if (toxic) {
    const currentRound = round(state);
    attacker.intoxicationRestThroughRound = Math.max(
      attacker.intoxicationRestThroughRound ?? -1,
      currentRound + 1,
    );
  }
  if (venomous) {
    attacker.venom = {
      remaining: Math.min(attacker.venom?.remaining ?? 2, 2),
      infectedTurn: state.turn,
      source: "Veneno",
    };
  }

  const text = venomous
    ? "💥 Cnidócitos inocularam Veneno: −1 Energia, intoxicação e morte em 2 turnos próprios."
    : toxic
      ? "💥 Cnidócitos descarregaram Toxicidade: −1 Energia e intoxicação por 1 turno próprio."
      : "💥 Cnidócitos atingiram o agressor: −1 Energia.";
  log(state, OWNERS[victim.owner] + ": " + text);
  emitPassiveEffect(state, "Cnidócitos", text, {
    pieceId: victim.id,
    outcome: venomous
      ? "venomous-cnidocyte-retaliation"
      : toxic
        ? "toxic-cnidocyte-retaliation"
        : "cnidocyte-retaliation",
    value: 1,
  });
  return true;
}

function applyChemicalCaptureDefense(state, dead, attacker) {
  if (!attacker || attacker.owner === dead.owner) return;
  if (has(dead, "Veneno")) {
    attacker.venom = {
      remaining: 2,
      infectedTurn: state.turn,
      source: "Veneno",
    };
    return;
  }
  if (
    has(dead, "Toxicidade") &&
    distance(attacker, dead) === 1
  ) {
    const currentRound = round(state);
    attacker.intoxicationRestThroughRound = Math.max(
      attacker.intoxicationRestThroughRound ?? -1,
      currentRound + 1,
    );
    applyEnergyDelta(attacker, -1, state.turn);
    log(
      state,
      `${OWNERS[dead.owner]}: 😵‍💫 Toxicidade intoxicou o agressor por um turno próprio.`,
    );
    emitPassiveEffect(
      state,
      "Toxicidade",
      "😵‍💫 Toxicidade: agressor intoxicado por 1 turno.",
      {
        pieceId: dead.id,
        outcome: "intoxicated-attacker",
        value: 1,
      },
    );
  }
}

function leaveMineralRemnant(state, dead) {
  if (!has(dead, "Biomineralização")) return false;
  const cell = square(dead.r, dead.c),
    expiresRound = round(state) + 3,
    existing = (state.mineralRemnants ?? []).find(
      (entry) => entry.cell === cell,
    );
  state.mineralRemnants ??= [];
  if (existing) existing.expiresRound = expiresRound;
  else state.mineralRemnants.push({ cell, expiresRound });
  log(
    state,
    `${OWNERS[dead.owner]}: 🪨 Biomineralização deixou um remanescente mineral em ${coord(dead.r, dead.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Biomineralização",
    `🪨 Biomineralização deixou um remanescente mineral em ${coord(dead.r, dead.c)}.`,
    {
      pieceId: dead.id,
      outcome: "left-mineral-remnant",
      value: 3,
    },
  );
  return true;
}

function tanatosisEligible(state, dead, attacker, options = {}) {
  return (
    !!attacker &&
    attacker.owner !== dead.owner &&
    has(dead, "Tanatose") &&
    !options.suppressTanatosis &&
    !intoxicationResting(state, dead) &&
    !has(attacker, "Necrófago")
  );
}

export function context(state) {
  const ctx = {
    state,
    reserved: new Set(),
    kill(id, reason, attacker = null, force = false, options = {}) {
      const dead = state.pieces.find((p) => p.id === id);
      if (!dead) return false;
      if (
        attacker &&
        attacker.owner !== dead.owner &&
        hibernating(state, dead)
      ) {
        emitPassiveEffect(
          state,
          "Hibernação",
          "🧸 O hibernáculo manteve a criatura fora do alcance da captura.",
          { pieceId: dead.id, outcome: "capture-blocked-by-hibernation" },
        );
        return false;
      }
      if (
        !force &&
        !attacker &&
        has(dead, "Cnidário") &&
        has(dead, "Regeneração") &&
        !dead.regenerationUsed
      ) {
        dead.regenerationUsed = true;
        dead.regenerationRestThroughRound = round(state) + 1;
        if (["Veneno", "Peçonha"].includes(reason)) delete dead.venom;
        log(
          state,
          `${OWNERS[dead.owner]}: ♻️ Regeneração evitou a morte por ${reason}.`,
        );
        emitPassiveEffect(
          state,
          "Regeneração",
          "♻️ Regeneração evitou a morte.",
          { pieceId: dead.id, outcome: "prevented-death" },
        );
        return false;
      }
      const bonded = dead.pairedWithId
        ? state.pieces.find((piece) => piece.id === dead.pairedWithId)
        : null;
      if (
        attacker &&
        attacker.owner !== dead.owner &&
        has(dead, "Tanatose") &&
        has(attacker, "Necrófago") &&
        !options.suppressTanatosis
      )
        emitPassiveEffect(
          state,
          "Necrófago",
          "🐺 Necrófago neutralizou ⚰️ Tanatose.",
          { pieceId: attacker.id, outcome: "neutralized-thanatosis" },
        );
      if (tanatosisEligible(state, dead, attacker, options)) {
        releaseCarriedPlantSeeds(state, dead);
        const stored = clone(dead),
          cell = square(dead.r, dead.c);
        state.pieces = state.pieces.filter((piece) => piece.id !== id);
        if (state.chain === id) clearLocomotionChain(state);
        if (state.neurofocus === id) state.neurofocus = null;
        if (state.neurodivergenceAction?.id === id)
          state.neurodivergenceAction = null;
        applyChemicalCaptureDefense(state, dead, attacker);
        state.thanatosis.push({
          piece: stored,
          cell,
          captorId: attacker.id,
        });
        log(
          state,
          `${OWNERS[dead.owner]}: ⚰️ Tanatose retirou temporariamente a criatura de ${coord(dead.r, dead.c)}.`,
        );
        emitPassiveEffect(
          state,
          "Tanatose",
          "⚰️ Tanatose: a criatura aparentou morrer.",
          { pieceId: dead.id, outcome: "entered-thanatosis" },
        );
        return true;
      }
      if (!options.consumed) releaseCarriedPlantSeeds(state, dead);
      leaveMineralRemnant(state, dead);
      state.pieces = state.pieces.filter((p) => p.id !== id);
      if (bonded?.pairedWithId === dead.id) bonded.pairedWithId = null;
      if (state.chain === id) state.chain = null;
      if (state.neurofocus === id) state.neurofocus = null;
      if (state.neurodivergenceAction?.id === id)
        state.neurodivergenceAction = null;
      state.chainTrait = null;
      if (options.consumed) {
        log(state, `${OWNERS[dead.owner]} perderam uma peça por ${reason}.`);
        return true;
      }
      if (attacker) {
        applyChemicalCaptureDefense(state, dead, attacker);
        const disease = state.diseases.find(
          (d) => d.id === dead.infection?.disease,
        );
        if (disease) infectByIngestion(state, attacker, disease);
      }
      if (dead.marsupialPouch?.length)
        releaseMarsupialPouch(ctx, dead, true);
      if (attacker && has(dead, "Fragmentação"))
        fragmentOnCapture(ctx, dead);
      if (has(dead, "Ooteca") && dead.oothecaPrimed)
        reproduce(ctx, dead, null, "Ooteca", {
          immediateDevelopment: true,
          ignoreReadiness: true,
          ignoreSuccessPressure: true,
          resourceKind: "stored",
        });
      scatterSeeds(state, dead);
      state.lastDeathPiece = clone(dead);
      log(state, `${OWNERS[dead.owner]} perderam uma peça por ${reason}.`);
      return true;
    },
  };
  return ctx;
}

export function applyNaturalDeaths(ctx) {
  const state = ctx.state;
  let deaths = 0;
  for (const piece of [...state.pieces]) {
    const age = pieceAge(state, piece),
      profile = naturalAgeProfile(piece);

    if (has(piece, "Imortalidade Biológica")) {
      if (
        age >= profile.maximum &&
        !piece.biologicalImmortalityTriggered
      ) {
        piece.biologicalImmortalityTriggered = true;
        emitPassiveEffect(
          state,
          "Imortalidade Biológica",
          "🪼 Imortalidade Biológica anulou a morte natural.",
          { pieceId: piece.id, outcome: "prevented-natural-death" },
        );
        log(
          state,
          `${OWNERS[piece.owner]}: 🪼 Imortalidade Biológica anulou a morte natural por idade.`,
        );
      }
      continue;
    }

    const chance = naturalDeathChance(state, piece);
    if (!chance) continue;
    const roll = random(state),
      baseChance = has(piece, "Longevidade")
        ? Math.min(1, chance * 2)
        : chance;
    if (roll >= chance) {
      if (has(piece, "Longevidade") && roll < baseChance) {
        emitPassiveEffect(
          state,
          "Longevidade",
          "🦜 Longevidade evitou uma morte natural.",
          { pieceId: piece.id, outcome: "prevented-natural-death" },
        );
        log(
          state,
          `${OWNERS[piece.owner]}: 🦜 Longevidade reduziu o risco de morte natural.`,
        );
      }
      continue;
    }
    if (
      ctx.kill(
        piece.id,
        `morte natural aos ${age} rodada(s) de vida`,
        null,
        true,
      )
    )
      deaths++;
  }
  return deaths;
}

function finishGame(
  state,
  winner,
  reason,
  extinctionFounder = null,
  victoryType = null,
) {
  state.result = extinctionFounder
    ? { winner, reason, extinctionFounder: clone(extinctionFounder) }
    : { winner, reason };
  if (victoryType) state.result.victoryType = victoryType;
  delete state.lastDeathPiece;
  state.phase = "over";
  clearLocomotionChain(state);
  state.partner = null;
  state.manipulation = null;
  state.building = null;
  state.eggPlacement = null;
  state.domesticPlacement = null;
  state.socialDefense = null;
  state.radialReposition = null;
  state.serotoninReposition = null;
  log(state, reason);
}
function markHadeanTutorialStep(state, step) {
  if (
    state.geologicalStage !== "hadean" ||
    !state.hadeanTutorial ||
    state.hadeanTutorial[step]
  )
    return;
  state.hadeanTutorial[step] = true;
  const labels = {
    divided: "Divisão",
    captured: "Captura",
  };
  log(state, "🌋 Tutorial Hadeano: " + labels[step] + " concluído.");
}
function extinction(state) {
  if (state.result) return true;
  if (
    state.pieces.some((piece) =>
      Number.isInteger(piece.lethalDeathRound),
    )
  )
    return false;
  const biologicallyOwnedBy = (piece, owner) =>
      piece.owner === owner ||
      piece.parasitoidism?.originalOwner === owner,
    blue =
      state.pieces.some((p) => biologicallyOwnedBy(p, "blue")) ||
      state.thanatosis.some((entry) => entry.piece.owner === "blue"),
    amber =
      state.pieces.some((p) => biologicallyOwnedBy(p, "amber")) ||
      state.thanatosis.some((entry) => entry.piece.owner === "amber");
  if (!blue || !amber) {
    const simultaneous = !blue && !amber,
      extinctionFounder = simultaneous ? state.lastDeathPiece ?? null : null,
      winner = blue
        ? "blue"
        : amber
          ? "amber"
          : extinctionFounder?.owner ?? null;
    finishGame(
      state,
      winner,
      "Extinção total.",
      extinctionFounder,
      "extinction",
    );
    return true;
  }
  return false;
}
function ecologicalDomainPopulation(state) {
  const count = (owner) => {
    const pieces = state.pieces.filter((piece) => piece.owner === owner);
    return pieces.length && pieces.every((piece) => hibernating(state, piece))
      ? 0
      : pieces.length;
  };
  return { blue: count("blue"), amber: count("amber") };
}

function ecologicalDomainFertileOccupation(state) {
  const count = (owner) => {
    const pieces = state.pieces.filter((piece) => piece.owner === owner);
    if (pieces.length && pieces.every((piece) => hibernating(state, piece)))
      return 0;
    return pieces.filter(
      (piece) => terrain(state, piece.r, piece.c) === "fertile",
    ).length;
  };
  return { blue: count("blue"), amber: count("amber") };
}

function finishEcologicalDomain(state, trigger) {
  const population = ecologicalDomainPopulation(state),
    fertile = ecologicalDomainFertileOccupation(state),
    populationWinner =
      population.blue > population.amber
        ? "blue"
        : population.amber > population.blue
          ? "amber"
          : null,
    fertileWinner =
      fertile.blue > fertile.amber
        ? "blue"
        : fertile.amber > fertile.blue
          ? "amber"
          : null,
    winner = populationWinner ?? fertileWinner,
    score = `${population.blue} × ${population.amber}`;

  if (winner)
    finishGame(
      state,
      winner,
      populationWinner
        ? `Domínio Ecológico: ${OWNERS[winner]} venceram por maior população (${score}) após ${trigger}.`
        : `Domínio Ecológico: ${OWNERS[winner]} venceram após ${trigger}.`,
      null,
      "ecological-domain",
    );
  else
    finishGame(
      state,
      null,
      `Domínio Ecológico: empate após ${trigger}.`,
      null,
      "ecological-domain",
    );
  return true;
}

function hadeanPlayableAreaOccupied(state) {
  if (state.geologicalStage !== "hadean") return true;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++)
      if (hadeanPlayableCell(r, c) && !at(state, r, c)) return false;
  return true;
}

function passiveProgressPending(state) {
  const now = round(state);
  if (eoarcheanOpeningBranchesPending(state)) return true;
  if ((state.hadeanEnvironment?.pendingFertility?.length ?? 0) > 0)
    return true;

  if ((state.eggs ?? []).length || (state.fragments ?? []).length) return true;
  if (
    (state.plantSeeds ?? []).some(
      (seed) =>
        Number.isInteger(seed.transport?.releaseRound) ||
        (seed.age ?? 0) < 3 ||
        (seed.sprouting && Number.isInteger(seed.sproutReadyRound)),
    )
  )
    return true;

  return state.pieces.some(
    (piece) =>
      Number.isInteger(piece.chemosynthesisReadyTurn) ||
      Number.isInteger(piece.photosynthesisReadyTurn) ||
      Number.isInteger(piece.extremophyteSinceRound) ||
      juvenile(state, piece) ||
      hibernating(state, piece) ||
      (Number.isInteger(piece.pupaUntilRound) && piece.pupaUntilRound > now) ||
      (Number.isInteger(piece.neurodivergenceRestThroughRound) &&
        piece.neurodivergenceRestThroughRound >= now) ||
      (Number.isInteger(piece.intoxicationRestThroughRound) &&
        piece.intoxicationRestThroughRound >= now) ||
      (piece.pregnancies ?? []).some((entry) =>
        Number.isInteger(entry.dueRound),
      ) ||
      (piece.marsupialPouch ?? []).some((entry) =>
        Number.isInteger(entry.releaseRound),
      ),
  );
}

export function resolveEcologicalDomain(state) {
  if (state.result || state.phase !== "move") return false;

  if (state.geologicalStage === "hadean") {
    if (!hadeanPlayableAreaOccupied(state)) return false;
    if (
      state.pieces.some((piece) =>
        Number.isInteger(piece.lethalDeathRound),
      )
    )
      return false;
    return finishEcologicalDomain(
      state,
      "ocupação total das 16 casas jogáveis do núcleo 4×4",
    );
  }

  if (eoarcheanOpeningBranchesPending(state)) return false;

  const sideHibernation = Object.fromEntries(
    ["blue", "amber"].map((owner) => {
      const pieces = state.pieces.filter((piece) => piece.owner === owner);
      return [
        owner,
        {
          surviving: pieces.length > 0,
          onlyHibernating:
            pieces.length > 0 &&
            pieces.every((piece) => hibernating(state, piece)),
          active: pieces.some((piece) => !hibernating(state, piece)),
        },
      ];
    }),
  );
  if (
    (sideHibernation.blue.onlyHibernating && sideHibernation.amber.active) ||
    (sideHibernation.amber.onlyHibernating && sideHibernation.blue.active)
  )
    return finishEcologicalDomain(
      state,
      "as únicas sobreviventes adversárias estão em Hibernação",
    );

  const passivePending = passiveProgressPending(state);
  if (mutuallyBlocked(state) && !passivePending)
    return finishEcologicalDomain(state, "bloqueio total de ações");

  const elapsed =
      round(state) - (state.lastSuccessfulCaptureRound ?? 0),
    offensiveOptions = offensiveActionCount(state);
  if (
    !passivePending &&
    state.turn >= 120 &&
    offensiveOptions <= 1 &&
    elapsed >= ECOLOGICAL_DOMAIN_LOW_PRESSURE_ROUNDS
  )
    return finishEcologicalDomain(
      state,
      `${ECOLOGICAL_DOMAIN_LOW_PRESSURE_ROUNDS} rodadas sem captura e com pressão ofensiva residual`,
    );
  if (
    !passivePending &&
    offensiveOptions === 0 &&
    elapsed >= ECOLOGICAL_DOMAIN_STALEMATE_ROUNDS
  )
    return finishEcologicalDomain(
      state,
      `${ECOLOGICAL_DOMAIN_STALEMATE_ROUNDS} rodadas sem captura e sem opção ofensiva`,
    );

  return false;
}

function moveDirection(p) {
  if (p.rank === 0) {
    if (p.r === 0) p.pawnDir = 1;
    else if (p.r === 7) p.pawnDir = -1;
  }
}

export function retaliatoryDefenseChance(attacker, trait) {
  const base =
    trait === "Espinhos" ? 1 / 10 : trait === "Chifre" ? 1 / 5 : 0;
  return has(attacker, "Osteodermos") ? base / 2 : base;
}

function endothermyRescues(state, piece, normalHostile) {
  if (
    !normalHostile ||
    !has(piece, "Endotermia") ||
    piece.endothermyUsedTurn === state.turn
  )
    return false;
  const now = round(state),
    heartSupport =
      has(piece, "Coração Compartimentado") &&
      now >= (piece.heartSupportReadyRound ?? 0);
  if (heartSupport) {
    piece.heartSupportReadyRound = now + 4;
    emitPassiveEffect(
      state,
      "Coração Compartimentado",
      "🫀 Coração Compartimentado sustentou a resposta endotérmica sem custo metabólico adicional.",
      {
        pieceId: piece.id,
        outcome: "supported-endothermy",
        value: 1,
      },
    );
  } else applyEnergyDelta(piece, -1, state.turn);
  piece.endothermyUsedTurn = state.turn;
  emitPassiveEffect(
    state,
    "Endotermia",
    heartSupport
      ? "🔥 Endotermia evitou a morte ambiental com suporte cardiovascular."
      : "🔥 Endotermia converteu o estresse ambiental em custo energético · Energia −1.",
    {
      pieceId: piece.id,
      outcome: "endothermy-rescued-hostile-risk",
      value: heartSupport ? 0 : 1,
    },
  );
  log(
    state,
    heartSupport
      ? `${OWNERS[piece.owner]}: 🔥 Endotermia evitou a morte ambiental com suporte cardiovascular.`
      : `${OWNERS[piece.owner]}: 🔥 Endotermia evitou a morte ambiental ao custo de 1 Energia.`,
  );
  return true;
}

export function hostileHazardKills(state, piece, normalHostile = false) {
  const severeHazard =
      severeEventActive(state) &&
      (state.event?.hazards ?? []).includes(square(piece.r, piece.c)),
    stalledRounds = Math.max(
      0,
      round(state) - (state.lastSuccessfulCaptureRound ?? 0),
    ),
    severeRisk =
      stalledRounds >= 30 ? 5 / 6 : stalledRounds >= 18 ? 3 / 4 : 2 / 3,
    baseRisk = severeHazard ? severeRisk : 1 / 2;
  if (
    normalHostile &&
    !severeHazard &&
    state.event?.source !== "population" &&
    estivating(state, piece)
  ) {
    if (piece.estivationProtectionRound !== round(state)) {
      piece.estivationProtectionRound = round(state);
      emitPassiveEffect(
        state,
        "Estivação",
        "☀️ Estivação suprimiu o risco ambiental hostil comum.",
        { pieceId: piece.id, outcome: "blocked-hostile-risk" },
      );
    }
    return false;
  }
  if (has(piece, "Carapaça")) recordEarthUsage(state, "Carapaça");
  if (random(state) >= baseRisk) return false;
  if (
    normalHostile &&
    has(piece, "Extremotolerância") &&
    random(state) < 1 / 2
  ) {
    emitPassiveEffect(
      state,
      "Extremotolerância",
      "𖢥 Extremotolerância reduziu o impacto do ambiente hostil.",
      { pieceId: piece.id, outcome: "blocked-hostile-risk" },
    );
    return false;
  }
  if (has(piece, "Penas") && random(state) < 0.15) {
    emitPassiveEffect(
      state,
      "Penas",
      "🪶 Penas reduziram o impacto do ambiente hostil.",
      { pieceId: piece.id, outcome: "blocked-hostile-risk" },
    );
    return false;
  }
  if (has(piece, "Pelos") && random(state) < 0.1) {
    emitPassiveEffect(
      state,
      "Pelos",
      "🦣 Pelos reduziram o impacto do ambiente hostil.",
      { pieceId: piece.id, outcome: "blocked-hostile-risk" },
    );
    return false;
  }
  if (!has(piece, "Carapaça"))
    return !endothermyRescues(state, piece, normalHostile);
  const chamberedShell = has(piece, "Concha Camerada"),
    shellChance = chamberedShell ? 1 / 2 : 1 / 4;
  if (random(state) >= shellChance)
    return !endothermyRescues(state, piece, normalHostile);
  emitPassiveEffect(
    state,
    chamberedShell ? "Concha Camerada" : "Carapaça",
    chamberedShell
      ? "🏺 Concha Camerada ampliou a proteção da Carapaça contra o ambiente hostil."
      : "🐚 Carapaça bloqueou o risco hostil.",
    { pieceId: piece.id, outcome: "blocked-hostile-risk" },
  );
  return false;
}
const canConsumeCarcass = (piece) =>
  !!piece && (has(piece, "Necrófago") || has(piece, "Onívoro Oportunista"));
const multicellularLineage = (piece) =>
  has(piece, "Multicelularismo") ||
  (piece?.ancestry ?? []).includes("Multicelularismo");

function nocturnalRound(state) {
  return (round(state) + 1) % 2 === 0;
}

function emitTerrainTutorialTooltip(state, kind, piece, r, c) {
  const key = kind === "lethal" ? "tutorial-lethal-cell" : "tutorial-hostile-cell";
  if (state.seen.includes(key)) return false;
  state.seen.push(key);
  emitPassiveEffect(
    state,
    kind === "lethal" ? "Casa Letal" : "Casa Hostil",
    kind === "lethal"
      ? "Casa letal ☠️ implica em morte imediata"
      : "Casa hostil 🟥 oferece perigo de morte",
    {
      pieceId: piece?.id ?? null,
      outcome: key,
      theme: "tutorial-tooltip",
      targetR: r,
      targetC: c,
    },
  );
  return true;
}

function markLethalDeath(state, piece, reason = "ambiente letal") {
  if (!piece || Number.isInteger(piece.lethalDeathRound)) return false;
  piece.lethalDeathRound = round(state) + 1;
  piece.lethalDeathReason = reason;
  emitTerrainTutorialTooltip(
    state,
    "lethal",
    piece,
    piece.r,
    piece.c,
  );
  log(
    state,
    `${OWNERS[piece.owner]}: ☠️ ${coord(piece.r, piece.c)} é letal; a criatura morrerá no início da próxima rodada.`,
  );
  return true;
}

export const lethalDeathsDue = (state) =>
  (state?.pieces ?? []).some(
    (piece) =>
      Number.isInteger(piece.lethalDeathRound) &&
      piece.lethalDeathRound <= round(state),
  );

function resolveDueLethalDeaths(ctx) {
  const state = ctx.state;
  let deaths = 0;
  for (const piece of [...state.pieces])
    if (
      Number.isInteger(piece.lethalDeathRound) &&
      piece.lethalDeathRound <= round(state)
    ) {
      const reason = piece.lethalDeathReason ?? "ambiente letal",
        hostileEnvironment = /hostil/i.test(reason),
        hadeanHostile = reason === "casa hostil hadeana",
        pieceId = piece.id,
        cell = square(piece.r, piece.c);
      if (ctx.kill(piece.id, reason, null, true)) {
        deaths++;
        if (hostileEnvironment) markCarcass(state, cell);
        if (
          hadeanHostile &&
          state.hadeanEnvironment &&
          !state.hadeanEnvironment.hostileDeathExplained
        )
          state.hadeanEnvironment.hostileDeathExplained = true;
      }
    }
  if (deaths) extinction(state);
  return deaths;
}

const HIBERNATION_DURATION_TURNS = 5;

function hibernationPressure(state) {
  const playable = [],
    unsafe = new Set(),
    now = round(state),
    ecologicalContamination = new Set();

  for (const disease of state.diseases ?? []) {
    if (
      disease.source === "population" ||
      now < disease.startRound ||
      now > disease.endRound
    )
      continue;
    for (const cell of disease.contaminated ?? [])
      ecologicalContamination.add(cell);
  }

  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      if (barrierAt(state, r, c)) continue;
      const cell = square(r, c);
      playable.push(cell);
      if (
        terrain(state, r, c) === "hostile" ||
        lethalHazardAt(state, r, c) ||
        ecologicalContamination.has(cell)
      )
        unsafe.add(cell);
    }

  return {
    unsafe: unsafe.size,
    safe: Math.max(0, playable.length - unsafe.size),
    suppressedByPopulationControl: state.event?.source === "population",
  };
}

function clearEnergyStateForHibernation(piece) {
  delete piece.lastOwnEnergyExertionTurn;
  delete piece.lastReactiveEnergyExertionTurn;
  delete piece.sleepingThroughTurn;
  delete piece.restorativeSleepCharge;
}

function refreshEstivation(state) {
  let ended = 0;
  for (const piece of state.pieces) {
    if (!piece.estivating) continue;
    if (has(piece, "Estivação") && terrain(state, piece.r, piece.c) === "hostile")
      continue;
    delete piece.estivating;
    delete piece.estivationStartedTurn;
    delete piece.estivationProtectionRound;
    ended++;
    log(
      state,
      `${OWNERS[piece.owner]}: ☀️ Estivação encerrada; a criatura retomou a atividade.`,
    );
    emitPassiveEffect(
      state,
      "Estivação",
      "☀️ Estivação encerrada · atividade restaurada.",
      { pieceId: piece.id, outcome: "estivation-ended" },
    );
  }
  return ended;
}

function refreshHibernation(state) {
  const pressure = hibernationPressure(state),
    adverseMajority = pressure.unsafe > pressure.safe;

  for (const piece of state.pieces) {
    if (
      Number.isInteger(piece.hibernationUntilTurn) &&
      (!has(piece, "Hibernação") || piece.hibernationUntilTurn <= state.turn)
    ) {
      const completed = has(piece, "Hibernação");
      delete piece.hibernationUntilTurn;
      if (completed) {
        log(
          state,
          `${OWNERS[piece.owner]}: 🧸 Hibernação encerrada; a criatura retomou a atividade.`,
        );
        emitPassiveEffect(
          state,
          "Hibernação",
          "🧸 Hibernação encerrada · atividade restaurada.",
          { pieceId: piece.id, outcome: "hibernation-ended" },
        );
      }
    }
  }

  if (!adverseMajority)
    for (const piece of state.pieces)
      if (!hibernating(state, piece) && piece.hibernationRearmPending)
        delete piece.hibernationRearmPending;

  if (adverseMajority && !pressure.suppressedByPopulationControl)
    for (const piece of state.pieces) {
      if (
        !has(piece, "Hibernação") ||
        hibernating(state, piece) ||
        piece.hibernationRearmPending
      )
        continue;
      piece.hibernationUntilTurn = state.turn + HIBERNATION_DURATION_TURNS;
      piece.hibernationRearmPending = true;
      clearEnergyStateForHibernation(piece);
      log(
        state,
        `${OWNERS[piece.owner]}: 🧸 Hibernação iniciada por ambiente predominantemente adverso por ${HIBERNATION_DURATION_TURNS} turnos.`,
      );
      emitPassiveEffect(
        state,
        "Hibernação",
        `🧸 Hibernação iniciada · ${HIBERNATION_DURATION_TURNS} turnos de torpor protegido.`,
        {
          pieceId: piece.id,
          outcome: "hibernation-started",
          value: HIBERNATION_DURATION_TURNS,
        },
      );
    }

  return pressure;
}

function hibernationSheltersFromEnvironment(state, piece) {
  return hibernating(state, piece) && state.event?.source !== "population";
}

function immediateCaptureThreatNextTurn(state, piece, turn) {
  const threatState = {
    ...state,
    turn: turn + 1,
    current: other(piece.owner),
    phase: "move",
    chain: null,
    chainOptions: [],
    chainTrait: null,
    chainOrigin: null,
    neurofocus: null,
    radialReposition: null,
    serotoninReposition: null,
  };
  return threatState.pieces
    .filter((enemy) => enemy.owner !== piece.owner)
    .some((enemy) =>
      movesFor(threatState, enemy, { ignoreChain: true }).some(
        (target) =>
          target.capture &&
          target.r === piece.r &&
          target.c === piece.c,
      ),
    );
}

function refreshMetagenesis(state) {
  const currentRound = round(state);
  for (const piece of state.pieces) {
    if (piece.owner !== state.current || !has(piece, "Metagênese")) continue;
    const directlyThreatened =
      immediateCaptureThreatNextTurn(state, piece, state.turn) ||
      (Number.isInteger(piece.metagenesisLastThreatRound) &&
        currentRound - piece.metagenesisLastThreatRound < 1);
    if (directlyThreatened) piece.metagenesisLastThreatRound = currentRound;

    const lastThreat = piece.metagenesisLastThreatRound,
      nextForm =
        directlyThreatened ||
        (Number.isInteger(lastThreat) && currentRound - lastThreat <= 2)
          ? "medusa"
          : "polyp",
      previousForm =
        piece.metagenesisForm === "medusa" ? "medusa" : "polyp";
    piece.metagenesisForm = nextForm;
    if (previousForm === nextForm) continue;

    if (nextForm === "polyp") piece.stationarySinceRound = currentRound;
    const text =
      nextForm === "medusa"
        ? "🔄 Metagênese: pressão predatória detectada — forma Medusa."
        : "🔄 Metagênese: duas rodadas sem ameaça — forma Pólipo.";
    log(state, OWNERS[piece.owner] + ": " + text);
    emitPassiveEffect(state, "Metagênese", text, {
      pieceId: piece.id,
      outcome:
        nextForm === "medusa"
          ? "metagenesis-medusa"
          : "metagenesis-polyp",
    });
  }
}

function safeForRestorativeSleep(state, piece, turn) {
  return (
    !!piece &&
    has(piece, "Ciclo de Sono") &&
    terrain(state, piece.r, piece.c) !== "hostile" &&
    !lethalHazardAt(state, piece.r, piece.c) &&
    !(
      organicResidueAt(state, piece.r, piece.c) &&
      organicResidueHazardousTo(piece)
    ) &&
    !immediateCaptureThreatNextTurn(state, piece, turn)
  );
}

function applyAdipokineticRecovery(state, piece) {
  if (
    !piece ||
    !has(piece, "Sistema Adipocinético") ||
    terrain(state, piece.r, piece.c) !== "fertile" ||
    piece.lastEnergyActivityTurn !== state.turn ||
    energyValue(piece) >= energyCapacity(piece) ||
    piece.adipokineticRecoveryTurn === state.turn
  )
    return false;

  piece.adipokineticRecoveryTurn = state.turn;
  restoreEnergy(piece, movementEnergyCost(piece));
  emitPassiveEffect(
    state,
    "Sistema Adipocinético",
    "⛽ Sistema Adipocinético repôs Energia na Casa Fértil.",
    {
      pieceId: piece.id,
      outcome: "restored-energy-on-fertile-landing",
      value: movementEnergyCost(piece),
    },
  );
  return true;
}

function recordExertion(state, piece, { reactive = false } = {}) {
  if (!piece) return false;

  if (!reactive && piece.lastOwnEnergyExertionTurn === state.turn)
    return false;
  if (reactive) piece.lastReactiveEnergyExertionTurn = state.turn;
  else piece.lastOwnEnergyExertionTurn = state.turn;
  piece.lastEnergyActivityTurn = state.turn;

  if (piece.restorativeSleepCharge) {
    delete piece.restorativeSleepCharge;
    emitPassiveEffect(
      state,
      "Ciclo de Sono",
      "😴 Sono Reparador tornou o primeiro esforço locomotor gratuito.",
      {
        pieceId: piece.id,
        outcome: "restorative-sleep-absorbed-energy-cost",
        value: movementEnergyCost(piece),
      },
    );
    return true;
  }

  const cost = movementEnergyCost(piece);
  if (reactive) {
    applyEnergyDelta(piece, -cost, state.turn);
    return true;
  }
  return spendEnergy(piece, cost, state.turn);
}

function recoverEnergyAfterTurn(state, owner, turn) {
  for (const piece of state.pieces) {
    if (piece.owner !== owner) continue;
    const inactive = piece.lastEnergyActivityTurn !== turn,
      fertileHadean =
        state.geologicalStage === "hadean" &&
        terrain(state, piece.r, piece.c) === "fertile";
    // Hadean cells harvest the environment even if active; elsewhere,
    // the existing one-point recovery continues to require inactivity.
    if ((inactive || fertileHadean) && energyValue(piece) < energyCapacity(piece)) {
      const before = energyValue(piece);
      restoreEnergy(piece, fertileHadean ? HADEAN_FERTILE_ENERGY_GAIN : 1);
      if (
        inactive &&
        before < movementEnergyCost(piece) &&
        safeForRestorativeSleep(state, piece, turn)
      ) {
        piece.sleepingThroughTurn = turn + 1;
        piece.restorativeSleepCharge = true;
        emitPassiveEffect(
          state,
          "Ciclo de Sono",
          "😴 Ciclo de Sono preparou um esforço locomotor gratuito após o repouso.",
          {
            pieceId: piece.id,
            outcome: "restorative-sleep",
            value: 1,
          },
        );
      }
    }
    if (
      piece.endosymbiosisEnergyDebt &&
      energyValue(piece) >= reproductionEnergyCost(piece)
    )
      delete piece.endosymbiosisEnergyDebt;
  }
}

function reactiveRelocation(ctx, piece, r, c, reason) {
  const state = ctx.state,
    origin = square(piece.r, piece.c),
    destination = square(r, c);
  leaveBacterialTrail(state, piece, origin);
  if (
    piece.decompositionImmunity &&
    piece.decompositionImmunity.cell !== destination
  )
    delete piece.decompositionImmunity;
  piece.r = r;
  piece.c = c;
  piece.stationarySinceRound = round(state);
  piece.webCreatedStationarySinceRound = null;
  if (has(piece, "Mutação Disfuncional"))
    piece.lastMoveRound = round(state) + 1;
  exposePathogenCell(state, piece);
  moveDirection(piece);

  if (lethalHazardAt(state, r, c)) {
    markLethalDeath(state, piece, reason + " em ambiente letal");
    return false;
  }

  const hazardous =
    terrain(state, r, c) === "hostile" ||
    (!!organicResidueAt(state, r, c) && organicResidueHazardousTo(piece));
  if (
    hazardous &&
    !(
      piece.decompositionImmunity &&
      piece.decompositionImmunity.cell === destination &&
      state.turn <= piece.decompositionImmunity.throughTurn
    )
  ) {
    emitTerrainTutorialTooltip(state, "hostile", piece, r, c);
    piece.hostileRiskRound = round(state);
    if (hostileHazardKills(state, piece, terrain(state, r, c) === "hostile")) {
      const killed = ctx.kill(piece.id, reason + " em casa hostil");
      if (killed && terrain(state, r, c) === "hostile")
        markCarcass(state, destination);
      return false;
    }
  }
  return true;
}

function proteanEscapeCells(state, victim) {
  const terrestrialRestriction =
      has(victim, "Locomoção Primitiva") &&
      !has(victim, "Locomoção Terrestre"),
    cells = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const r = victim.r + dr,
        c = victim.c + dc;
      if (
        !inside(r, c) ||
        at(state, r, c) ||
        eggAt(state, r, c) ||
        plantSeedAt(state, r, c) ||
        fragmentAt(state, r, c) ||
        barrierAt(state, r, c) ||
        lethalHazardAt(state, r, c) ||
        ecologicalDomainBlocked(state, victim.owner, r, c) ||
        (terrestrialRestriction && terrain(state, r, c) !== "fertile")
      )
        continue;
      cells.push({ r, c });
    }
  return cells;
}

const CONTACT_CAPTURE_REDUCTIONS = Object.freeze([
  ["Contorcionismo", 0.05],
  ["Corpo Gelatinoso", 0.1],
  ["Esclerotização", 0.2],
  ["Escamas", 0.2],
]);

function physicalCaptureTraitIgnored(attacker, trait, bypassAll = false) {
  if (bypassAll) return true;
  if (
    has(attacker, "Mandíbula") &&
    ["Contorcionismo", "Corpo Gelatinoso", "Esclerotização"].includes(trait)
  )
    return true;
  return has(attacker, "Dentes") && trait === "Escamas";
}

export function contactCaptureSuccessMultiplier(
  victim,
  attacker = null,
  { bypassAll = false } = {},
) {
  return CONTACT_CAPTURE_REDUCTIONS.reduce(
    (chance, [trait, reduction]) =>
      has(victim, trait) &&
      !physicalCaptureTraitIgnored(attacker, trait, bypassAll)
        ? chance * (1 - reduction)
        : chance,
    1,
  );
}

function contactCaptureBlockingTrait(
  state,
  attacker,
  victim,
  { bypassAll = false } = {},
) {
  const active = CONTACT_CAPTURE_REDUCTIONS.filter(
    ([trait]) =>
      has(victim, trait) &&
      !physicalCaptureTraitIgnored(attacker, trait, bypassAll),
  );
  if (!active.length) return null;
  const roll = random(state);
  let success = 1;
  for (const [trait, reduction] of active) {
    const next = success * (1 - reduction);
    if (roll >= next && roll < success) return trait;
    success = next;
  }
  return null;
}

function emitNeutralizedPhysicalDefenses(
  state,
  attacker,
  victim,
  { bypassAll = false, sourceTrait = null } = {},
) {
  const jaw = CONTACT_CAPTURE_REDUCTIONS
      .filter(
        ([trait]) =>
          has(victim, trait) &&
          ["Contorcionismo", "Corpo Gelatinoso", "Esclerotização"].includes(
            trait,
          ),
      )
      .map(([trait]) => trait),
    scales = has(victim, "Escamas");
  if ((bypassAll || has(attacker, "Mandíbula")) && jaw.length)
    emitPassiveEffect(
      state,
      sourceTrait ?? "Mandíbula",
      `${sourceTrait ? TRAITS[sourceTrait]?.[0] ?? "" : "🦈"} ${sourceTrait ?? "Mandíbula"} neutralizou ${jaw.join(", ")}.`,
      {
        pieceId: attacker.id,
        outcome: "neutralized-physical-defense",
        value: jaw.length,
      },
    );
  if ((bypassAll || has(attacker, "Dentes")) && scales)
    emitPassiveEffect(
      state,
      sourceTrait ?? "Dentes",
      `${sourceTrait ? TRAITS[sourceTrait]?.[0] ?? "" : "🦷"} ${sourceTrait ?? "Dentes"} neutralizou ◆ Escamas.`,
      {
        pieceId: attacker.id,
        outcome: "neutralized-scales",
        value: 1,
      },
    );
}

function mimicryModels(state, attacker, victim) {
  return state.pieces.filter(
    (piece) =>
      piece.id !== attacker.id &&
      piece.id !== victim.id &&
      piece.owner === attacker.owner &&
      distance(piece, victim) === 1,
  );
}

function movementDazzleReady(state, victim) {
  const allies = state.pieces.filter(
    (piece) =>
      piece.id !== victim.id &&
      piece.owner === victim.owner &&
      has(piece, "Ofuscamento por movimento") &&
      distance(piece, victim) === 1,
  );
  return allies.length >= 2 && proteanEscapeCells(state, victim).length > 0;
}

function cooperativeHunters(state, attacker, victim) {
  if (!attacker || !victim || !has(attacker, "Caça Cooperativa")) return [];
  return state.pieces.filter(
    (piece) =>
      piece.owner === attacker.owner &&
      has(piece, "Caça Cooperativa") &&
      distance(piece, victim) === 1,
  );
}

function behavioralDefenseTraits(state, attacker, victim) {
  if (!victim || intoxicationResting(state, victim)) return [];
  const traits = [];
  if (has(victim, "Mimetismo") && mimicryModels(state, attacker, victim).length)
    traits.push("Mimetismo");
  if (
    has(victim, "Simetria Radial") &&
    !functionallySessile(victim) &&
    victim.radialEscapeRound !== round(state) &&
    radialSymmetryEscapeCells(state, victim).length
  )
    traits.push("Simetria Radial");
  if (
    nocturnalRound(state) &&
    has(victim, "Notívago") &&
    !has(attacker, "Visão Noturna")
  )
    traits.push("Notívago");
  if (
    has(victim, "Exibição deimática") &&
    proteanEscapeCells(state, attacker).length
  )
    traits.push("Exibição deimática");
  else if (has(victim, "Tanatose") && !has(attacker, "Necrófago"))
    traits.push("Tanatose");
  else if (
    has(victim, "Ofuscamento por movimento") &&
    movementDazzleReady(state, victim)
  )
    traits.push("Ofuscamento por movimento");
  else if (
    has(victim, "Movimento proteano") &&
    !has(attacker, "Interceptação preditiva") &&
    proteanEscapeCells(state, victim).length
  )
    traits.push("Movimento proteano");
  else if (has(victim, "Adrenalina") && adrenalineEscapeCells(state, victim).length)
    traits.push("Adrenalina");
  else if (
    has(victim, "Velocidade") &&
    !has(attacker, "Velocidade")
  )
    traits.push("Velocidade");
  return traits;
}

function aggressiveMimicrySuppression(state, attacker, victim) {
  if (!has(attacker, "Mimetismo Agressivo")) return null;
  const defenses = behavioralDefenseTraits(state, attacker, victim);
  if (!defenses.length || random(state) >= 1 / 4) return null;
  const trait = defenses[0];
  emitPassiveEffect(
    state,
    "Mimetismo Agressivo",
    `👺 Mimetismo Agressivo neutralizou ${TRAITS[trait]?.[0] ?? ""} ${trait}.`,
    {
      pieceId: attacker.id,
      outcome: "neutralized-behavioral-defense",
    },
  );
  log(
    state,
    `${OWNERS[attacker.owner]}: 👺 Mimetismo Agressivo impediu a resposta de ${trait}.`,
  );
  return trait;
}

function adrenalineEscapeCells(state, victim) {
  const terrestrialRestriction =
      has(victim, "Locomoção Primitiva") &&
      !has(victim, "Locomoção Terrestre"),
    cells = [];
  for (const [dr, dc] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]) {
    const r = victim.r + dr,
      c = victim.c + dc;
    if (
      !inside(r, c) ||
      at(state, r, c) ||
      eggAt(state, r, c) ||
      plantSeedAt(state, r, c) ||
      fragmentAt(state, r, c) ||
      barrierAt(state, r, c) ||
      lethalHazardAt(state, r, c) ||
      ecologicalDomainBlocked(state, victim.owner, r, c) ||
      (terrestrialRestriction && terrain(state, r, c) !== "fertile")
    )
      continue;
    cells.push({ r, c });
  }
  return cells;
}

function triggerAdrenalineEscape(ctx, attacker, victim) {
  const state = ctx.state,
    cells = adrenalineEscapeCells(state, victim);
  if (!cells.length || random(state) >= 1 / 6) return false;

  applyCnidocyteRetaliation(state, attacker, victim);
  const target = pick(state, cells),
    victimOrigin = { r: victim.r, c: victim.c };
  reactiveRelocation(
    ctx,
    victim,
    target.r,
    target.c,
    "fuga por Adrenalina",
  );
  recordExertion(state, victim, { reactive: true });
  applyAdipokineticRecovery(state, victim);
  if (state.pieces.some((piece) => piece.id === attacker.id))
    reactiveRelocation(
      ctx,
      attacker,
      victimOrigin.r,
      victimOrigin.c,
      "avanço após fuga por Adrenalina",
    );

  log(
    state,
    `${OWNERS[victim.owner]}: 🚨 Adrenalina permitiu fuga para ${coord(target.r, target.c)}; o agressor avançou para ${coord(victimOrigin.r, victimOrigin.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Adrenalina",
    `🚨 Adrenalina permitiu a fuga para ${coord(target.r, target.c)}.`,
    { pieceId: victim.id, outcome: "escaped-capture" },
  );
  advanceTurn(ctx);
  settle(ctx);
  return true;
}

function offerRadialReposition(ctx, attacker, victim) {
  const state = ctx.state,
    targets = radialSymmetryEscapeCells(state, victim);
  if (!targets.length) return false;

  victim.radialEscapeRound = round(state);
  if (has(victim, "Metagênese"))
    victim.metagenesisLastThreatRound = round(state);
  applyCnidocyteRetaliation(state, attacker, victim);
  state.radialReposition = {
    attackerId: attacker.id,
    victimId: victim.id,
    attackerOwner: attacker.owner,
  };
  state.current = victim.owner;
  state.phase = "radial-reposition";
  state.chain = null;
  state.chainTrait = null;
  log(
    state,
    OWNERS[victim.owner] + ": ✳️ Simetria Radial permite escolher uma Casa Neutra adjacente para escapar.",
  );
  return true;
}

function offerSerotoninReposition(ctx, attacker, defense) {
  const state = ctx.state;
  if (!has(attacker, "Serotonina")) return false;
  state.serotoninReposition = {
    id: attacker.id,
    defense,
  };
  state.phase = "serotonin-reposition";
  state.chain = null;
  state.chainTrait = null;
  if (serotoninRepositionTargets(state).length) {
    log(
      state,
      `${OWNERS[attacker.owner]}: 😊 Serotonina permite adaptar a posição após ${defense}.`,
    );
    return true;
  }
  state.serotoninReposition = null;
  state.phase = "move";
  return false;
}

function inoculatePeconha(state, attacker, victim) {
  if (
    !attacker ||
    !victim ||
    attacker.owner === victim.owner ||
    !has(attacker, "Peçonha") ||
    distance(attacker, victim) !== 1
  )
    return false;
  const current = victim.venom;
  victim.venom = {
    remaining: Math.min(current?.remaining ?? 2, 2),
    infectedTurn: state.turn,
    source: "Peçonha",
  };
  log(
    state,
    `${OWNERS[attacker.owner]}: 🦂 Peçonha foi inoculada em ${coord(victim.r, victim.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Peçonha",
    "🦂 Peçonha inoculada: morte em 2 turnos próprios.",
    {
      pieceId: attacker.id,
      outcome: "envenomed-target",
      value: 2,
    },
  );
  return true;
}

function triggerPlantCaptureResponse(ctx, attacker, victim, defense) {
  const state = ctx.state;
  if (!attacker || !victim || attacker.owner === victim.owner) return false;

  if (
    has(victim, "Armadilha Deceptiva") &&
    has(victim, "Carnivoria") &&
    !canPhotosynthesize(attacker) &&
    random(state) < 1 / 5
  ) {
    const killed = ctx.kill(
      attacker.id,
      "captura por Armadilha Deceptiva",
      victim,
      true,
      { consumed: true, suppressTanatosis: true },
    );
    if (killed) {
      victim.carnivoryNutrition = true;
      log(
        state,
        `${OWNERS[victim.owner]}: 💋 Armadilha Deceptiva capturou o agressor após a defesa por ${defense}.`,
      );
      emitPassiveEffect(
        state,
        "Armadilha Deceptiva",
        "💋 Armadilha Deceptiva converteu a tentativa frustrada em reserva nutricional.",
        {
          pieceId: victim.id,
          outcome: "countercaptured-attacker",
          value: 2,
        },
      );
      advanceTurn(ctx);
      settle(ctx);
      return true;
    }
  }

  if (
    has(victim, "Polinização Deceptiva") &&
    has(attacker, "Artrópode") &&
    has(victim, "Reprodução Sexuada") &&
    random(state) < 1 / 2
  ) {
    const closure = victim.sismonastiaClosedThroughTurn;
    if (defense === "Sismonastia")
      delete victim.sismonastiaClosedThroughTurn;
    const partner = partnersFor(state, victim, { requireResource: false })[0] ?? null,
      resource = partner
        ? sexualReproductionResource(state, victim, partner)
        : null;
    let born = 0;
    if (partner && resource) {
      born = reproduce(ctx, victim, partner, "Polinização Deceptiva", {
        forcedCount: 1,
        ignoreSuccessPressure: true,
        fertileReproduction: resource.kind === "fertile",
        resourceKind: resource.kind,
        resourceProviderId: resource.providerId,
      });
      if (born) consumeSexualResource(state, victim, partner);
    }
    if (Number.isInteger(closure) && state.pieces.some((p) => p.id === victim.id))
      victim.sismonastiaClosedThroughTurn = closure;
    if (born) {
      log(
        state,
        `${OWNERS[victim.owner]}: 👅 Polinização Deceptiva converteu o contato do artrópode em uma prole.`,
      );
      emitPassiveEffect(
        state,
        "Polinização Deceptiva",
        "👅 A tentativa de captura produziu polinização e uma prole.",
        {
          pieceId: victim.id,
          outcome: "deceptive-pollination",
          value: born,
        },
      );
      if (
        has(victim, "Mimetismo Sexual") &&
        distance(victim, partner) > 1 &&
        sexualMimicryBridge(state, victim, partner)
      )
        emitPassiveEffect(
          state,
          "Mimetismo Sexual",
          "😏 Um Artrópode ampliou a rota de Reprodução Sexuada.",
          {
            pieceId: victim.id,
            outcome: "arthropod-pollination-bridge",
          },
        );
    }
  }
  return false;
}

function finishFrustratedCapture(ctx, attacker, defense, victim = null) {
  if (victim) applyCnidocyteRetaliation(ctx.state, attacker, victim);
  if (victim) inoculatePeconha(ctx.state, attacker, victim);
  if (victim && triggerPlantCaptureResponse(ctx, attacker, victim, defense))
    return;
  if (offerSerotoninReposition(ctx, attacker, defense)) return;
  advanceTurn(ctx);
  settle(ctx);
}

function underlyingTerrain(state, cell) {
  if (state.event?.hazards.includes(cell))
    return state.event.snapshots[cell] ?? "neutral";
  return state.board[cell];
}

function setUnderlyingTerrain(state, cell, value) {
  if (state.event?.hazards.includes(cell)) state.event.snapshots[cell] = value;
  else state.board[cell] = value;
}

function restoreExtremophyteFertility(state) {
  const active = [];
  for (const entry of state.extremophyteFertility ?? []) {
    if (underlyingTerrain(state, entry.cell) === "fertile") {
      active.push(entry);
      continue;
    }
    setUnderlyingTerrain(state, entry.cell, "hostile");
  }
  state.extremophyteFertility = active;
}

function recordExtremophyteAdaptation(state, owner = null) {
  const active = new Set(
    (state.extremophyteFertility ?? []).map((entry) => entry.cell),
  );
  for (const p of state.pieces) {
    if (owner && p.owner !== owner) continue;
    const cell = square(p.r, p.c),
      eligible =
        has(p, "Extremófitas") &&
        !active.has(cell) &&
        !state.event?.hazards.includes(cell) &&
        underlyingTerrain(state, cell) === "hostile";
    if (!eligible) {
      delete p.extremophyteCell;
      delete p.extremophyteSinceRound;
      continue;
    }
    if (p.extremophyteCell !== cell) {
      p.extremophyteCell = cell;
      p.extremophyteSinceRound = round(state);
    }
  }
}

function matureExtremophytes(state) {
  const active = new Set(
      (state.extremophyteFertility ?? []).map((entry) => entry.cell),
    ),
    now = round(state);
  for (const p of state.pieces) {
    const cell = square(p.r, p.c);
    if (
      !has(p, "Extremófitas") ||
      active.has(cell) ||
      p.extremophyteCell !== cell ||
      !Number.isInteger(p.extremophyteSinceRound) ||
      p.extremophyteSinceRound >= now ||
      state.event?.hazards.includes(cell) ||
      underlyingTerrain(state, cell) !== "hostile"
    )
      continue;
    setUnderlyingTerrain(state, cell, "fertile");
    state.extremophyteFertility.push({ cell, base: "hostile" });
    active.add(cell);
    delete p.extremophyteCell;
    delete p.extremophyteSinceRound;
    log(
      state,
      `${OWNERS[p.owner]}: 🌴 Extremófitas tornou ${coord(p.r, p.c)} temporariamente fértil.`,
    );
  }
}

function photosynthesisExtraCells(state, p) {
  if (
    !has(p, "Fotossíntese") ||
    (!has(p, "Multicelularismo") && !has(p, "Traqueófitas")) ||
    p.rank === 0
  )
    return [];

  const limits = {
      1: 3,
      2: 4,
      3: 4,
      4: 2,
      5: 5,
    },
    limit = limits[p.rank] ?? 0;
  if (!limit) return [];

  const DIAGONAL = new Set(["-1,-1", "-1,1", "1,-1", "1,1"]),
    ORTHOGONAL = new Set(["-1,0", "1,0", "0,-1", "0,1"]),
    empty = [],
    occupied = [];

  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const key = `${dr},${dc}`;
      if (p.rank === 2 && !DIAGONAL.has(key)) continue;
      if (p.rank === 3 && !ORTHOGONAL.has(key)) continue;

      const r = p.r + dr,
        c = p.c + dc;
      if (
        !inside(r, c) ||
        terrain(state, r, c) !== "neutral" ||
        allelopathySourceAt(state, r, c, p.owner)
      )
        continue;

      const piece = at(state, r, c);
      if (has(p, "Angiospermas") && piece?.owner === p.owner)
        occupied.push({ r, c });
      else if (
        !piece &&
        !eggAt(state, r, c) &&
        !plantSeedAt(state, r, c) &&
        (!barrierAt(state, r, c) || has(p, "Trepadeira"))
      )
        empty.push({ r, c });
    }

  const preferred = shuffle(state, occupied),
    remaining = shuffle(state, empty);
  return [...preferred, ...remaining].slice(0, limit);
}

function recordPhotosynthesis(state, owner) {
  for (const p of state.pieces) {
    if (p.owner !== owner || !canPhotosynthesize(p)) continue;
    const cell = square(p.r, p.c);
    if (
      terrain(state, p.r, p.c) !== "neutral" ||
      !photosynthesisHasSpace(state, p)
    ) {
      delete p.photosynthesisCell;
      delete p.photosynthesisSinceTurn;
      delete p.photosynthesisReadyTurn;
      delete p.xerophytePhotosynthesisBonusTurns;
      continue;
    }
    if (p.photosynthesisCell !== cell) {
      p.photosynthesisCell = cell;
      const xerophyteBonusTurns =
        has(p, "Xerofitismo") && p.xerophyteWaterReserve
          ? 4
          : 0;
      p.photosynthesisSinceTurn = state.turn;
      if (xerophyteBonusTurns) {
        p.xerophytePhotosynthesisBonusTurns = xerophyteBonusTurns;
        delete p.xerophyteWaterReserve;
        emitPassiveEffect(
          state,
          "Xerofitismo",
          "💦 Reserva hídrica acelerou a Fotossíntese em até duas rodadas.",
          {
            pieceId: p.id,
            outcome: "water-reserve-accelerated-photosynthesis",
            value: 2,
          },
        );
      } else delete p.xerophytePhotosynthesisBonusTurns;
      if (state.geologicalStage === "hadean")
        p.photosynthesisReadyTurn =
          state.turn + photosynthesisDelayTurns(state, p);
      else delete p.photosynthesisReadyTurn;
    } else if (
      state.geologicalStage === "hadean" &&
      !Number.isInteger(p.photosynthesisReadyTurn)
    ) {
      p.photosynthesisReadyTurn =
        state.turn + photosynthesisDelayTurns(state, p);
    }
  }
}
function maturePhotosynthesis(state, owner) {
  for (const p of state.pieces) {
    if (p.owner !== owner || !canPhotosynthesize(p)) continue;
    const cell = square(p.r, p.c);
    const delay = photosynthesisDelayTurns(state, p);
    if (
      terrain(state, p.r, p.c) !== "neutral" ||
      !photosynthesisHasSpace(state, p) ||
      delay === null
    ) {
      delete p.photosynthesisCell;
      delete p.photosynthesisSinceTurn;
      delete p.photosynthesisReadyTurn;
      continue;
    }
    const ready =
      state.geologicalStage === "hadean"
        ? Number.isInteger(p.photosynthesisReadyTurn) &&
          state.turn >= p.photosynthesisReadyTurn
        : Number.isInteger(p.photosynthesisSinceTurn) &&
          state.turn - p.photosynthesisSinceTurn +
            (p.xerophytePhotosynthesisBonusTurns ?? 0) >=
            delay;
    if (
      p.photosynthesisCell === cell &&
      ready
    ) {
      state.board[cell] = "fertile";
      recordEarthUsage(state, "Fotossíntese");
      const extras = photosynthesisExtraCells(state, p);
      if (has(p, "Estômatos") && stomataOpen(state, p)) {
        const used = new Set(extras.map((extra) => square(extra.r, extra.c))),
          stomatalCandidates = [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]
            .map(([dr, dc]) => ({ r: p.r + dr, c: p.c + dc }))
            .filter(
              ({ r, c }) =>
                inside(r, c) &&
                terrain(state, r, c) === "neutral" &&
                !used.has(square(r, c)) &&
                !at(state, r, c) &&
                !eggAt(state, r, c) &&
                !plantSeedAt(state, r, c) &&
                !barrierAt(state, r, c) &&
                !allelopathySourceAt(state, r, c, p.owner),
            ),
          stomatal = pick(state, stomatalCandidates);
        if (stomatal) extras.push({ ...stomatal, stomata: true });
      }
      for (const extra of extras) {
        state.board[square(extra.r, extra.c)] = "fertile";
        if (extra.stomata) {
          log(
            state,
            `${OWNERS[p.owner]}: 🌬️ Estômatos abertos ampliaram a Fotossíntese para ${coord(extra.r, extra.c)}.`,
          );
          emitPassiveEffect(
            state,
            "Estômatos",
            `🌬️ Estômatos abertos ampliaram a Fotossíntese para ${coord(extra.r, extra.c)}.`,
            {
              pieceId: p.id,
              outcome: "open-stomata-expanded-photosynthesis",
            },
          );
        } else
          log(
            state,
            has(p, "Angiospermas") && at(state, extra.r, extra.c)?.owner === p.owner
              ? `${OWNERS[p.owner]}: 🌸 Angiospermas tornou ${coord(extra.r, extra.c)} fértil.`
              : `${OWNERS[p.owner]}: 🟢 arquitetura vegetal tornou ${coord(extra.r, extra.c)} fértil.`,
          );
      }
      delete p.photosynthesisCell;
      delete p.photosynthesisSinceTurn;
      delete p.photosynthesisReadyTurn;
      delete p.xerophytePhotosynthesisBonusTurns;
      log(
        state,
        barrierAt(state, p.r, p.c) && has(p, "Trepadeira")
          ? `${OWNERS[p.owner]}: 🌿 Trepadeira fertilizou a barreira em ${coord(p.r, p.c)}.`
          : `${OWNERS[p.owner]}: 🟢 Fotossíntese tornou ${coord(p.r, p.c)} fértil.`,
      );
      if (has(p, "Megafilos"))
        emitPassiveEffect(
          state,
          "Megafilos",
          "🍃 Megafilos aceleraram a Fotossíntese em 2 turnos.",
          {
            pieceId: p.id,
            outcome: "accelerated-photosynthesis",
            value: 2,
          },
        );
    }
  }
}
function actionActorId(state, action) {
  if (!action || state.phase !== "move") return null;
  if (["PARTNER", "AGGRESSIVE_MATE"].includes(action.type))
    return action.parentId ?? null;
  if (
    [
      "MOVE",
      "CHEMOSYNTHESIS",
      "FIX_NITROGEN",
      "PHEROMONE_SIGNAL",
      "BIOLUMINESCENT_LURE",
      "NURSE",
      "DETOXIFY",
      "NICHE_BUILD",
      "BUD",
      "PUPATE",
      "PARASITIZE",
      "HEMATOPHAGY",
      "BROOD_PARASITIZE",
      "REJECT_BROOD_PARASITE",
      "BIO_PROJECTILE",
      "ELECTRODISCHARGE",
      "FEEDING_REACH",
      "EXTENDED_CAPTURE",
      "RHIZOME",
      "LAY_OVOVIVIPAROUS",
      "PARTHENOGENESIS",
      "MONOCARP_STORE",
      "MONOCARP_BLOOM",
    ].includes(action.type)
  )
    return action.id ?? null;
  return null;
}

function beginNeurodivergentAction(state, action) {
  if (state.neurodivergenceAction || state.phase !== "move") return;
  const actorId = actionActorId(state, action);
  if (!actorId) return;
  if (state.neurofocus) {
    if (state.neurofocus === actorId)
      state.neurodivergenceAction = {
        id: actorId,
        stage: "second",
        hyperfocus: false,
        overloadTurns: 0,
      };
    return;
  }
  const piece = state.pieces.find(
    (candidate) =>
      candidate.id === actorId && candidate.owner === state.current,
  );
  if (!piece || !has(piece, "Neurodivergência")) return;
  const allies = adjacentAlliesCount(state, piece),
    overloadTurns =
      allies >= 2 ? (has(piece, "Neocórtex Desenvolvido") ? 1 : 2) : 0;
  if (allies !== 0 && overloadTurns === 0) return;
  state.neurodivergenceAction = {
    id: piece.id,
    stage: "primary",
    hyperfocus: allies === 0,
    overloadTurns,
  };
}

function clearForNeurofocusContinuation(state) {
  clearLocomotionChain(state);
  state.partner = null;
  state.manipulation = null;
  state.building = null;
  state.eggPlacement = null;
  state.domesticPlacement = null;
  state.socialDefense = null;
  state.radialReposition = null;
  state.serotoninReposition = null;
  state.phase = "move";
}

function resolveNeurodivergentActionEnd(ctx) {
  const state = ctx.state,
    pending = state.neurodivergenceAction;
  if (!pending) {
    if (state.neurofocus) state.neurofocus = null;
    return false;
  }
  const piece = state.pieces.find(
    (candidate) =>
      candidate.id === pending.id && candidate.owner === state.current,
  );

  if (
    pending.stage === "primary" &&
    piece &&
    pending.overloadTurns > 0
  ) {
    piece.neurodivergenceRestThroughRound =
      round(state) + pending.overloadTurns;
    log(
      state,
      `${OWNERS[piece.owner]}: ♾️ Sobrecarga após alta densidade social; ${pending.overloadTurns} turno(s) próprio(s) sem ação.`,
    );
    emitPassiveEffect(
      state,
      "Neurodivergência",
      `♾️ Sobrecarga: ${pending.overloadTurns} turno${pending.overloadTurns === 1 ? "" : "s"} sem ação.`,
      {
        pieceId: piece.id,
        outcome: "neurodivergent-overload",
        value: pending.overloadTurns,
      },
    );
    if (
      pending.overloadTurns === 1 &&
      has(piece, "Neocórtex Desenvolvido")
    )
      emitPassiveEffect(
        state,
        "Neocórtex Desenvolvido",
        "🧠 Neocórtex reduziu a Sobrecarga para 1 turno.",
        {
          pieceId: piece.id,
          outcome: "reduced-neurodivergent-overload",
          value: 1,
        },
      );
  }

  if (
    pending.stage === "primary" &&
    pending.hyperfocus &&
    piece
  ) {
    state.neurodivergenceAction = null;
    state.neurofocus = piece.id;
    clearForNeurofocusContinuation(state);
    if (legalActions(state).length) {
      log(
        state,
        `${OWNERS[piece.owner]}: ♾️ Hiperfoco concedeu uma segunda ação consecutiva.`,
      );
      emitPassiveEffect(
        state,
        "Neurodivergência",
        "♾️ Hiperfoco: segunda ação disponível.",
        { pieceId: piece.id, outcome: "neurodivergent-hyperfocus" },
      );
      return true;
    }
    state.neurofocus = null;
  }

  state.neurodivergenceAction = null;
  state.neurofocus = null;
  return false;
}

function ruminationBlock(piece) {
  return `${Math.floor(piece.r / 2)},${Math.floor(piece.c / 2)}`;
}

function tickRuminantRecovery(state, acting, before) {
  for (const piece of state.pieces) {
    if (!piece.rumination || piece.owner !== acting) continue;
    if (piece.rumination.block !== ruminationBlock(piece)) {
      piece.rumination = null;
      continue;
    }
    if (piece.rumination.startedTurn >= before) continue;
    if (energyValue(piece) < energyCapacity(piece)) restoreEnergy(piece, 1);
    if (energyValue(piece) >= reproductionEnergyCost(piece)) {
      piece.rumination = null;
      emitPassiveEffect(
        state,
        "Ruminante",
        "🐄 Ruminante completou a recuperação energética dentro do mesmo bloco.",
        {
          pieceId: piece.id,
          outcome: "completed-rumination",
          value: 1,
        },
      );
    }
  }
}

const NACARIZATION_COOLDOWN_ROUNDS = 4;
const PARASITISM_ENCAPSULATION_ROUNDS = 3;

function nacarizationReady(state, piece) {
  return !!(
    piece &&
    has(piece, "Molusco") &&
    has(piece, "Nacarização") &&
    round(state) >= (piece.nacarizationReadyRound ?? 0)
  );
}

function triggerNacarization(state, host, parasite, attack) {
  const now = round(state);
  host.nacarizationReadyRound = now + NACARIZATION_COOLDOWN_ROUNDS;
  parasite.parasitismEncapsulatedUntilRound = Math.max(
    parasite.parasitismEncapsulatedUntilRound ?? 0,
    now + PARASITISM_ENCAPSULATION_ROUNDS,
  );
  log(
    state,
    `${OWNERS[host.owner]}: 🔮 Nacarização encapsulou ${attack} em ${coord(host.r, host.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Nacarização",
    `🔮 Nacarização encapsulou ${attack}; capacidades parasitárias do agressor foram suspensas.`,
    {
      pieceId: host.id,
      sourceId: parasite.id,
      outcome: "encapsulated-parasite",
      value: PARASITISM_ENCAPSULATION_ROUNDS,
    },
  );
}

function tickParasitoidism(ctx, acting, before) {
  const state = ctx.state;
  for (const host of [...state.pieces]) {
    const status = host.parasitoidism;
    if (
      !status ||
      status.controllerOwner !== acting ||
      status.infectedTurn >= before
    )
      continue;
    status.remaining--;
    if (status.remaining > 0) continue;
    const cell = square(host.r, host.c),
      sourceId = status.sourceId,
      originalOwner = status.originalOwner;
    host.owner = originalOwner;
    host.pawnDir = originalOwner === "blue" ? -1 : 1;
    host.parasitoidism = null;
    if (status.nacarizationProtected) {
      log(
        state,
        `${OWNERS[originalOwner]}: 🔮 Nacarização completou o encapsulamento e devolveu o controle do hospedeiro em ${coord(host.r, host.c)}.`,
      );
      emitPassiveEffect(
        state,
        "Nacarização",
        "🔮 O parasitoide foi encapsulado antes da fase letal.",
        {
          pieceId: host.id,
          sourceId,
          outcome: "survived-parasitoidism",
        },
      );
      continue;
    }
    const killed = ctx.kill(
      host.id,
      "Parasitoidismo",
      null,
      true,
      { suppressTanatosis: true },
    );
    if (killed) {
      markCarcass(state, cell);
      log(
        state,
        `🌀 Parasitoidismo matou o hospedeiro em ${coord(host.r, host.c)} após três turnos de controle.`,
      );
      emitPassiveEffect(
        state,
        "Parasitoidismo",
        "🌀 O ciclo parasitoide terminou com a morte do hospedeiro.",
        {
          pieceId: sourceId,
          outcome: "parasitoid-killed-host",
        },
      );
    }
  }
}

function schedulePostHadeanChemosynthesis(state, piece) {
  if (
    state.geologicalStage === "hadean" ||
    !piece ||
    !has(piece, "Quimiossíntese") ||
    terrain(state, piece.r, piece.c) !== "hostile"
  )
    return false;
  const cell = square(piece.r, piece.c);
  if (
    piece.chemosynthesisCell === cell &&
    Number.isInteger(piece.chemosynthesisReadyTurn)
  )
    return true;
  piece.chemosynthesisCell = cell;
  piece.chemosynthesisReadyTurn = state.turn + 1;
  return true;
}

function maturePostHadeanChemosynthesis(state) {
  if (state.geologicalStage === "hadean") return 0;
  let matured = 0;
  for (const piece of state.pieces) {
    if (!Number.isInteger(piece.chemosynthesisReadyTurn)) continue;
    if (piece.chemosynthesisReadyTurn > state.turn) continue;
    const cell = piece.chemosynthesisCell;
    delete piece.chemosynthesisCell;
    delete piece.chemosynthesisReadyTurn;
    if (
      !Number.isInteger(cell) ||
      square(piece.r, piece.c) !== cell ||
      !has(piece, "Quimiossíntese") ||
      terrain(state, piece.r, piece.c) !== "hostile" ||
      lethalHazardAt(state, piece.r, piece.c)
    )
      continue;
    state.chemicalHazards = (state.chemicalHazards ?? []).filter(
      (entry) => entry.cell !== cell,
    );
    if (Array.isArray(state.event?.hazards) && state.event.hazards.includes(cell)) {
      state.event.snapshots[cell] = "fertile";
      state.event.hazards = state.event.hazards.filter(
        (hazardCell) => hazardCell !== cell,
      );
    }
    state.board[cell] = "fertile";
    piece.chemosynthesisFertileCell = cell;
    matured++;
    log(
      state,
      `♨️ Quimiossíntese transformou ${coord(piece.r, piece.c)} em casa fértil.`,
    );
  }
  return matured;
}

function hadeanCellDistanceToCenter(r, c) {
  return Math.abs(r - 3.5) + Math.abs(c - 3.5);
}

function hadeanHostileTarget(state) {
  const neutral = [];
  for (let r = 2; r <= 5; r++)
    for (let c = 2; c <= 5; c++)
      if (
        hadeanCentralCell(r, c) &&
        state.board[square(r, c)] === "neutral"
      ) {
        const occupant = at(state, r, c);
        if (
          !occupant ||
          !Number.isInteger(occupant.chemosynthesisNeutralThroughTurn) ||
          occupant.chemosynthesisNeutralThroughTurn < state.turn
        )
          neutral.push({ r, c });
      }

  if (!neutral.length) return null;

  const exposedBasal = neutral.filter(({ r, c }) => {
    const piece = at(state, r, c);
    return !!piece && hadeanOuterCell(r, c) && !has(piece, "Quimiossíntese");
  });
  if (exposedBasal.length) return pick(state, exposedBasal);

  const hostile = new Set(
    state.board
      .map((terrainType, cell) => {
        const r = Math.floor(cell / 8),
          c = cell % 8;
        return terrainType === "hostile" && hadeanCentralCell(r, c)
          ? cell
          : null;
      })
      .filter((cell) => cell !== null),
  );

  if (!hostile.size) {
    const outer = neutral.filter(({ r, c }) => hadeanOuterCell(r, c));
    return pick(state, outer);
  }

  const frontier = neutral.filter(({ r, c }) =>
    [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ].some(
      ([rr, cc]) =>
        hadeanCentralCell(rr, cc) && hostile.has(square(rr, cc)),
    ),
  );
  if (!frontier.length) return pick(state, neutral);

  const bestDistance = Math.min(
      ...frontier.map(({ r, c }) => hadeanCellDistanceToCenter(r, c)),
    ),
    inward = frontier.filter(
      ({ r, c }) => hadeanCellDistanceToCenter(r, c) === bestDistance,
    ),
    occupied = inward.filter(({ r, c }) => !!at(state, r, c));
  return pick(state, occupied.length ? occupied : inward);
}

function scheduleHadeanChemosynthesis(state, piece) {
  if (
    state.geologicalStage !== "hadean" ||
    !piece ||
    !has(piece, "Quimiossíntese")
  )
    return false;
  const cell = square(piece.r, piece.c);
  if (state.board[cell] !== "hostile") return false;
  state.hadeanEnvironment ??= {
    hostileDeathExplained: false,
    fertileExplained: false,
    pendingFertility: [],
  };
  if (
    state.hadeanEnvironment.pendingFertility.some(
      (entry) => entry.pieceId === piece.id && entry.cell === cell,
    )
  )
    return true;
  state.hadeanEnvironment.pendingFertility.push({
    pieceId: piece.id,
    cell,
    dueTurn: state.turn + 1,
  });
  log(
    state,
    `♨️ Quimiossíntese começou a aproveitar a pressão química em ${coord(piece.r, piece.c)}; a casa ficará fértil no próximo turno.`,
  );
  return true;
}

function matureHadeanFertility(state) {
  if (state.geologicalStage !== "hadean" || !state.hadeanEnvironment)
    return 0;
  let matured = 0;
  state.hadeanEnvironment.pendingFertility =
    state.hadeanEnvironment.pendingFertility.filter((entry) => {
      if (entry.dueTurn > state.turn) return true;
      const piece = state.pieces.find(
        (candidate) =>
          candidate.id === entry.pieceId &&
          square(candidate.r, candidate.c) === entry.cell &&
          has(candidate, "Quimiossíntese"),
      );
      if (!piece || state.board[entry.cell] === "fertile") return false;
      state.board[entry.cell] = "fertile";
      piece.chemosynthesisFertileCell = entry.cell;
      state.hadeanTutorial.fertile = true;
      matured++;
      log(
        state,
        `♨️ Quimiossíntese transformou ${coord(piece.r, piece.c)} em casa fértil.`,
      );
      if (!state.hadeanEnvironment.fertileExplained)
        state.hadeanEnvironment.fertileExplained = true;
      return false;
    });
  return matured;
}

function applyHadeanHostileRisk(state, piece) {
  if (
    !piece ||
    terrain(state, piece.r, piece.c) !== "hostile" ||
    has(piece, "Quimiossíntese") ||
    piece.hadeanHostileDeathPending ||
    piece.hostileRiskRound === round(state)
  )
    return false;

  piece.hostileRiskRound = round(state);
  if (random(state) >= 1 / 2) return false;

  piece.hadeanHostileDeathPending = true;
  piece.lethalDeathRound = round(state) + 1;
  piece.lethalDeathReason = "casa hostil hadeana";
  log(
    state,
    `${OWNERS[piece.owner]}: a pressão hostil em ${coord(piece.r, piece.c)} determinou morte para o início da próxima rodada.`,
  );
  return true;
}

function advanceHadeanEnvironment(state) {
  if (
    state.geologicalStage !== "hadean" ||
    state.phase !== "move" ||
    !state.hadeanTutorial?.divided
  )
    return false;

  state.hadeanEnvironment ??= {
    hostileDeathExplained: false,
    fertileExplained: false,
    pendingFertility: [],
  };
  matureHadeanFertility(state);
  for (const piece of state.pieces)
    scheduleHadeanChemosynthesis(state, piece);
  for (const piece of state.pieces)
    applyHadeanHostileRisk(state, piece);

  const target = hadeanHostileTarget(state);
  if (!target) return false;
  const cell = square(target.r, target.c);
  state.board[cell] = "hostile";

  const piece = at(state, target.r, target.c);
  if (!piece) return true;

  if (scheduleHadeanChemosynthesis(state, piece)) return true;
  applyHadeanHostileRisk(state, piece);
  return true;
}

function tickArmRegeneration(state, owner) {
  for (const piece of state.pieces) {
    if (
      piece.owner !== owner ||
      !has(piece, "Regeneração de Braços") ||
      !Number.isInteger(piece.autotomyRecovery?.turnsRemaining)
    )
      continue;
    piece.autotomyRecovery.turnsRemaining--;
    if (piece.autotomyRecovery.turnsRemaining > 0) continue;
    const restoredRank = piece.autotomyRecovery.originalRank;
    piece.rank = restoredRank;
    piece.autotomyRecovery = null;
    log(
      state,
      `${OWNERS[piece.owner]}: 🦾 Regeneração de Braços restaurou a forma ${PIECES[restoredRank]}.`,
    );
    emitPassiveEffect(
      state,
      "Regeneração de Braços",
      `🦾 Regeneração completa: forma ${PIECES[restoredRank]} restaurada.`,
      { pieceId: piece.id, outcome: "restored-autotomy-form", value: restoredRank },
    );
  }
}

function markLethalOccupants(state) {
  let marked = 0;
  for (const piece of state.pieces) {
    if (!lethalHazardAt(state, piece.r, piece.c)) continue;
    if (markLethalDeath(state, piece, "ambiente letal")) marked++;
  }
  return marked;
}

function triggerHostileCorrosion(ctx) {
  const state = ctx.state;
  if (
    !conwayUnlocked(state) ||
    state.result ||
    eoarcheanOpeningBranchesPending(state)
  )
    return false;

  const stalledRounds = Math.max(
      0,
      round(state) - (state.lastSuccessfulCaptureRound ?? 0),
    ),
    stagnating = stalledRounds >= 18,
    periodic = state.turn >= 120 && state.turn % 5 === 0,
    passivePending = passiveProgressPending(state),
    offensiveOptions = offensiveActionCount(state),
    ecologicalResolutionDue =
      !passivePending &&
      ((state.turn >= 120 &&
        offensiveOptions <= 1 &&
        stalledRounds >= ECOLOGICAL_DOMAIN_LOW_PRESSURE_ROUNDS) ||
        (offensiveOptions === 0 &&
          stalledRounds >= ECOLOGICAL_DOMAIN_STALEMATE_ROUNDS));

  if (ecologicalResolutionDue) return false;

  if (!stagnating) {
    state.conwayStagnation = null;
    state.conwayWatchUntil = null;
  } else if (!state.conwayStagnation) {
    state.conwayStagnation = {
      startedTurn: state.turn,
      level: 1,
    };
  }

  const stagnationDue =
    stagnating &&
    (state.conwayWatchUntil === null ||
      state.conwayWatchUntil === undefined ||
      state.turn >= state.conwayWatchUntil);

  if (!periodic && !stagnationDue) return false;

  const changed = advanceHostileCorrosion(ctx);
  if (stagnating) state.conwayWatchUntil = state.turn + 5;

  const reason = periodic && stagnationDue
    ? `turno ${state.turn} e estagnação de ${stalledRounds} rodadas`
    : periodic
      ? `turno ${state.turn}`
      : `estagnação de ${stalledRounds} rodadas`;
  log(
    state,
    changed
      ? `🧬 Corrosão hostil remodelou o habitat por ${reason}.`
      : `🧬 Corrosão hostil manteve o padrão do habitat por ${reason}.`,
  );
  return true;
}

function advanceTurn(ctx) {
  const state = ctx.state;
  if (resolveNeurodivergentActionEnd(ctx)) return;
  const acting = state.current,
    before = state.turn;
  restoreExtremophyteFertility(state);
  clearLocomotionChain(state);
  state.partner = null;
  state.manipulation = null;
  state.building = null;
  state.domesticPlacement = null;
  state.socialDefense = null;
  state.radialReposition = null;
  state.serotoninReposition = null;
  state.phase = "move";
  for (const p of [...state.pieces])
    if (p.owner === acting && p.venom && p.venom.infectedTurn < before) {
      p.venom.remaining--;
      if (p.venom.remaining <= 0) {
        const cause = p.venom.source === "Peçonha" ? "Peçonha" : "Veneno";
        if (!ctx.kill(p.id, cause)) delete p.venom;
      }
    }
  tickParasitoidism(ctx, acting, before);
  tickRuminantRecovery(state, acting, before);
  tickArmRegeneration(state, acting);
  recoverEnergyAfterTurn(state, acting, before);
  for (const p of state.pieces) {
    moveDirection(p);
    if (
      p.owner === acting &&
      p.decompositionImmunity &&
      before >= p.decompositionImmunity.throughTurn
    )
      delete p.decompositionImmunity;
  }
  if (extinction(state)) return;
  recordPhotosynthesis(state, acting);
  recordExtremophyteAdaptation(state, acting);
  state.turn++;
  state.current = other(acting);
  markLethalOccupants(state);
  triggerHostileCorrosion(ctx);
  if (extinction(state)) return;
  for (const piece of state.pieces)
    if (
      Number.isInteger(piece.sleepingThroughTurn) &&
      piece.sleepingThroughTurn < state.turn
    )
      delete piece.sleepingThroughTurn;
  maturePostHadeanChemosynthesis(state);
  if (state.geologicalStage === "hadean")
    advanceHadeanEnvironment(state);
  else
    for (const piece of state.pieces)
      schedulePostHadeanChemosynthesis(state, piece);
  state.chemicalHazards = (state.chemicalHazards ?? []).filter(
    (entry) => entry.expiresTurn >= state.turn,
  );
  state.inkClouds = (state.inkClouds ?? []).filter(
    (entry) => entry.expiresTurn >= state.turn,
  );
  state.mineralRemnants = (state.mineralRemnants ?? []).filter(
    (entry) => entry.expiresRound >= round(state),
  );
  state.chemosynthesisExhausted = (state.chemosynthesisExhausted ?? []).filter(
    (entry) =>
      entry.eventKey ===
      (state.event
        ? `${state.event.id}:${state.event.startTurn ?? state.event.startRound ?? 0}`
        : "none"),
  );
  for (const piece of state.pieces)
    if (
      piece.broodParasite &&
      piece.broodParasite.expiresRound < round(state)
    )
      piece.broodParasite = null;
  tickWebs(state);
  matureWebs(state);
  state.trails = (state.trails ?? []).filter(
    (trail) => trail.expiresRound >= round(state),
  );
  tickSevereEventTurn(state);
  restoreAquaticFertility(state);
  state.fertileTraces = state.fertileTraces.filter(
    (t) => state.turn <= t.clearAfterTurn,
  );
  if (state.turn % 2 === 0) {
    tickReproduction(ctx);
    if (extinction(state)) return;
    tickEnvironment(ctx);
    if (extinction(state)) return;
    restoreExtremophyteFertility(state);
    tickDiseases(ctx);
    refreshHibernation(state);
    for (const p of [...state.pieces]) {
      const bufferedLethal =
        (p.eukaryoteBufferedTraits ?? []).includes("Mutação Letal") &&
        Number.isInteger(p.deleteriousDue) &&
        p.deleteriousDue <= round(state);
      if (bufferedLethal) {
        releaseEukaryoteBuffers(state, p, "lethal");
        continue;
      }
      if (has(p, "Mutação Letal") && p.deleteriousDue <= round(state))
        ctx.kill(p.id, "Mutação Letal");
    }
    for (const p of [...state.pieces])
      if (
        state.geologicalStage !== "hadean" &&
        (terrain(state, p.r, p.c) === "hostile" ||
          (!!organicResidueAt(state, p.r, p.c) &&
            organicResidueHazardousTo(p))) &&
        !dormant(state, p) &&
        !hibernationSheltersFromEnvironment(state, p) &&
        !(
          p.decompositionImmunity &&
          p.decompositionImmunity.cell === square(p.r, p.c) &&
          state.turn <= p.decompositionImmunity.throughTurn
        ) &&
        p.hostileRiskRound !== round(state)
      ) {
        const hostileTerrain = terrain(state, p.r, p.c) === "hostile";
        if (hostileTerrain && has(p, "Quimiossíntese")) {
          schedulePostHadeanChemosynthesis(state, p);
          continue;
        }
        p.hostileRiskRound = round(state);
        if (
          hostileHazardKills(
            state,
            p,
            hostileTerrain,
          )
        ) {
          const cell = square(p.r, p.c);
          const killed = ctx.kill(p.id, "casa hostil");
          if (killed && terrain(state, p.r, p.c) === "hostile")
            markCarcass(state, cell);
        }
      }
    if (!extinction(state)) applyNaturalDeaths(ctx);
    if (!extinction(state)) matureExtremophytes(state);
    if (!extinction(state)) checkPopulationClimate(ctx);
  }
  refreshMetagenesis(state);
  maturePhotosynthesis(state, state.current);
  recordExtremophyteAdaptation(state);
  if (!extinction(state) && resolveEcologicalDomain(state)) return;
  if (!extinction(state)) checkPopulation(state);
}
function actionCountFor(state, owner) {
  if (state.phase !== "move") return owner === state.current ? legalActions(state).length : 0;
  const current = state.current;
  state.current = owner;
  const count = legalActions(state).length;
  state.current = current;
  return count;
}

export function mutuallyBlocked(state) {
  return (
    state.phase === "move" &&
    actionCountFor(state, "blue") === 0 &&
    actionCountFor(state, "amber") === 0
  );
}

function recycleOccupiedOrganicResidue(state) {
  let recycled = 0;
  for (const piece of state.pieces) {
    if (!canPhotosynthesize(piece)) continue;
    const cell = square(piece.r, piece.c);
    if (!hasOrganicResidue(state, cell)) continue;
    consumeOrganicResidue(state, cell);
    setUnderlyingTerrain(state, cell, "fertile");
    log(
      state,
      `${OWNERS[piece.owner]}: 🟢 fezes recicladas tornaram ${coord(piece.r, piece.c)} fértil.`,
    );
    recycled++;
  }
  return recycled;
}

function resolveThanatosis(state) {
  let resolved = 0;
  for (const entry of [...state.thanatosis]) {
    const captor = state.pieces.find(
      (piece) => piece.id === entry.captorId,
    );
    if (captor && square(captor.r, captor.c) === entry.cell) continue;

    state.thanatosis = state.thanatosis.filter(
      (candidate) => candidate.piece.id !== entry.piece.id,
    );
    const r = Math.floor(entry.cell / 8),
      c = entry.cell % 8,
      occupied =
        !!at(state, r, c) ||
        !!eggAt(state, r, c) ||
        !!plantSeedAt(state, r, c) ||
        !!fragmentAt(state, r, c) ||
        !!barrierAt(state, r, c) ||
        !!lethalHazardAt(state, r, c);
    if (occupied || random(state) >= 1 / 4) {
      log(
        state,
        `${OWNERS[entry.piece.owner]}: ⚰️ Tanatose não conseguiu restabelecer a criatura em ${coord(r, c)}.`,
      );
      resolved++;
      continue;
    }

    const revived = entry.piece;
    revived.r = r;
    revived.c = c;
    revived.stationarySinceRound = round(state);
    state.carcasses = state.carcasses.filter(
      (carcass) => carcass.cell !== entry.cell,
    );
    state.pieces.push(revived);
    log(
      state,
      `${OWNERS[revived.owner]}: ⚰️ Tanatose permitiu o retorno em ${coord(r, c)}.`,
    );
    emitPassiveEffect(
      state,
      "Tanatose",
      "⚰️ Tanatose: a criatura retomou a atividade.",
      { pieceId: revived.id, outcome: "returned-from-thanatosis" },
    );
    resolved++;
  }
  return resolved;
}

function settle(ctx) {
  const state = ctx.state;
  resolveThanatosis(state);
  refreshEstivation(state);
  markLethalOccupants(state);
  recycleOccupiedOrganicResidue(state);
  if (
    state.result ||
    extinction(state) ||
    state.phase === "partner" ||
    state.phase === "manipulate" ||
    state.phase === "build" ||
    state.phase === "egg-placement" ||
    state.phase === "domestic-placement" ||
    state.phase === "social-defense" ||
    state.phase === "radial-reposition" ||
    state.phase === "serotonin-reposition"
  )
    return;

  refreshHibernation(state);
  if (mutuallyBlocked(state)) {
    resolveEcologicalDomain(state);
    return;
  }
  if (resolveEcologicalDomain(state)) return;

  if (
    legalActions(state).length ||
    canWaitForRest(state, state.current) ||
    canWaitForBirth(state, state.current)
  )
    return;

  const blocked = state.current;
  log(state, `${OWNERS[blocked]} passaram automaticamente por bloqueio.`);
  advanceTurn(ctx);
}
function clearLocomotionChain(state) {
  state.chain = null;
  state.chainTrait = null;
  state.chainOptions = [];
  state.chainOrigin = null;
}

function recordMovementTrail(state, piece, cells) {
  if (!has(piece, "Trilhas") || !Array.isArray(cells) || !cells.length) return;
  state.trails ??= [];
  const expiresRound = round(state) + 1;
  for (const point of cells) {
    const cell = Number.isInteger(point)
      ? point
      : square(point.r, point.c);
    const existing = state.trails.find(
      (trail) => trail.owner === piece.owner && trail.cell === cell,
    );
    if (existing) existing.expiresRound = expiresRound;
    else state.trails.push({ owner: piece.owner, cell, expiresRound });
  }
}

function offerLocomotionContinuation(
  state,
  piece,
  {
    second = false,
    bipedalism = false,
    tigmotaxia = false,
    sliding = false,
    recoilOrigin = null,
  } = {},
) {
  if (
    second ||
    !piece ||
    has(piece, "Mutação Disfuncional") ||
    has(piece, "Deficiência Motora") ||
    !state.pieces.some((candidate) => candidate.id === piece.id)
  )
    return false;

  const options = [];
  if (bipedalism && has(piece, "Bipedalismo")) options.push("Bipedalismo");
  if (tigmotaxia && has(piece, "Tigmotaxia")) options.push("Tigmotaxia");
  if (sliding && has(piece, "Deslizamento")) options.push("Deslizamento");
  if (recoilOrigin && has(piece, "Recuo") && has(piece, "Velocidade"))
    options.push("Recuo");
  if (!options.length) return false;

  state.chain = piece.id;
  state.chainOptions = [...new Set(options)];
  state.chainTrait =
    state.chainOptions.length === 1
      ? state.chainOptions[0]
      : "Locomoção Especial";
  state.chainOrigin = recoilOrigin ? { ...recoilOrigin } : null;
  if (movesFor(state, piece).length) return true;
  clearLocomotionChain(state);
  return false;
}

function completeMove(
  ctx,
  p,
  second,
  locomotion,
  continuation = {},
) {
  const state = ctx.state;
  if (extinction(state)) return;
  checkPopulationClimate(ctx);
  if (
    offerLocomotionContinuation(state, p, {
      second,
      bipedalism: locomotion,
      ...continuation,
    })
  )
    return;
  if (p.lastOwnEnergyExertionTurn === state.turn)
    applyAdipokineticRecovery(state, p);
  advanceTurn(ctx);
  settle(ctx);
}

function finishMovement(
  ctx,
  p,
  manipulation,
  second,
  locomotion,
  build = false,
  continuation = {},
) {
  const state = ctx.state;
  if (
    manipulation &&
    has(p, "Polegar Opositor") &&
    state.pieces.some((piece) => piece.id === p.id)
  ) {
    state.manipulation = {
      id: p.id,
      origin: manipulation.origin,
      terrain: manipulation.terrain,
      second,
      locomotion,
      build,
      movementContinuation: continuation,
    };
    state.phase = "manipulate";
    state.chain = null;
  state.chainTrait = null;
    if (manipulationTargets(state).length) return;
    state.manipulation = null;
    state.phase = "move";
  }
  if (
    build &&
    has(p, "Antropização") &&
    state.pieces.some((piece) => piece.id === p.id)
  ) {
    state.building = {
      id: p.id,
      second,
      locomotion,
      movementContinuation: continuation,
    };
    state.phase = "build";
    state.chain = null;
  state.chainTrait = null;
    if (constructionTargets(state).length) return;
    state.building = null;
    state.phase = "move";
  }
  completeMove(ctx, p, second, locomotion, continuation);
}

function deferReproductionPlacement(
  state,
  p,
  {
    manipulation = null,
    second = false,
    locomotion = false,
    build = false,
    movementContinuation = {},
  } = {},
) {
  const pending =
    state.phase === "domestic-placement"
      ? state.domesticPlacement
      : state.phase === "egg-placement"
        ? state.eggPlacement
        : null;
  if (!pending || pending.parentId !== p.id) return false;
  pending.continuation = {
    id: p.id,
    manipulation,
    second,
    locomotion,
    build,
    movementContinuation,
  };
  clearLocomotionChain(state);
  return true;
}
function resolveManipulation(ctx, action) {
  const state = ctx.state,
    pending = state.manipulation,
    p = state.pieces.find((piece) => piece.id === pending?.id);
  if (!pending || !p) throw Error("Manipulação indisponível.");
  if (action.type === "MANIPULATE") {
    const target = manipulationTargets(state).find(
      (cell) => cell.r === action.r && cell.c === action.c,
    );
    if (!target) throw Error("Escolha uma casa neutra adjacente.");
    state.board[pending.origin] = "neutral";
    state.board[square(target.r, target.c)] = pending.terrain;
    log(
      state,
      `${OWNERS[p.owner]}: ✋ terreno ${pending.terrain === "fertile" ? "fértil" : "hostil"} transferido para ${coord(target.r, target.c)}.`,
    );
  }
  state.manipulation = null;
  state.phase = "move";
  finishMovement(
    ctx,
    p,
    null,
    pending.second,
    pending.locomotion,
    pending.build ?? false,
    pending.movementContinuation ?? {},
  );
}

function resolveBuilding(ctx, action) {
  const state = ctx.state,
    pending = state.building,
    p = state.pieces.find((piece) => piece.id === pending?.id);
  if (!pending || !p) throw Error("Construção indisponível.");
  if (action.type === "BUILD") {
    const target = constructionTargets(state).find(
      (cell) => cell.r === action.r && cell.c === action.c,
    );
    if (!target) throw Error("Escolha uma casa vazia adjacente.");
    const cell = square(target.r, target.c);
    state.barriers.push(cell);
    log(
      state,
      `${OWNERS[p.owner]}: 🧔 barreira construída em ${coord(target.r, target.c)}.`,
    );
  }
  state.building = null;
  state.phase = "move";
  completeMove(
    ctx,
    p,
    pending.second,
    pending.locomotion,
    pending.movementContinuation ?? {},
  );
}

function sociableGroup(state, victim) {
  if (!victim || !has(victim, "Sociabilidade")) return [];
  const eligible = state.pieces.filter(
      (piece) =>
        piece.owner === victim.owner && has(piece, "Sociabilidade"),
    ),
    byId = new Map(eligible.map((piece) => [piece.id, piece])),
    seen = new Set([victim.id]),
    queue = [victim];
  while (queue.length) {
    const current = queue.shift(),
      luminous = bioluminescentPartner(state, current);
    for (const piece of eligible)
      if (
        !seen.has(piece.id) &&
        (distance(current, piece) === 1 || luminous?.id === piece.id)
      ) {
        seen.add(piece.id);
        queue.push(piece);
      }
  }
  return [...seen].map((id) => byId.get(id)).filter(Boolean);
}

function herdGroup(state, leader) {
  if (!leader || !has(leader, "Manada")) return [];
  const members = state.pieces.filter(
      (piece) => piece.owner === leader.owner && has(piece, "Manada"),
    ),
    byId = new Map(members.map((piece) => [piece.id, piece])),
    seen = new Set([leader.id]),
    queue = [leader];
  while (queue.length) {
    const current = queue.shift();
    for (const candidate of members)
      if (!seen.has(candidate.id) && distance(current, candidate) === 1) {
        seen.add(candidate.id);
        queue.push(candidate);
      }
  }
  return [...seen]
    .filter((id) => id !== leader.id)
    .map((id) => byId.get(id))
    .filter(Boolean);
}

function moveHerd(ctx, leader, followers, origin, target) {
  const state = ctx.state;
  if (!followers.length) return 0;
  const dr = Math.sign(target.r - origin.r),
    dc = Math.sign(target.c - origin.c);
  if (!dr && !dc) return 0;

  const ids = new Set(followers.map((piece) => piece.id)),
    proposals = followers
      .map((piece) => {
        const r = piece.r + dr,
          c = piece.c + dc,
          occupant = at(state, r, c);
        if (
          !inside(r, c) ||
          ecologicalDomainBlocked(state, piece.owner, r, c) ||
          eggAt(state, r, c) ||
          plantSeedAt(state, r, c) ||
          fragmentAt(state, r, c) ||
          barrierAt(state, r, c) ||
          lethalHazardAt(state, r, c) ||
          dormant(state, piece) ||
          (has(piece, "Locomoção Primitiva") &&
            !has(piece, "Locomoção Terrestre") &&
            terrain(state, r, c) !== "fertile") ||
          (occupant && !ids.has(occupant.id) && occupant.id !== leader.id)
        )
          return null;
        return { piece, r, c, occupant };
      })
      .filter(Boolean),
    byCell = new Map();
  for (const proposal of proposals) {
    const key = square(proposal.r, proposal.c),
      current = byCell.get(key);
    if (
      !current ||
      distance(proposal.piece, origin) < distance(current.piece, origin)
    )
      byCell.set(key, proposal);
  }
  let moving = [...byCell.values()],
    changed = true;
  while (changed) {
    changed = false;
    const movingIds = new Set(moving.map((entry) => entry.piece.id));
    const next = moving.filter(
      (entry) =>
        !entry.occupant ||
        entry.occupant.id === leader.id ||
        !ids.has(entry.occupant.id) ||
        movingIds.has(entry.occupant.id),
    );
    if (next.length !== moving.length) changed = true;
    moving = next;
  }

  for (const entry of moving)
    reactiveRelocation(
      ctx,
      entry.piece,
      entry.r,
      entry.c,
      "deslocamento por Manada",
    );

  if (moving.length)
    emitPassiveEffect(
      state,
      "Manada",
      `🦬 Manada deslocou ${moving.length} aliado(s).`,
      {
        pieceId: leader.id,
        outcome: "herd-movement",
        value: moving.length,
      },
    );
  return moving.length;
}

const SIZE_ORDER = Object.freeze({ small: 0, medium: 1, large: 2 });

function resolveMassPredation(ctx, predator, primaryVictim) {
  const state = ctx.state;
  if (
    !predator ||
    !primaryVictim ||
    !has(predator, "Predação em Massa") ||
    functionalSizeClass(predator) !== "large" ||
    SIZE_ORDER[functionalSizeClass(primaryVictim)] >=
      SIZE_ORDER[functionalSizeClass(predator)]
  )
    return 0;

  const candidates = state.pieces.filter(
    (piece) =>
      piece.owner !== predator.owner &&
      piece.id !== primaryVictim.id &&
      distance(piece, primaryVictim) === 1 &&
      SIZE_ORDER[functionalSizeClass(piece)] <
        SIZE_ORDER[functionalSizeClass(predator)],
  );
  let consumed = 0;
  for (const prey of candidates) {
    if (consumed >= 2) break;
    if (random(state) >= 0.5) continue;
    const cell = square(prey.r, prey.c);
    ctx.reserved.add(cell);
    const killed = ctx.kill(prey.id, "Predação em Massa", predator);
    ctx.reserved.delete(cell);
    if (!killed) continue;
    consumed++;
    markCarcass(state, cell);
  }
  if (consumed) {
    log(
      state,
      `${OWNERS[predator.owner]}: 🐋 Predação em Massa engolfou ${consumed} presa(s) adicional(is).`,
    );
    emitPassiveEffect(
      state,
      "Predação em Massa",
      `🐋 Predação em Massa: ${consumed} presa${consumed === 1 ? "" : "s"} adicional${consumed === 1 ? "" : "is"} engolfada${consumed === 1 ? "" : "s"}.`,
      {
        pieceId: predator.id,
        outcome: "mass-predation",
        value: consumed,
      },
    );
  }
  return consumed;
}

function matureWebs(state) {
  const now = round(state);
  for (const piece of state.pieces) {
    if (
      !has(piece, "Teia") ||
      piece.webTrapped ||
      !Number.isInteger(piece.stationarySinceRound) ||
      now - piece.stationarySinceRound < 5 ||
      piece.webCreatedStationarySinceRound === piece.stationarySinceRound
    )
      continue;
    state.webs = (state.webs ?? []).filter(
      (web) => web.sourceId !== piece.id,
    );
    state.webs.push({
      sourceId: piece.id,
      owner: piece.owner,
      cell: square(piece.r, piece.c),
      expiresRound: now + 6,
    });
    piece.webCreatedStationarySinceRound = piece.stationarySinceRound;
    log(
      state,
      `${OWNERS[piece.owner]}: 🕸️ Teia foi estabelecida em ${coord(piece.r, piece.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Teia",
      `🕸️ Teia estabelecida em ${coord(piece.r, piece.c)}.`,
      { pieceId: piece.id, outcome: "web-created" },
    );
  }
}

function tickWebs(state) {
  const now = round(state);
  state.webs = (state.webs ?? []).filter(
    (web) => web.expiresRound >= now,
  );
  for (const piece of state.pieces)
    if (
      piece.webTrapped &&
      !state.webs.some(
        (web) =>
          web.sourceId === piece.webTrapped.sourceId &&
          web.cell === piece.webTrapped.cell,
      )
    )
      piece.webTrapped = null;
}

function resolveBiologicalProjectile(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    target = biologicalProjectileTargets(state, piece).find(
      (candidate) => candidate.id === action.targetId,
    );
  if (!piece || !target) throw Error("Projétil Biológico indisponível.");

  const cell = square(target.r, target.c);
  state.chemicalHazards = (state.chemicalHazards ?? []).filter(
    (entry) => entry.cell !== cell,
  );
  state.chemicalHazards.push({
    sourceId: piece.id,
    owner: piece.owner,
    cell,
    expiresTurn: state.turn + 2,
  });
  spendEnergy(piece, reproductionEnergyCost(piece), state.turn);
  piece.lastEnergyActivityTurn = state.turn;
  log(
    state,
    `${OWNERS[piece.owner]}: 🪲 Projétil Biológico tornou ${coord(target.r, target.c)} temporariamente hostil.`,
  );
  emitPassiveEffect(
    state,
    "Projétil Biológico",
    `🪲 Projétil Biológico tornou ${coord(target.r, target.c)} hostil.`,
    { pieceId: piece.id, outcome: "temporary-hostility" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveElectricDischarge(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    target = electricDischargeTargets(state, piece).find(
      (candidate) => candidate.id === action.targetId,
    );
  if (!piece || !target) throw Error("Eletrodescarga indisponível.");

  const cell = square(target.r, target.c),
    killed = ctx.kill(target.id, "Eletrodescarga");
  if (killed) {
    markCarcass(state, cell);
    state.lastSuccessfulCaptureRound = round(state);
  }
  const cost = energyCapacity(piece);
  spendEnergy(piece, cost, state.turn);
  piece.lastEnergyActivityTurn = state.turn;
  log(
    state,
    `${OWNERS[piece.owner]}: ⚡ Eletrodescarga atingiu ${coord(target.r, target.c)} e consumiu toda a Energia disponível.`,
  );
  emitPassiveEffect(
    state,
    "Eletrodescarga",
    "⚡ Eletrodescarga consumiu toda a Energia disponível.",
    {
      pieceId: piece.id,
      outcome: killed ? "electrical-kill" : "electrical-hit",
      value: cost,
    },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveFeedingReach(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    option = feedingReachTargets(state, piece).find(
      (candidate) =>
        candidate.targetId === action.targetId &&
        candidate.landingR === action.landingR &&
        candidate.landingC === action.landingC &&
        candidate.trait === action.trait,
    ),
    victim = state.pieces.find(
      (candidate) => candidate.id === option?.targetId,
    );
  if (!piece || !option || !victim)
    throw Error("Alcance alimentar indisponível.");

  const origin = { r: piece.r, c: piece.c };
  state.movementTrace = {
    pieceId: piece.id,
    owner: piece.owner,
    rank: piece.rank,
    origin,
    path: (option.path ?? [[option.landingR, option.landingC]]).map(
      ([r, c]) => ({ r, c }),
    ),
    stop: { r: option.landingR, c: option.landingC },
    outcome: "moved",
    kind: "move",
    jumpedCell: null,
    knightCorrection: false,
  };
  const survived = reactiveRelocation(
    ctx,
    piece,
    option.landingR,
    option.landingC,
    `deslocamento por ${option.trait}`,
  );
  if (
    !survived ||
    !state.pieces.some((candidate) => candidate.id === piece.id)
  ) {
    advanceTurn(ctx);
    settle(ctx);
    return;
  }

  const victimCell = square(victim.r, victim.c),
    killed = ctx.kill(victim.id, option.trait, piece);
  if (killed) {
    state.lastSuccessfulCaptureRound = round(state);
    const feedingSite = grantPredationVivification(state, piece, victim);
    if (!feedingSite) markCarcass(state, victimCell);
    log(
      state,
      `${OWNERS[piece.owner]}: ${TRAITS[option.trait][0]} ${option.trait} capturou uma presa adjacente a partir de ${coord(piece.r, piece.c)}.`,
    );
    emitPassiveEffect(
      state,
      option.trait,
      `${TRAITS[option.trait][0]} ${option.trait} alcançou uma presa adjacente.`,
      { pieceId: piece.id, outcome: "feeding-reach-capture" },
    );
  }
  completeMove(ctx, piece, false, false);
}

function resolveExtendedCapture(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    option = extendedCaptureTargets(state, piece).find(
      (candidate) =>
        candidate.targetId === action.targetId &&
        candidate.trait === action.trait,
    ),
    victim = state.pieces.find(
      (candidate) => candidate.id === option?.targetId,
    );
  if (!piece || !option || !victim)
    throw Error("Captura por alcance corporal indisponível.");

  const bypassAll = option.queenBypass;
  if (bypassAll)
    emitNeutralizedPhysicalDefenses(state, piece, victim, {
      bypassAll: true,
      sourceTrait: option.trait,
    });
  else {
    emitNeutralizedPhysicalDefenses(state, piece, victim);
    const blockingTrait = contactCaptureBlockingTrait(
      state,
      piece,
      victim,
    );
    if (blockingTrait) {
      const icon = TRAITS[blockingTrait]?.[0] ?? "";
      emitPassiveEffect(
        state,
        blockingTrait,
        `${icon} ${blockingTrait} evitou a captura por ${option.trait}.`,
        {
          pieceId: victim.id,
          outcome: "prevented-extended-capture",
        },
      );
      finishFrustratedCapture(ctx, piece, blockingTrait, victim);
      return;
    }
    if (
      has(victim, "Pele grossa") &&
      !has(piece, "Presas") &&
      random(state) < 1 / 4
    ) {
      finishFrustratedCapture(ctx, piece, "Pele grossa", victim);
      return;
    }
    if (
      has(victim, "Madeira") &&
      !has(piece, "Roedor") &&
      random(state) < 1 / 4
    ) {
      finishFrustratedCapture(ctx, piece, "Madeira", victim);
      return;
    }
  }

  if (triggerInkEscape(ctx, piece, victim)) return;
  if (triggerAutotomy(ctx, piece, victim)) return;

  const victimCell = square(victim.r, victim.c),
    killed = ctx.kill(victim.id, option.trait, piece);
  if (killed) {
    state.lastSuccessfulCaptureRound = round(state);
    const feedingSite = grantPredationVivification(state, piece, victim);
    if (!feedingSite) markCarcass(state, victimCell);
    log(
      state,
      `${OWNERS[piece.owner]}: ${TRAITS[option.trait][0]} ${option.trait} capturou sem deslocamento em ${coord(victim.r, victim.c)}.`,
    );
    emitPassiveEffect(
      state,
      option.trait,
      `${TRAITS[option.trait][0]} ${option.trait} realizou uma captura estacionária.`,
      {
        pieceId: piece.id,
        outcome: "extended-capture",
      },
    );
  }
  completeMove(ctx, piece, false, false);
}

function resolveChemosynthesis(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    );
  if (!piece || !chemosynthesisAvailable(state, piece))
    throw Error("Quimiossíntese indisponível.");

  const cell = square(piece.r, piece.c),
    born = reproduce(ctx, piece, null, "Quimiossíntese", {
      forcedCount: 1,
      immediateDevelopment: true,
      resourceKind: "chemical",
    });
  if (born) {
    const eventHazard = state.event?.hazards?.includes(cell);
    state.board[cell] = "neutral";
    if (eventHazard) {
      const eventKey = `${state.event.id}:${state.event.startTurn ?? state.event.startRound ?? 0}`;
      state.chemosynthesisExhausted ??= [];
      if (
        !state.chemosynthesisExhausted.some(
          (entry) => entry.cell === cell && entry.eventKey === eventKey,
        )
      )
        state.chemosynthesisExhausted.push({ cell, eventKey });
    }
    log(
      state,
      `${OWNERS[piece.owner]}: ♨️ Quimiossíntese consumiu o ambiente químico em ${coord(piece.r, piece.c)} e gerou um descendente.`,
    );
    emitPassiveEffect(
      state,
      "Quimiossíntese",
      "♨️ Quimiossíntese converteu terreno hostil em energia reprodutiva.",
      {
        pieceId: piece.id,
        outcome: "chemosynthetic-reproduction",
        value: 1,
      },
    );
  }
  if (born > 0 && deferReproductionPlacement(state, piece)) return;
  advanceTurn(ctx);
  settle(ctx);
}

function resolveEstivation(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    );
  if (!piece || !estivationAvailable(state, piece))
    throw Error("Estivação indisponível.");

  piece.estivating = true;
  piece.estivationStartedTurn = state.turn;
  delete piece.estivationProtectionRound;
  clearEnergyStateForHibernation(piece);
  log(
    state,
    `${OWNERS[piece.owner]}: ☀️ Estivação iniciada em ${coord(piece.r, piece.c)}; metabolismo reduzido enquanto o terreno permanecer hostil.`,
  );
  emitPassiveEffect(
    state,
    "Estivação",
    "☀️ Estivação iniciada · risco hostil comum suspenso enquanto a criatura permanece inativa.",
    { pieceId: piece.id, outcome: "estivation-started" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveRhizome(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    target = rhizomeTargets(state, piece).find(
      (candidate) => candidate.r === action.r && candidate.c === action.c,
    );
  if (!piece || !target) throw Error("Rizoma indisponível.");
  const born = rhizome(ctx, piece, target);
  if (born) {
    log(
      state,
      `${OWNERS[piece.owner]}: 🫚 Rizoma propagou um clone até ${coord(target.r, target.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Rizoma",
      "🫚 Rizoma propagou um clone por corredor subterrâneo.",
      {
        pieceId: piece.id,
        outcome: "rhizome-clone",
        value: 1,
      },
    );
  }
  advanceTurn(ctx);
  settle(ctx);
}

function triggerInkEscape(ctx, attacker, victim) {
  const state = ctx.state;
  if (
    !victim ||
    !has(victim, "Tinta") ||
    round(state) < (victim.inkReadyRound ?? 0)
  )
    return false;
  const cells = proteanEscapeCells(state, victim);
  if (!cells.length) return false;

  if (distance(attacker, victim) === 1) {
    applyCnidocyteRetaliation(state, attacker, victim);
    inoculatePeconha(state, attacker, victim);
  }

  const cloudCells = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const r = victim.r + dr,
        c = victim.c + dc;
      if (inside(r, c)) cloudCells.push(square(r, c));
    }
  state.inkClouds = (state.inkClouds ?? []).filter(
    (entry) => entry.sourceId !== victim.id,
  );
  state.inkClouds.push({
    sourceId: victim.id,
    owner: victim.owner,
    cells: cloudCells,
    expiresTurn: state.turn + 2,
  });
  victim.inkReadyRound =
    round(state) + metabolicReproductionCooldown(victim);
  const escape = pick(state, cells);
  reactiveRelocation(ctx, victim, escape.r, escape.c, "fuga por Tinta");
  recordExertion(state, victim, { reactive: true });
  applyAdipokineticRecovery(state, victim);
  log(
    state,
    `${OWNERS[victim.owner]}: 🌫️ Tinta obscureceu a região e permitiu fuga para ${coord(escape.r, escape.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Tinta",
    "🌫️ Tinta obscureceu a região e abriu uma rota de fuga.",
    { pieceId: victim.id, outcome: "ink-escape" },
  );
  if (offerSerotoninReposition(ctx, attacker, "Tinta")) return true;
  advanceTurn(ctx);
  settle(ctx);
  return true;
}

function lowerAutotomyRank(piece) {
  if (!piece) return null;
  if (purePredatoryBranch(piece)) {
    if (piece.rank === 4) return null;
    if (piece.rank === 1) return 4;
    if (has(piece, "Artrópode"))
      return new Map([
        [2, 1],
      ]).get(piece.rank) ?? null;
    if (has(piece, "Molusco"))
      return new Map([
        [3, 2],
        [2, 4],
      ]).get(piece.rank) ?? null;
    return new Map([
      [5, 3],
      [3, 2],
      [2, 1],
    ]).get(piece.rank) ?? null;
  }
  if (piece.rank <= 0) return null;
  if (has(piece, "Artrópode")) {
    const lower = new Map([
      [4, 2],
      [2, 1],
      [1, 0],
    ]);
    return lower.get(piece.rank) ?? null;
  }
  return piece.rank - 1;
}

function triggerAutotomy(ctx, attacker, victim) {
  if (
    !victim ||
    !has(victim, "Autotomia") ||
    victim.autotomyRecovery
  )
    return false;
  const reducedRank = lowerAutotomyRank(victim);
  if (!Number.isInteger(reducedRank)) return false;
  const originalRank = victim.rank;
  victim.rank = reducedRank;
  victim.autotomyRecovery = {
    originalRank,
    ...(has(victim, "Regeneração de Braços")
      ? { turnsRemaining: 3 }
      : {}),
  };
  log(
    ctx.state,
    `${OWNERS[victim.owner]}: ✂️ Autotomia sacrificou a forma ${PIECES[originalRank]} e preservou a criatura como ${PIECES[reducedRank]}.`,
  );
  emitPassiveEffect(
    ctx.state,
    has(victim, "Regeneração de Braços") ? "Regeneração de Braços" : "Autotomia",
    has(victim, "Regeneração de Braços")
      ? "🦾 Regeneração iniciada: a forma original retorna em 3 turnos próprios."
      : `✂️ Autotomia: ${PIECES[originalRank]} sobreviveu como ${PIECES[reducedRank]}.`,
    {
      pieceId: victim.id,
      outcome: "autotomy-survival",
      value: has(victim, "Regeneração de Braços") ? 3 : reducedRank,
    },
  );
  finishFrustratedCapture(ctx, attacker, "Autotomia", victim);
  return true;
}

function executeMove(ctx, action) {
  const state = ctx.state,
    p = state.pieces.find(
      (x) => x.id === action.id && x.owner === state.current,
    );
  const matchingTargets = movesFor(state, p).filter(
      (t) => t.r === action.r && t.c === action.c,
    );
  let target =
      matchingTargets.find(
        (t) =>
          t.lateralSwapId ||
          t.escalationSwapId ||
          t.bioadhesionSwapId,
      ) ??
      matchingTargets.find((t) => t.cutaneous || t.vascular) ??
      matchingTargets[0];
  if (!target) throw Error("Escolha um destino disponível.");
  if (p.chromaticCrypsis) endChromaticCrypsis(state, p);
  if (target.hypermetamorphosis) {
    p.hypermetamorphosisReady = false;
    log(
      state,
      `${OWNERS[p.owner]}: 🐞 Hipermetamorfose usou a geometria dispersiva até ${coord(target.r, target.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Hipermetamorfose",
      "🐞 Hipermetamorfose consumiu a ação dispersiva.",
      { pieceId: p.id, outcome: "dispersal-used" },
    );
  }
  if (!target.stay) recordExertion(state, p);
  if (target.webEscape) {
    const trapped = p.webTrapped;
    state.webs = (state.webs ?? []).filter(
      (web) =>
        !(
          trapped &&
          web.sourceId === trapped.sourceId &&
          web.cell === trapped.cell
        ),
    );
    p.webTrapped = null;
    log(
      state,
      `${OWNERS[p.owner]}: 🕸️ a criatura gastou a ação para romper a Teia.`,
    );
    emitPassiveEffect(
      state,
      "Teia",
      "🕸️ A criatura rompeu a Teia e se libertou.",
      { pieceId: p.id, outcome: "escaped-web" },
    );
    advanceTurn(ctx);
    settle(ctx);
    return;
  }
  const webIndex = (target.path ?? []).findIndex(([r, c]) =>
    (state.webs ?? []).some(
      (web) =>
        web.owner !== p.owner &&
        web.cell === square(r, c) &&
        web.expiresRound >= round(state),
    ),
  );
  if (webIndex >= 0) {
    const [wr, wc] = target.path[webIndex],
      web = (state.webs ?? []).find(
        (entry) =>
          entry.owner !== p.owner &&
          entry.cell === square(wr, wc) &&
          entry.expiresRound >= round(state),
      ),
      finalCell = wr === target.r && wc === target.c;
    if (!finalCell)
      target = {
        ...target,
        r: wr,
        c: wc,
        path: target.path.slice(0, webIndex + 1),
        capture: false,
        cannibal: false,
        filialCannibal: false,
        matriphagy: false,
        eggCapture: null,
        seedCapture: null,
        fruitConsume: null,
        synzooCollect: null,
      };
    target.webTriggeredSourceId = web?.sourceId ?? null;
    target.noContinuation = true;
  }
  const movementDistance = distance(p, target),
    jumpedPiece = target.jumpedPieceId
      ? state.pieces.find((piece) => piece.id === target.jumpedPieceId)
      : null;
  state.movementTrace =
    !target.stay &&
    ((target.path?.length ?? 0) > 1 || movementDistance > 1)
      ? {
          pieceId: p.id,
          owner: p.owner,
          rank: p.rank,
          origin: { r: p.r, c: p.c },
          path: target.path.map(([r, c]) => ({ r, c })),
          stop: { r: target.r, c: target.c },
          outcome: "moved",
          kind: target.crawler
            ? "crawler"
            : target.escalation
              ? "escalation"
              : target.bioadhesion
                ? "bioadhesion"
                : target.arboreal
                  ? "arboreal"
                  : target.phoresy
                    ? "phoresy"
                    : target.serpentine
              ? "serpentine"
              : target.trail
                ? "trail"
                : target.lateral
                  ? "lateral"
                  : target.jet
              ? "jet"
              : target.jump
              ? "jump"
              : target.cephalization
                ? "cephalization"
                : target.echolocation
                  ? "echolocation"
                  : p.rank === 1 && movementDistance > 1
                  ? "knight"
                  : "move",
          jumpedCell: jumpedPiece
            ? { r: jumpedPiece.r, c: jumpedPiece.c }
            : null,
          knightCorrection: target.knightCorrection === true,
        }
      : null;
  if (target.cutaneous) {
    const resource = square(target.r, target.c);
    if (state.board[resource] !== "fertile")
      throw Error("Escolha uma casa fértil ortogonalmente adjacente.");
    const born = reproduce(ctx, p, null, "Respiração Cutânea", {
      resourceReproduction: true,
      resourceCell: resource,
      resourceKind: "fertile",
    });
    if (born) {
      consumeReproductionResource(state, p, resource);
      log(
        state,
        `${OWNERS[p.owner]}: 🐸 Respiração Cutânea consumiu ${coord(target.r, target.c)} à distância.`,
      );
    }
    if (born && deferReproductionPlacement(state, p)) return;
    completeMove(ctx, p, false, false);
    return;
  }
  if (target.mycorrhiza) {
    const resource = square(target.r, target.c);
    if (
      !has(p, "Micorrizas") ||
      terrain(state, target.r, target.c) !== "neutral" ||
      round(state) < (p.mycorrhizaReadyRound ?? 0)
    )
      throw Error("Micorrizas indisponíveis.");
    const born = reproduce(ctx, p, null, "Micorrizas", {
      resourceReproduction: true,
      resourceCell: resource,
      resourceKind: "mycorrhiza",
    });
    if (born) {
      p.mycorrhizaReadyRound = round(state) + 5;
      log(
        state,
        `${OWNERS[p.owner]}: 🧶 Micorrizas sustentaram Vivificação em ${coord(target.r, target.c)} sem alterar o terreno.`,
      );
      emitPassiveEffect(
        state,
        "Micorrizas",
        "🧶 Micorrizas permitiram Vivificação usando uma Casa Neutra.",
        {
          pieceId: p.id,
          outcome: "mycorrhizal-vivification",
          value: 5,
        },
      );
    }
    if (born && deferReproductionPlacement(state, p)) return;
    completeMove(ctx, p, false, false);
    return;
  }
  if (target.vascular) {
    const resource = square(target.r, target.c);
    if (state.board[resource] !== "fertile")
      throw Error("Escolha uma casa fértil adjacente.");
    const born = reproduce(ctx, p, null, "Traqueófitas", {
      resourceReproduction: true,
      resourceCell: resource,
      resourceKind: "fertile",
    });
    if (born) {
      consumeReproductionResource(state, p, resource);
      log(
        state,
        `${OWNERS[p.owner]}: 🪈 Traqueófitas consumiu ${coord(target.r, target.c)} à distância.`,
      );
    }
    if (born && deferReproductionPlacement(state, p)) return;
    completeMove(ctx, p, false, false);
    return;
  }
  if (target.haustoriumDrain) {
    const victim = at(state, target.r, target.c),
      cell = square(target.r, target.c);
    if (
      !victim ||
      victim.owner === p.owner ||
      !has(victim, "Fotossíntese") ||
      terrain(state, target.r, target.c) !== "fertile"
    )
      throw Error("Haustório exige uma planta inimiga sobre Casa Fértil adjacente.");
    consumeFertileTerrain(state, cell);
    restoreEnergy(p, 1);
    log(
      state,
      `${OWNERS[p.owner]}: 🪝 Haustório drenou a Casa Fértil sob ${coord(victim.r, victim.c)}; a planta hospedeira permaneceu viva.`,
    );
    emitPassiveEffect(
      state,
      "Haustório",
      "🪝 Haustório drenou a fertilidade do hospedeiro e recuperou 1 Energia.",
      {
        pieceId: p.id,
        outcome: "drained-host-fertility",
        value: 1,
      },
    );
    completeMove(ctx, p, false, false);
    return;
  }
  const second = state.chain === p.id,
    locomotion =
      has(p, "Bipedalismo") &&
      !second &&
      !target.noContinuation &&
      !target.capture &&
      !target.eggCapture &&
      !target.seedCapture &&
      !target.stay &&
      !at(state, target.r, target.c),
    botanicalPredation = target.botanicalPredation ?? null,
    landingCell = square(target.r, target.c),
    landingTerrain = terrain(state, target.r, target.c),
    stableLanding =
      !target.stay &&
      !state.event?.hazards.includes(landingCell) &&
      !hasOrganicResidue(state, landingCell) &&
      !carcassAt(state, target.r, target.c);
  let manipulation =
    stableLanding &&
    ["fertile", "hostile"].includes(landingTerrain) &&
    has(p, "Polegar Opositor")
      ? { origin: landingCell, terrain: landingTerrain }
      : null;
  harvest(state, p, p.r, p.c);
  if (has(p, "Escavador")) {
    const destroyed = [];
    for (const [r, c] of target.path) {
      const cell = square(r, c),
        built = state.barriers.includes(cell),
        natural = state.naturalBarriers.includes(cell);
      if (!built && !natural) continue;
      if (built)
        state.barriers = state.barriers.filter((barrier) => barrier !== cell);
      if (natural)
        state.naturalBarriers = state.naturalBarriers.filter(
          (barrier) => barrier !== cell,
        );
      destroyed.push(coord(r, c));
    }
    if (destroyed.length)
      log(
        state,
        `${OWNERS[p.owner]}: 🦡 Escavador perfurou barreira(s) em ${destroyed.join(", ")}.`,
      );
  }
  const moveOrigin = { r: p.r, c: p.c },
    herdFollowers =
      !second &&
      has(p, "Manada") &&
      !target.noContinuation &&
      !target.crawler &&
      !target.lateral &&
      !target.escalation &&
      !target.bioadhesion &&
      !target.arboreal &&
      !target.phoresy &&
      !target.serpentine &&
      !target.trail &&
      !target.tigmotaxis &&
      !target.sliding &&
      !target.recoil &&
      !target.capture &&
      !target.eggCapture &&
      !target.seedCapture &&
      !target.stay
        ? herdGroup(state, p)
        : [],
    landingVictim = at(state, target.r, target.c),
    landingPieceCapture = !!landingVictim && landingVictim.id !== p.id;
  for (const [r, c] of target.path)
    if (
      lethalHazardAt(state, r, c) &&
      (r !== target.r || c !== target.c) &&
      !has(p, "Voo") &&
      !target.arboreal &&
      !target.phoresy
    ) {
      if (state.movementTrace) {
        const stopIndex = state.movementTrace.path.findIndex(
          (cell) => cell.r === r && cell.c === c,
        );
        if (stopIndex >= 0)
          state.movementTrace.path = state.movementTrace.path.slice(
            0,
            stopIndex + 1,
          );
        state.movementTrace.stop = { r, c };
        state.movementTrace.outcome = "doomed-lethal";
      }
      leaveBacterialTrail(state, p, square(p.r, p.c));
      p.r = r;
      p.c = c;
      p.stationarySinceRound = round(state);
      p.webCreatedStationarySinceRound = null;
      exposePathogenCell(state, p);
      moveDirection(p);
      markLethalDeath(state, p, "deslocamento em ambiente letal");
      advanceTurn(ctx);
      settle(ctx);
      return;
    }
  for (const [r, c] of target.path)
    if (
      (terrain(state, r, c) === "hostile" ||
        (!!organicResidueAt(state, r, c) &&
          organicResidueHazardousTo(p))) &&
      !(
        landingPieceCapture &&
        r === target.r &&
        c === target.c
      ) &&
      !(
        (has(p, "Voo") || target.arboreal || target.phoresy) &&
        (r !== target.r || c !== target.c)
      ) &&
      !(
        p.decompositionImmunity &&
        p.decompositionImmunity.cell === square(r, c) &&
        state.turn <= p.decompositionImmunity.throughTurn
      )
    ) {
      emitTerrainTutorialTooltip(state, "hostile", p, r, c);
      if (hostileHazardKills(state, p, terrain(state, r, c) === "hostile")) {
        if (state.movementTrace) {
          const stopIndex = state.movementTrace.path.findIndex(
            (cell) => cell.r === r && cell.c === c,
          );
          if (stopIndex >= 0)
            state.movementTrace.path = state.movementTrace.path.slice(
              0,
              stopIndex + 1,
            );
          state.movementTrace.stop = { r, c };
          state.movementTrace.outcome = "died-hostile";
        }
        const killed = ctx.kill(p.id, "deslocamento em casa hostil");
        if (killed && terrain(state, r, c) === "hostile")
          markCarcass(state, square(r, c));
        advanceTurn(ctx);
        settle(ctx);
        return;
      }
    }
  if (
    !target.stay &&
    !landingPieceCapture &&
    (terrain(state, target.r, target.c) === "hostile" ||
      (!!organicResidueAt(state, target.r, target.c) &&
        organicResidueHazardousTo(p)))
  )
    p.hostileRiskRound = round(state);
  if (!target.stay && has(p, "Mutação Disfuncional"))
    p.lastMoveRound = round(state) + 1;

  if (target.recoil) {
    const recoilFrom = { r: p.r, c: p.c };
    recordMovementTrail(state, p, [
      recoilFrom,
      { r: target.r, c: target.c },
    ]);
    clearLocomotionChain(state);
    reactiveRelocation(
      ctx,
      p,
      target.r,
      target.c,
      "recuo após captura",
    );
    log(
      state,
      `${OWNERS[p.owner]}: 🐆 Recuo retornou de ${coord(recoilFrom.r, recoilFrom.c)} para ${coord(target.r, target.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Recuo",
      "🐆 Recuo devolveu o predador à posição de origem.",
      { pieceId: p.id, outcome: "returned-after-capture" },
    );
    advanceTurn(ctx);
    settle(ctx);
    return;
  }

  const alliedSwapId =
    target.lateralSwapId ??
    target.escalationSwapId ??
    target.bioadhesionSwapId ??
    null;
  if (alliedSwapId) {
    const ally = state.pieces.find(
      (piece) =>
        piece.id === alliedSwapId &&
        piece.owner === p.owner &&
        piece.id !== p.id,
    );
    if (!ally) throw Error("Troca locomotora indisponível.");
    const origin = { r: p.r, c: p.c },
      allyOrigin = { r: ally.r, c: ally.c },
      trait = target.escalation
        ? "Escansão"
        : target.bioadhesion
          ? "Bioadesão"
          : "Movimento Lateral",
      icon = target.escalation ? "🦥" : target.bioadhesion ? "🫠" : "🦀";
    recordMovementTrail(state, p, [
      origin,
      ...target.path.map(([r, c]) => ({ r, c })),
    ]);
    reactiveRelocation(
      ctx,
      ally,
      origin.r,
      origin.c,
      `troca por ${trait}`,
    );
    if (state.pieces.some((piece) => piece.id === p.id))
      reactiveRelocation(
        ctx,
        p,
        allyOrigin.r,
        allyOrigin.c,
        `troca por ${trait}`,
      );
    log(
      state,
      `${OWNERS[p.owner]}: ${icon} ${trait} trocou duas criaturas entre ${coord(origin.r, origin.c)} e ${coord(allyOrigin.r, allyOrigin.c)}.`,
    );
    emitPassiveEffect(
      state,
      trait,
      `${icon} ${trait} permitiu trocar de posição com um aliado.`,
      { pieceId: p.id, outcome: "allied-position-swap" },
    );
    clearLocomotionChain(state);
    advanceTurn(ctx);
    settle(ctx);
    return;
  }

  const victim = at(state, target.r, target.c),
    egg = eggAt(state, target.r, target.c),
    plantSeed = plantSeedAt(state, target.r, target.c),
    pieceCapture = !!victim && victim.id !== p.id,
    filialCannibalism = !!target.filialCannibal,
    matriphagy = !!target.matriphagy,
    cannibalism =
      pieceCapture &&
      victim.owner === p.owner &&
      has(p, "Canibalismo") &&
      !filialCannibalism &&
      !matriphagy,
    eggCapture = !!egg,
    seedCapture = !!plantSeed && target.seedCapture === plantSeed.id,
    fruitConsumption =
      !!plantSeed && target.fruitConsume === plantSeed.id,
    synzooCollection =
      !!plantSeed && target.synzooCollect === plantSeed.id,
    capture = pieceCapture || eggCapture || seedCapture,
    reactiveDefensesActive =
      !pieceCapture || !intoxicationResting(state, victim),
    cooperativeHunt =
      pieceCapture &&
      victim.owner !== p.owner &&
      cooperativeHunters(state, p, victim).length >= 2,
    suctionGrip =
      pieceCapture &&
      victim.owner !== p.owner &&
      distance(p, victim) === 1 &&
      has(p, "Ventosas Quimiotáteis");
  let aggressiveNeutralizedTrait = null;
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    has(victim, "Metagênese")
  )
    victim.metagenesisLastThreatRound = round(state);
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    !target.crawler &&
    has(victim, "Camuflagem") &&
    (has(p, "Visão Binocular") ||
      (has(p, "Visão Polarizada") && distance(p, victim) <= 2)) &&
    (
      distance(p, victim) > 1 ||
      (
        distance(p, victim) === 1 &&
        Math.abs(p.r - victim.r) === 1 &&
        Math.abs(p.c - victim.c) === 1 &&
        (has(victim, "Pelos") || has(victim, "Penas"))
      )
    )
  )
    emitPassiveEffect(
      state,
      has(p, "Visão Polarizada") && distance(p, victim) <= 2
        ? "Visão Polarizada"
        : "Visão Binocular",
      has(p, "Visão Polarizada") && distance(p, victim) <= 2
        ? "🧿 Visão Polarizada detectou a criatura camuflada."
        : "👀 Visão Binocular detectou Camuflagem.",
      { pieceId: p.id, outcome: "neutralized-camouflage" },
    );
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    parentalCareProtects(state, victim)
  ) {
    log(
      state,
      `${OWNERS[victim.owner]}: 🐠 Cuidado Parental protegeu a cria em ${coord(victim.r, victim.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Cuidado Parental",
      "🐠 Cuidado Parental protegeu a cria.",
      { pieceId: victim.id, outcome: "prevented-capture" },
    );
    finishFrustratedCapture(ctx, p, "Cuidado Parental", victim);
    return;
  }
  if (suctionGrip && reactiveDefensesActive) {
    const escapeCells = proteanEscapeCells(state, victim),
      blockedTrait =
        has(victim, "Simetria Radial") &&
        radialSymmetryEscapeCells(state, victim).length
          ? "Simetria Radial"
          : has(victim, "Ofuscamento por movimento") &&
        aggressiveNeutralizedTrait !== "Ofuscamento por movimento" &&
        movementDazzleReady(state, victim)
          ? "Ofuscamento por movimento"
          : has(victim, "Movimento proteano") &&
              aggressiveNeutralizedTrait !== "Movimento proteano" &&
              escapeCells.length &&
              !(
                has(p, "Interceptação preditiva") &&
                !inkCloudAt(state, p.r, p.c) &&
                !inkCloudAt(state, victim.r, victim.c)
              )
            ? "Movimento proteano"
            : has(victim, "Adrenalina") &&
                aggressiveNeutralizedTrait !== "Adrenalina" &&
                adrenalineEscapeCells(state, victim).length
              ? "Adrenalina"
              : has(victim, "Tinta") &&
                  round(state) >= (victim.inkReadyRound ?? 0) &&
                  escapeCells.length
                ? "Tinta"
                : null;
    if (blockedTrait)
      emitPassiveEffect(
        state,
        "Ventosas Quimiotáteis",
        `🫳 Ventosas agarraram a presa e impediram a fuga por ${blockedTrait}.`,
        {
          pieceId: p.id,
          outcome: "suppressed-reactive-escape",
        },
      );
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    (distance(p, victim) === 1 || target.cephalization)
  ) {
    const remnant = mineralRemnantAt(state, victim.r, victim.c);
    if (remnant) {
      state.mineralRemnants = state.mineralRemnants.filter(
        (entry) => entry !== remnant,
      );
      log(
        state,
        `🪨 O remanescente mineral em ${coord(victim.r, victim.c)} bloqueou a captura e se rompeu.`,
      );
      emitPassiveEffect(
        state,
        "Biomineralização",
        "🪨 O remanescente mineral bloqueou a captura de contato e se rompeu.",
        {
          pieceId: victim.id,
          outcome: "mineral-remnant-blocked-capture",
        },
      );
      finishFrustratedCapture(ctx, p, "Biomineralização", victim);
      return;
    }
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    has(victim, "Sismonastia") &&
    random(state) < 1 / 4
  ) {
    victim.sismonastiaClosedThroughTurn = state.turn + 1;
    log(
      state,
      `${OWNERS[victim.owner]}: ✔️ Sismonastia fechou estruturas e interrompeu a captura.`,
    );
    emitPassiveEffect(
      state,
      "Sismonastia",
      "✔️ Sismonastia bloqueou a captura; Fotossíntese expansiva e reprodução ficam suspensas no próximo turno próprio.",
      {
        pieceId: victim.id,
        outcome: "prevented-capture",
        value: 1,
      },
    );
    finishFrustratedCapture(ctx, p, "Sismonastia", victim);
    return;
  }
  if (
    pieceCapture &&
    reactiveDefensesActive &&
    has(victim, "Espinhos") &&
    cooperativeHunt
  )
    emitPassiveEffect(
      state,
      "Caça Cooperativa",
      "🐬 Caça Cooperativa neutralizou 🌵 Espinhos.",
      { pieceId: p.id, outcome: "neutralized-spines" },
    );
  if (
    pieceCapture &&
    reactiveDefensesActive &&
    has(victim, "Espinhos") &&
    !cooperativeHunt
  ) {
    const roll = random(state),
      threshold = retaliatoryDefenseChance(p, "Espinhos");
    if (
      has(p, "Osteodermos") &&
      roll >= threshold &&
      roll < 1 / 10
    )
      emitPassiveEffect(
        state,
        "Osteodermos",
        "🛡️ Osteodermos absorveram o impacto de 🌵 Espinhos.",
        { pieceId: p.id, outcome: "blocked-counterattack" },
      );
    if (roll < threshold) {
      const origin = square(p.r, p.c);
      ctx.kill(p.id, "defesa por Espinhos", victim);
      markCarcass(state, origin);
      log(
        state,
        `${OWNERS[victim.owner]}: 🌵 Espinhos matou o agressor durante a tentativa de captura.`,
      );
      emitPassiveEffect(
        state,
        "Espinhos",
        "🌵 Espinhos matou o agressor.",
        { pieceId: victim.id, outcome: "killed-attacker" },
      );
      advanceTurn(ctx);
      settle(ctx);
      return;
    }
  }
  if (
    pieceCapture &&
    reactiveDefensesActive &&
    has(victim, "Chifre") &&
    cooperativeHunt
  )
    emitPassiveEffect(
      state,
      "Caça Cooperativa",
      "🐬 Caça Cooperativa neutralizou 🫎 Chifre.",
      { pieceId: p.id, outcome: "neutralized-horn" },
    );
  if (
    pieceCapture &&
    reactiveDefensesActive &&
    has(victim, "Chifre") &&
    !cooperativeHunt &&
    has(p, "Carapaça")
  )
    emitPassiveEffect(
      state,
      "Carapaça",
      "🐚 Carapaça neutralizou 🫎 Chifre.",
      { pieceId: p.id, outcome: "neutralized-horn" },
    );
  if (
    pieceCapture &&
    reactiveDefensesActive &&
    has(victim, "Chifre") &&
    !cooperativeHunt &&
    !has(p, "Carapaça")
  ) {
    const roll = random(state),
      threshold = retaliatoryDefenseChance(p, "Chifre");
    if (
      has(p, "Osteodermos") &&
      roll >= threshold &&
      roll < 1 / 5
    )
      emitPassiveEffect(
        state,
        "Osteodermos",
        "🛡️ Osteodermos absorveram o impacto de 🫎 Chifre.",
        { pieceId: p.id, outcome: "blocked-counterattack" },
      );
    if (roll < threshold) {
      const origin = square(p.r, p.c);
      ctx.kill(p.id, "defesa por Chifre", victim);
      markCarcass(state, origin);
      log(
        state,
        `${OWNERS[victim.owner]}: 🫎 Chifre matou o agressor durante a tentativa de captura.`,
      );
      emitPassiveEffect(
        state,
        "Chifre",
        "🫎 Chifre matou o agressor.",
        { pieceId: victim.id, outcome: "killed-attacker" },
      );
      advanceTurn(ctx);
      settle(ctx);
      return;
    }
  }
  aggressiveNeutralizedTrait =
    pieceCapture && victim.owner !== p.owner && reactiveDefensesActive
      ? aggressiveMimicrySuppression(state, p, victim)
      : null;

  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    distance(p, victim) === 1 &&
    reactiveDefensesActive &&
    has(victim, "Simetria Radial") &&
    !suctionGrip &&
    aggressiveNeutralizedTrait !== "Simetria Radial" &&
    offerRadialReposition(ctx, p, victim)
  )
    return;

  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    has(victim, "Mimetismo") &&
    aggressiveNeutralizedTrait !== "Mimetismo"
  ) {
    const models = mimicryModels(state, p, victim);
    if (models.length && random(state) < 1 / 4) {
      const redirected = pick(state, models),
        victimOrigin = { r: victim.r, c: victim.c },
        redirectedOrigin = { r: redirected.r, c: redirected.c };
      victim.r = redirectedOrigin.r;
      victim.c = redirectedOrigin.c;
      redirected.r = victimOrigin.r;
      redirected.c = victimOrigin.c;
      const killed = ctx.kill(
        redirected.id,
        "captura desviada por Mimetismo",
        p,
        true,
      );
      if (killed) {
        const redirectedCell = square(victimOrigin.r, victimOrigin.c);
        markCarcass(state, redirectedCell);
      }
      log(
        state,
        `${OWNERS[victim.owner]}: 🥸 Mimetismo trocou o alvo por uma criatura do agressor em ${coord(victimOrigin.r, victimOrigin.c)}.`,
      );
      emitPassiveEffect(
        state,
        "Mimetismo",
        "🥸 Mimetismo confundiu a identidade do alvo.",
        { pieceId: victim.id, outcome: "redirected-capture" },
      );
      advanceTurn(ctx);
      settle(ctx);
      return;
    }
  }
  if (pieceCapture && victim.owner !== p.owner) {
    const group = sociableGroup(state, victim);
    if (group.length >= 4) {
      applyCnidocyteRetaliation(state, p, victim);
      state.socialDefense = {
        attackerId: p.id,
        victimId: victim.id,
        attackerOwner: p.owner,
        memberIds: group.map((piece) => piece.id),
      };
      state.current = victim.owner;
      state.phase = "social-defense";
      state.chain = null;
  state.chainTrait = null;
      return;
    }
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    nocturnalRound(state) &&
    has(victim, "Notívago") &&
    has(p, "Visão Noturna")
  )
    emitPassiveEffect(
      state,
      "Visão Noturna",
      "🦉 Visão Noturna neutralizou 🌙 Notívago.",
      { pieceId: p.id, outcome: "neutralized-nocturnal-evasion" },
    );
  const nocturnalEvasion =
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    aggressiveNeutralizedTrait !== "Notívago" &&
    nocturnalRound(state) &&
    has(victim, "Notívago") &&
    !has(p, "Visão Noturna");
  if (nocturnalEvasion) {
    if (random(state) < 1 / 2) {
      log(
        state,
        `${OWNERS[victim.owner]}: 🌙 Notívago escapou da captura durante a rodada noturna.`,
      );
      emitPassiveEffect(
        state,
        "Notívago",
        "🌙 Notívago evitou a captura.",
        { pieceId: victim.id, outcome: "prevented-capture" },
      );
      finishFrustratedCapture(ctx, p, "Notívago", victim);
      return;
    }
  } else if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    has(victim, "Exibição deimática") &&
    aggressiveNeutralizedTrait !== "Exibição deimática"
  ) {
    const cells = proteanEscapeCells(state, p);
    if (cells.length && random(state) < 1 / 4) {
      const retreat = pick(state, cells);
      applyCnidocyteRetaliation(state, p, victim);
      reactiveRelocation(
        ctx,
        p,
        retreat.r,
        retreat.c,
        "recuo por Exibição deimática",
      );
      log(
        state,
        `${OWNERS[victim.owner]}: 🐡 Exibição deimática fez o agressor recuar para ${coord(retreat.r, retreat.c)}.`,
      );
      emitPassiveEffect(
        state,
        "Exibição deimática",
        "🐡 Exibição deimática assustou o agressor.",
        { pieceId: victim.id, outcome: "repelled-attacker" },
      );
      advanceTurn(ctx);
      settle(ctx);
      return;
    }
  } else if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    has(victim, "Ofuscamento por movimento") &&
    !suctionGrip &&
    aggressiveNeutralizedTrait !== "Ofuscamento por movimento"
  ) {
    const cells = proteanEscapeCells(state, victim);
    if (movementDazzleReady(state, victim) && cells.length && random(state) < 1 / 4) {
      const escape = pick(state, cells);
      applyCnidocyteRetaliation(state, p, victim);
      reactiveRelocation(
        ctx,
        victim,
        escape.r,
        escape.c,
        "fuga por Ofuscamento por movimento",
      );
      recordExertion(state, victim, { reactive: true });
  applyAdipokineticRecovery(state, victim);
      log(
        state,
        `${OWNERS[victim.owner]}: 🦓 Ofuscamento por movimento desviou a criatura para ${coord(escape.r, escape.c)}.`,
      );
      emitPassiveEffect(
        state,
        "Ofuscamento por movimento",
        "🦓 Ofuscamento por movimento confundiu o agressor.",
        { pieceId: victim.id, outcome: "escaped-capture" },
      );
      advanceTurn(ctx);
      settle(ctx);
      return;
    }
  } else if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    has(victim, "Movimento proteano") &&
    !suctionGrip &&
    aggressiveNeutralizedTrait !== "Movimento proteano"
  ) {
    if (
      has(p, "Interceptação preditiva") &&
      !inkCloudAt(state, p.r, p.c) &&
      !inkCloudAt(state, victim.r, victim.c)
    ) {
      emitPassiveEffect(
        state,
        "Interceptação preditiva",
        "🐱 Interceptação preditiva antecipou o Movimento proteano.",
        { pieceId: p.id, outcome: "neutralized-protean-movement" },
      );
    } else {
      const cells = proteanEscapeCells(state, victim);
      if (cells.length && random(state) < 1 / 4) {
        const target = pick(state, cells);
        applyCnidocyteRetaliation(state, p, victim);
        reactiveRelocation(
          ctx,
          victim,
          target.r,
          target.c,
          "fuga por Movimento proteano",
        );
        recordExertion(state, victim, { reactive: true });
  applyAdipokineticRecovery(state, victim);
        log(
          state,
          `${OWNERS[victim.owner]}: 🦌 Movimento proteano desviou a criatura para ${coord(target.r, target.c)}.`,
        );
        emitPassiveEffect(
          state,
          "Movimento proteano",
          `🦌 Movimento proteano desviou a criatura para ${coord(target.r, target.c)}.`,
          { pieceId: victim.id, outcome: "escaped-capture" },
        );
        advanceTurn(ctx);
        settle(ctx);
        return;
      }
    }
  } else if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    has(victim, "Adrenalina") &&
    !suctionGrip &&
    aggressiveNeutralizedTrait !== "Adrenalina"
  ) {
    if (triggerAdrenalineEscape(ctx, p, victim)) return;
  } else if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    has(victim, "Velocidade") &&
    aggressiveNeutralizedTrait !== "Velocidade" &&
    !has(p, "Velocidade") &&
    random(state) < 1 / 4
  ) {
    log(
      state,
      `${OWNERS[victim.owner]}: 💨 Velocidade permitiu escapar da captura.`,
    );
    emitPassiveEffect(
      state,
      "Velocidade",
      "💨 Velocidade evitou a captura.",
      { pieceId: victim.id, outcome: "prevented-capture" },
    );
    finishFrustratedCapture(ctx, p, "Velocidade", victim);
    return;
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    (distance(p, victim) === 1 || target.cephalization)
  ) {
    emitNeutralizedPhysicalDefenses(state, p, victim);
    const blockingTrait = contactCaptureBlockingTrait(state, p, victim);
    if (blockingTrait) {
      const icon = TRAITS[blockingTrait]?.[0] ?? "";
      log(
        state,
        `${OWNERS[victim.owner]}: ${icon} ${blockingTrait} reduziu o sucesso da captura em ${coord(victim.r, victim.c)}.`,
      );
      emitPassiveEffect(
        state,
        blockingTrait,
        `${icon} ${blockingTrait} evitou a captura de contato.`,
        { pieceId: victim.id, outcome: "prevented-contact-capture" },
      );
      finishFrustratedCapture(ctx, p, blockingTrait, victim);
      return;
    }
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    has(victim, "Pele grossa") &&
    has(p, "Presas")
  )
    emitPassiveEffect(
      state,
      "Presas",
      "▽ Presas neutralizou 🦏 Pele grossa.",
      { pieceId: p.id, outcome: "neutralized-thick-skin" },
    );
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    has(victim, "Pele grossa") &&
    !has(p, "Presas") &&
    random(state) < 1 / 4
  ) {
    log(
      state,
      `${OWNERS[victim.owner]}: 🦏 Pele grossa resistiu à captura em ${coord(victim.r, victim.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Pele grossa",
      "🦏 Pele grossa bloqueou a captura.",
      { pieceId: victim.id, outcome: "prevented-capture" },
    );
    finishFrustratedCapture(ctx, p, "Pele grossa", victim);
    return;
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    has(victim, "Madeira") &&
    has(p, "Roedor")
  )
    emitPassiveEffect(
      state,
      "Roedor",
      "🦫 Roedor neutralizou 🪵 Madeira.",
      { pieceId: p.id, outcome: "neutralized-wood" },
    );
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    has(victim, "Madeira") &&
    !has(p, "Roedor") &&
    random(state) < 1 / 4
  ) {
    log(
      state,
      `${OWNERS[victim.owner]}: 🪵 Madeira resistiu à captura em ${coord(victim.r, victim.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Madeira",
      "🪵 Madeira bloqueou a captura.",
      { pieceId: victim.id, outcome: "prevented-capture" },
    );
    finishFrustratedCapture(ctx, p, "Madeira", victim);
    return;
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    monogamySurvivalBonus(state, victim) > 0 &&
    random(state) < monogamySurvivalBonus(state, victim)
  ) {
    log(
      state,
      `${OWNERS[victim.owner]}: 🐧 parceiro monogâmico adjacente ajudou a evitar a captura.`,
    );
    emitPassiveEffect(
      state,
      "Monogamia",
      "🐧 Monogamia ajudou a evitar a captura.",
      { pieceId: victim.id, outcome: "prevented-capture" },
    );
    finishFrustratedCapture(ctx, p, "Monogamia", victim);
    return;
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    juvenile(state, victim) &&
    (victim.biparentalGuardCharges ?? 0) > 0
  ) {
    victim.biparentalGuardCharges--;
    log(
      state,
      `${OWNERS[victim.owner]}: 🐧 proteção biparental absorveu a captura da cria.`,
    );
    emitPassiveEffect(
      state,
      "Monogamia",
      "🐧 Cuidado biparental absorveu a captura.",
      { pieceId: victim.id, outcome: "guarded-offspring" },
    );
    finishFrustratedCapture(ctx, p, "cuidado biparental", victim);
    return;
  }
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    reactiveDefensesActive &&
    !suctionGrip &&
    triggerInkEscape(ctx, p, victim)
  )
    return;
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    triggerAutotomy(ctx, p, victim)
  )
    return;
  if (
    pieceCapture &&
    victim.owner !== p.owner &&
    distance(p, victim) === 1 &&
    has(p, "Parasitoidismo") &&
    !parasitismEncapsulated(state, p) &&
    !p.parasitoidism &&
    !victim.parasitoidism &&
    !canPhotosynthesize(victim) &&
    !state.pieces.some(
      (candidate) => candidate.parasitoidism?.sourceId === p.id,
    )
  ) {
    const originalOwner = victim.owner;
    if (victim.pairedWithId) {
      const partner = state.pieces.find(
        (candidate) => candidate.id === victim.pairedWithId,
      );
      if (partner?.pairedWithId === victim.id) partner.pairedWithId = null;
      victim.pairedWithId = null;
    }
    const nacarizationProtected = nacarizationReady(state, victim);
    if (nacarizationProtected)
      triggerNacarization(state, victim, p, "o Parasitoidismo");
    victim.owner = p.owner;
    victim.pawnDir = p.owner === "blue" ? -1 : 1;
    victim.parasitoidism = {
      originalOwner,
      controllerOwner: p.owner,
      sourceId: p.id,
      remaining: nacarizationProtected ? 1 : 3,
      infectedTurn: state.turn,
      nacarizationProtected,
    };
    state.lastSuccessfulCaptureRound = round(state);
    log(
      state,
      nacarizationProtected
        ? `${OWNERS[p.owner]}: 🌀 Parasitoidismo assumiu o controle por apenas um turno em ${coord(victim.r, victim.c)} antes do encapsulamento.`
        : `${OWNERS[p.owner]}: 🌀 Parasitoidismo assumiu o controle temporário da criatura em ${coord(victim.r, victim.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Parasitoidismo",
      nacarizationProtected
        ? "🌀 Hospedeiro controlado por um turno; 🔮 Nacarização impedirá a fase letal."
        : "🌀 Hospedeiro controlado por três turnos antes da morte parasitoide.",
      {
        pieceId: p.id,
        outcome: "parasitoid-controlled-host",
        value: nacarizationProtected ? 1 : 3,
      },
    );
    advanceTurn(ctx);
    settle(ctx);
    return;
  }
  if (
    botanicalPredation === "Carnivoria" &&
    pieceCapture &&
    victim.owner !== p.owner
  ) {
    const victimCell = square(victim.r, victim.c);
    ctx.reserved.add(victimCell);
    const killed = ctx.kill(
      victim.id,
      "captura por Carnivoria",
      p,
      true,
      { consumed: true, suppressTanatosis: true },
    );
    if (killed) {
      p.carnivoryNutrition = true;
      log(
        state,
        `${OWNERS[p.owner]}: 🥓 Carnivoria consumiu uma criatura em ${coord(victim.r, victim.c)} e armazenou nutrientes.`,
      );
      emitPassiveEffect(
        state,
        "Carnivoria",
        "🥓 Carnivoria gerou reserva nutricional: próxima reprodução custa 2 Energia a menos.",
        {
          pieceId: p.id,
          outcome: "stored-carnivory-nutrition",
          value: 2,
        },
      );
    }
    ctx.reserved.delete(victimCell);
    completeMove(ctx, p, false, false);
    return;
  }
  ctx.reserved.add(square(target.r, target.c));
  let capturedEnemy = null,
    capturedPieceKilled = false;
  if (pieceCapture) {
    const killed = filialCannibalism
      ? ctx.kill(
          victim.id,
          "Canibalismo Filial",
          p,
          true,
          { consumed: true, suppressTanatosis: true },
        )
      : matriphagy
        ? ctx.kill(
            victim.id,
            "Matrifagia",
            p,
            true,
            { consumed: true, suppressTanatosis: true },
          )
        : ctx.kill(
            victim.id,
            cannibalism ? "canibalismo" : "captura",
            p,
            false,
            {
              suppressTanatosis:
                aggressiveNeutralizedTrait === "Tanatose",
            },
          );
    capturedPieceKilled = killed;
    if (killed && filialCannibalism) {
      const needed = Math.max(
        0,
        reproductionEnergyCost(p) - energyValue(p),
      );
      if (needed) restoreEnergy(p, needed);
      log(
        state,
        `${OWNERS[p.owner]}: 🐹 Canibalismo Filial restaurou Energia suficiente para nova reprodução.`,
      );
      emitPassiveEffect(
        state,
        "Canibalismo Filial",
        "🐹 Canibalismo Filial restaurou Energia reprodutiva.",
        { pieceId: p.id, outcome: "restored-reproductive-energy", value: needed },
      );
    }
    if (killed && matriphagy) {
      p.maturesRound = round(state);
      log(
        state,
        `${OWNERS[p.owner]}: 🕷️ Matrifagia levou a cria à maturidade sexual.`,
      );
      emitPassiveEffect(
        state,
        "Matrifagia",
        "🕷️ Matrifagia levou a cria à maturidade sexual.",
        { pieceId: p.id, outcome: "accelerated-maturity" },
      );
    }
    if (killed && victim.owner !== p.owner) {
      if (has(p, "Predação")) recordEarthUsage(state, "Predação");
      if (target.botanicalCapture === "Hemiepifitismo") {
        log(
          state,
          `${OWNERS[p.owner]}: 🧗 Hemiepifitismo suprimiu a planta hospedeira em ${coord(victim.r, victim.c)} e ocupou seu espaço.`,
        );
        emitPassiveEffect(
          state,
          "Hemiepifitismo",
          "🧗 Hemiepifitismo substituiu competitivamente uma planta inimiga.",
          {
            pieceId: p.id,
            outcome: "captured-photosynthetic-host",
          },
        );
      }
      if (target.cephalization) {
        log(
          state,
          `${OWNERS[p.owner]}: 📍 Cefalização converteu a busca dirigida em investida até ${coord(target.r, target.c)}.`,
        );
        emitPassiveEffect(
          state,
          "Cefalização",
          "📍 Cefalização permitiu uma investida de perseguição a duas casas.",
          { pieceId: p.id, outcome: "cephalization-pursuit-capture" },
        );
      }
      if (target.massRecruitment) {
        log(
          state,
          `${OWNERS[p.owner]}: 📣 Recrutamento em Massa coordenou a captura em ${coord(target.r, target.c)}.`,
        );
        emitPassiveEffect(
          state,
          "Recrutamento em Massa",
          "📣 Recrutamento em Massa ampliou o alcance da captura.",
          { pieceId: p.id, outcome: "collective-capture" },
        );
      }
      capturedEnemy = victim;
      state.lastSuccessfulCaptureRound = round(state);
        if (state.geologicalStage === "hadean")
        markHadeanTutorialStep(state, "captured");
    }
    manipulation = null;
  }
  if (eggCapture) state.eggs = state.eggs.filter((x) => x.id !== egg.id);
  if (seedCapture)
    state.plantSeeds = state.plantSeeds.filter((x) => x.id !== plantSeed.id);
  recordMovementTrail(state, p, [
    moveOrigin,
    ...target.path.map(([r, c]) => ({ r, c })),
  ]);
  leaveBacterialTrail(state, p, square(p.r, p.c));
  if (
    p.decompositionImmunity &&
    p.decompositionImmunity.cell !== square(target.r, target.c)
  )
    delete p.decompositionImmunity;
  p.r = target.r;
  p.c = target.c;
  if (p.rumination && p.rumination.block !== ruminationBlock(p))
    p.rumination = null;
  if (!target.stay) {
    p.stationarySinceRound = round(state);
    p.webCreatedStationarySinceRound = null;
  }
  if (lethalHazardAt(state, p.r, p.c)) {
    if (state.movementTrace) {
      state.movementTrace.stop = { r: p.r, c: p.c };
      state.movementTrace.outcome = "doomed-lethal";
    }
    ctx.reserved.delete(landingCell);
    markLethalDeath(state, p, "ambiente letal");
    advanceTurn(ctx);
    settle(ctx);
    return;
  }
  if (target.webTriggeredSourceId) {
    p.webTrapped = {
      sourceId: target.webTriggeredSourceId,
      cell: square(p.r, p.c),
    };
    log(
      state,
      `${OWNERS[p.owner]}: 🕸️ a criatura ficou presa na Teia em ${coord(p.r, p.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Teia",
      `🕸️ Teia prendeu a criatura em ${coord(p.r, p.c)}.`,
      { pieceId: p.id, outcome: "trapped-in-web" },
    );
  }
  exposePathogenCell(state, p);
  moveDirection(p);
  if (target.crawler) {
    log(
      state,
      `${OWNERS[p.owner]}: 🐌 Rastejante contornou o limite do habitat até ${coord(p.r, p.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Rastejante",
      "🐌 Rastejante contornou o limite do habitat.",
      { pieceId: p.id, outcome: "crossed-board-edge" },
    );
  }
  if (target.lateral) {
    log(state, `${OWNERS[p.owner]}: 🦀 Movimento Lateral alcançou ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Movimento Lateral", "🦀 Movimento Lateral percorreu a linha.", {
      pieceId: p.id,
      outcome: "lateral-movement",
    });
  }
  if (target.escalation) {
    log(state, `${OWNERS[p.owner]}: 🦥 Escansão percorreu verticalmente o habitat até ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Escansão", "🦥 Escansão percorreu verticalmente o habitat.", {
      pieceId: p.id,
      outcome: "vertical-movement",
    });
  }
  if (target.bioadhesion) {
    log(state, `${OWNERS[p.owner]}: 🫠 Bioadesão percorreu o perímetro até ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Bioadesão", "🫠 Bioadesão percorreu o perímetro do habitat.", {
      pieceId: p.id,
      outcome: "perimeter-movement",
      value: target.path.length,
    });
  }
  if (target.arboreal) {
    const supports = target.arborealSupportIds?.length ?? 0;
    log(state, `${OWNERS[p.owner]}: 🦧 Arborícola atravessou ${supports} criatura(s) fotossintética(s) aliada(s) até ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Arborícola", "🦧 Arborícola atravessou o dossel aliado.", {
      pieceId: p.id,
      outcome: "crossed-allied-canopy",
      value: supports,
    });
  }
  if (target.phoresy) {
    const carriers = target.phoresyCarrierIds?.length ?? 0;
    log(state, `${OWNERS[p.owner]}: 🐀 Forésia utilizou ${carriers} aliado(s) não fotossintético(s) como transporte até ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Forésia", "🐀 Forésia utilizou aliados como transporte.", {
      pieceId: p.id,
      outcome: "crossed-allied-carriers",
      value: carriers,
    });
  }
  if (target.serpentine) {
    log(state, `${OWNERS[p.owner]}: ⚕️ Serpenteamento percorreu uma linha horizontal adjacente até ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Serpenteamento", "⚕️ Serpenteamento contornou a geometria comum.", {
      pieceId: p.id,
      outcome: "serpentine-movement",
      value: target.path.length,
    });
  }
  if (target.trail) {
    log(state, `${OWNERS[p.owner]}: ⋯ Trilhas conduziu a criatura até ${coord(p.r, p.c)} e ampliou a rede.`);
    emitPassiveEffect(state, "Trilhas", "⋯ Trilhas foi percorrida e renovada.", {
      pieceId: p.id,
      outcome: "extended-trail",
    });
  }
  if (target.tigmotaxis) {
    log(state, `${OWNERS[p.owner]}: 🪳 Tigmotaxia continuou o movimento pela borda até ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Tigmotaxia", "🪳 Tigmotaxia contornou o canto.", {
      pieceId: p.id,
      outcome: "corner-continuation",
    });
  }
  if (target.sliding) {
    log(state, `${OWNERS[p.owner]}: 🦦 Deslizamento continuou até ${coord(p.r, p.c)}.`);
    emitPassiveEffect(state, "Deslizamento", "🦦 Deslizamento acrescentou um passo após a casa fértil.", {
      pieceId: p.id,
      outcome: "fertile-slide",
    });
  }
  if (
    herdFollowers.length &&
    !pieceCapture &&
    !eggCapture &&
    !seedCapture &&
    !target.stay
  )
    moveHerd(ctx, p, herdFollowers, moveOrigin, target);
  ctx.reserved.delete(landingCell);
  const cell = square(p.r, p.c);
  if (
    pieceCapture &&
    (landingTerrain === "hostile" ||
      (!!organicResidueAt(state, p.r, p.c) &&
        organicResidueHazardousTo(p))) &&
    !(
      p.decompositionImmunity &&
      p.decompositionImmunity.cell === cell &&
      state.turn <= p.decompositionImmunity.throughTurn
    )
  ) {
    emitTerrainTutorialTooltip(state, "hostile", p, p.r, p.c);
    p.hostileRiskRound = round(state);
    if (hostileHazardKills(state, p, landingTerrain === "hostile")) {
      const killed = ctx.kill(p.id, "casa hostil após captura");
      if (killed && terrain(state, p.r, p.c) === "hostile")
        markCarcass(state, cell);
      if (capturedPieceKilled) {
        markCarcass(state, cell);
      }
      advanceTurn(ctx);
      settle(ctx);
      return;
    }
  }

  if (capturedEnemy) resolveMassPredation(ctx, p, capturedEnemy);

  if (
    !pieceCapture &&
    stableLanding &&
    landingTerrain === "hostile" &&
    has(p, "Zoorremediação")
  ) {
    state.board[cell] = "neutral";
    log(
      state,
      `${OWNERS[p.owner]}: ✨ Zoorremediação neutralizou ${coord(p.r, p.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Zoorremediação",
      "✨ Zoorremediação neutralizou a casa hostil de chegada.",
      { pieceId: p.id, outcome: "neutralized-hostile-terrain" },
    );
  }
  if (fruitConsumption && plantSeed) {
    const trait =
        plantSeed.zoochory === "capsaicina" ? "Capsaicina" : "Endozoocoria",
      icon = plantSeed.zoochory === "capsaicina" ? "🌶️" : "🍎";
    plantSeed.transport = {
      kind: "endozoocoria",
      cell,
      releaseRound: round(state) + 1,
    };
    plantSeed.r = p.r;
    plantSeed.c = p.c;
    plantSeed.sprouting = false;
    plantSeed.sproutReadyRound = null;
    markOrganicResidue(
      state,
      cell,
      fecalPathogenDiseaseIdsForHost(state, p),
    );
    p.decompositionImmunity = {
      cell,
      throughTurn: state.turn + 2,
    };
    log(
      state,
      `${OWNERS[p.owner]}: ${icon} ${trait} foi consumida e dispersou uma semente em 💩.`,
    );
    emitPassiveEffect(
      state,
      trait,
      `${icon} ${trait} dispersou uma semente em 💩.`,
      { pieceId: p.id, outcome: "zoochory-consumed" },
    );
  }
  if (synzooCollection && plantSeed) {
    plantSeed.transport = {
      kind: "sinzoocoria",
      carrierId: p.id,
      releaseRound: round(state) + 3,
    };
    plantSeed.r = p.r;
    plantSeed.c = p.c;
    p.seeds = (p.seeds ?? 0) + 1;
    log(
      state,
      `${OWNERS[p.owner]}: 🌰 Sinzoocoria armazenou uma semente em Coletor.`,
    );
    emitPassiveEffect(
      state,
      "Sinzoocoria",
      "🌰 Sinzoocoria: Coletor armazenou a semente.",
      { pieceId: p.id, outcome: "zoochory-carried" },
    );
  }

  const fecesHere = hasOrganicResidue(state, cell),
    carcassHere = !!carcassAt(state, p.r, p.c),
    coprophagyContact =
      !capture &&
      !fruitConsumption &&
      fecesHere &&
      has(p, "Coprofagia"),
    recycledFeces =
      !capture &&
      !fruitConsumption &&
      fecesHere &&
      canPhotosynthesize(p);
  if (!capture && !fruitConsumption && fecesHere)
    exposeFecalResidue(state, p, cell, {
      ingestion: coprophagyContact,
    });
  if (recycledFeces) {
    consumeOrganicResidue(state, cell);
    if (state.event?.hazards.includes(cell))
      state.event.snapshots[cell] = "fertile";
    else state.board[cell] = "fertile";
    log(
      state,
      `${OWNERS[p.owner]}: 🟢 fezes recicladas tornaram ${coord(p.r, p.c)} fértil.`,
    );
  }
  const scavenging =
      !capture &&
      !recycledFeces &&
      carcassHere &&
      canConsumeCarcass(p),
    coprophagy =
      !recycledFeces &&
      coprophagyContact;
  if (
    !capture &&
    !fruitConsumption &&
    !synzooCollection &&
    !scavenging &&
    !coprophagy &&
    !recycledFeces
  )
    harvest(state, p, p.r, p.c);
  const collectorStay =
      !scavenging &&
      !coprophagy &&
      !fruitConsumption &&
      !synzooCollection &&
      has(p, "Coletor") &&
      target.stay &&
      p.seeds > 0,
    sharedBiofilmResource = biofilmResource(state, p),
    storedPredationEnergy =
      !!p.predationEnergy &&
      (has(p, "Predação") || has(p, "Mixotrofia")),
    fertileResource =
      !scavenging &&
      !coprophagy &&
      !recycledFeces &&
      !fruitConsumption &&
      !synzooCollection &&
      ((!capture &&
        terrain(state, p.r, p.c) === "fertile" &&
        (state.geologicalStage !== "hadean" || target.stay)) ||
        collectorStay ||
        (!!target.stay && !!sharedBiofilmResource)),
    fertile =
      fertileResource &&
      (canUseBasalFertility(state, p) || !!sharedBiofilmResource),
    sexualResourceHere =
      !scavenging &&
      !coprophagy &&
      !recycledFeces &&
      !capture &&
      !fruitConsumption &&
      !synzooCollection &&
      (
        storedPredationEnergy ||
        (canUseFertileResource(state, p) &&
          (terrain(state, p.r, p.c) === "fertile" || collectorStay)) ||
        !!sharedBiofilmResource
      ),
    predationCapture =
      capturedPieceKilled &&
      !!capturedEnemy &&
      predatoryVivificationAvailable(p, capturedEnemy);
  log(
    state,
    `${OWNERS[p.owner]}: ${coord(p.r, p.c)}${target.stay ? " · permanência" : ""}.`,
  );
  const sexualPartners = partnersFor(state, p);
  if (
    sexualResourceHere &&
    !p.autotomyRecovery &&
    has(p, "Reprodução Sexuada") &&
    !has(p, "Esterilidade") &&
    sexualPartners.length
  ) {
    state.phase = "partner";
    state.partner = {
      id: p.id,
      selectedIds: [],
      second,
      locomotion: false,
      collectorStay: false,
      predation: false,
      manipulation,
    };
    state.chain = null;
  state.chainTrait = null;
    if (has(p, "Acasalamento Preferencial")) {
      if (has(p, "Acasalamento Múltiplo") && sexualPartners.length > 1) {
        state.partner.selectedIds = [sexualPartners[0].id];
        choosePartner(ctx, sexualPartners[1].id);
      } else {
        choosePartner(ctx, sexualPartners[0].id);
      }
    }
    return;
  }
  if (collectorStay) p.seedUsedTurn = state.turn;
  const consumedOwnFertile =
      fertile &&
      !collectorStay &&
      terrain(state, p.r, p.c) === "fertile",
    consumedBiofilm =
      fertile &&
      !consumedOwnFertile &&
      !collectorStay &&
      !!target.stay &&
      !!sharedBiofilmResource,
    consumedFertile = consumedOwnFertile || consumedBiofilm;
  if (consumedOwnFertile)
    consumeReproductionResource(state, p, cell);
  else if (consumedBiofilm) {
    consumeReproductionResource(state, p, sharedBiofilmResource.cell);
    markBiofilmResourceUsed(state, sharedBiofilmResource);
    log(
      state,
      `${OWNERS[p.owner]}: 🌐 Biofilme compartilhou fertilidade da rede para reprodução.`,
    );
    emitPassiveEffect(
      state,
      "Biofilme",
      "🌐 Biofilme compartilhou uma Casa Fértil pela matriz comunitária.",
      { pieceId: p.id, outcome: "shared-fertile-resource" },
    );
  }
  const useStoredPredationEnergy =
    !capture &&
    target.stay &&
    storedPredationEnergy &&
    !has(p, "Reprodução Sexuada");
  let born = 0;
  const paedogenic = paedogenesisReady(state, p);
  if (fruitConsumption && plantSeed) {
    const capsaicinHair =
      plantSeed.zoochory === "capsaicina" && has(p, "Pelos");
    born = reproduce(ctx, p, null, "endozoocoria", {
      forcedCount: 1,
      resourceKind: "fruit",
      metabolicMultiplier: capsaicinHair ? 2 : 1,
    });
    if (born && capsaicinHair)
      emitPassiveEffect(
        state,
        "Capsaicina",
        "🌶️ Capsaicina dobrou o custo energético reprodutivo do consumidor.",
        {
          pieceId: p.id,
          outcome: "doubled-metabolic-recovery",
          value: 2,
        },
      );
  } else if (seedCapture) {
    born = reproduce(ctx, p, null, "granivoria", {
      resourceKind: "seed-prey",
    });
    const granivoryText = born
      ? `🐿️ Granívoro consumiu uma semente 🌰 e gerou ${born} descendente(s).`
      : "🐿️ Granívoro consumiu uma semente 🌰.";
    log(state, `${OWNERS[p.owner]}: ${granivoryText}`);
    emitPassiveEffect(state, "Granívoro", granivoryText, {
      pieceId: p.id,
      outcome: born ? "seed-fed-reproduction" : "consumed-seed",
      value: born,
    });
  } else if (eggCapture) {
    born = reproduce(ctx, p, null, "ovifagia", {
      forcedCount:
        paedogenic || !has(p, "Ovífagia") ? 1 : egg.brood.length,
      immediateDevelopment: true,
      paedogenesis: paedogenic,
      resourceKind: "egg",
    });
    log(
      state,
      `${OWNERS[p.owner]} consumiram um ovo com ${egg.brood.length} descendente(s).`,
    );
  } else if (scavenging) {
    born = reproduce(ctx, p, null, "necrofagia", {
      forcedCount:
        paedogenic || !has(p, "Necrófago") ? 1 : undefined,
      immediateDevelopment: paedogenic,
      paedogenesis: paedogenic,
      resourceKind: "carcass",
    });
    if (born) consumeCarcass(state, cell);
  } else if (coprophagy) {
    born = reproduce(ctx, p, null, "coprofagia", {
      forcedCount: 1,
      immediateDevelopment: paedogenic,
      paedogenesis: paedogenic,
      resourceKind: "feces",
    });
    if (born) consumeOrganicResidue(state, cell);
  } else if (cannibalism) {
    log(
      state,
      `${OWNERS[p.owner]}: 🐻‍❄️ Canibalismo consumiu um aliado sem gerar descendentes.`,
    );
  } else if (fertile || useStoredPredationEnergy) {
    const hadeanFirstFertileChild =
        state.geologicalStage === "hadean" &&
        fertile &&
        !state.pieces.some((piece) => (piece.generation ?? 0) > 0),
      hadeanCentralTarget = hadeanFirstFertileChild
        ? pick(
            state,
            [27, 28, 35, 36]
              .map((centralCell) => ({
                r: Math.floor(centralCell / 8),
                c: centralCell % 8,
              }))
              .filter((target) => !at(state, target.r, target.c)),
          )
        : null;
    born = reproduce(
      ctx,
      p,
      null,
      useStoredPredationEnergy ? "energia de predação" : "casa fértil",
      {
        fertileReproduction: !useStoredPredationEnergy && consumedFertile,
        forcedCount: hadeanFirstFertileChild
          ? 1
          : paedogenic
            ? 1
            : undefined,
        fixedPlacement: hadeanCentralTarget ?? undefined,
        immediateDevelopment: paedogenic,
        paedogenesis: paedogenic,
        trophicEfficiency:
          useStoredPredationEnergy && !!p.predationEnergyEfficient,
        resourceKind: useStoredPredationEnergy
          ? "prey"
          : collectorStay
            ? "seed"
            : "fertile",
        resourceProviderId: consumedFertile ? p.id : null,
        ignoreSuccessPressure: hadeanFirstFertileChild,
      },
    );
    if (
      born > 0 &&
      state.geologicalStage === "hadean" &&
      fertile
    )
      markHadeanTutorialStep(state, "divided");
    if (collectorStay && born) consumeCollectorSeed(state, p);
    if (useStoredPredationEnergy && born)
      consumePredationVivification(state, p);
  }
  if (predationCapture) grantPredationVivification(state, p, capturedEnemy);
  if (capturedPieceKilled && state.geologicalStage !== "hadean") {
    const captureCell = square(p.r, p.c),
      cannibalConsumption = cannibalism,
      fecalReproduction =
        cannibalConsumption && multicellularLineage(p);
    if (fecalReproduction)
      markOrganicResidue(
        state,
        captureCell,
        fecalPathogenDiseaseIdsForHost(state, p),
      );
    else if (!cannibalConsumption && !predationCapture) {
      markCarcass(state, captureCell);
    }
    if (!predationCapture)
      p.decompositionImmunity = {
        cell: captureCell,
        throughTurn: state.turn + 2,
      };
    if (fecalReproduction && canPhotosynthesize(p)) {
      consumeOrganicResidue(state, captureCell);
      if (state.event?.hazards.includes(captureCell))
        state.event.snapshots[captureCell] = "fertile";
      else state.board[captureCell] = "fertile";
      log(
        state,
        `${OWNERS[p.owner]}: 🟢 fezes recicladas tornaram ${coord(p.r, p.c)} fértil.`,
      );
    }
  }
  if (capturedEnemy) attemptHorizontalTransfer(state, p, capturedEnemy);
  const recoilOrigin =
      capturedPieceKilled &&
      capturedEnemy &&
      has(p, "Recuo") &&
      has(p, "Velocidade") &&
      distance(moveOrigin, target) === 1
        ? moveOrigin
        : null,
    movementContinuation = {
      tigmotaxia:
        born === 0 &&
        !second &&
        !target.noContinuation &&
        !capture &&
        !target.stay &&
        (p.r === 0 || p.r === 7) &&
        (p.c === 0 || p.c === 7),
      sliding:
        born === 0 &&
        !second &&
        !target.noContinuation &&
        !capture &&
        !target.stay &&
        landingTerrain === "fertile",
      recoilOrigin,
    },
    build =
      born > 0 && consumedFertile && has(p, "Antropização");
  if (
    born > 0 &&
    deferReproductionPlacement(state, p, {
      manipulation,
      second,
      locomotion: false,
      build,
      movementContinuation,
    })
  )
    return;
  finishMovement(
    ctx,
    p,
    manipulation,
    second,
    born > 0 ? false : locomotion,
    build,
    movementContinuation,
  );
}
function resolveHematophagy(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    target = hematophagyTargets(state, piece).find(
      (candidate) => candidate.id === action.targetId,
    );
  if (!piece || !target) throw Error("Hematofagia indisponível.");

  const repairing = !!piece.autotomyRecovery;
  target.hematophagyDepletedUntilRound = round(state) + 2;
  const result = reproduce(ctx, piece, null, "predação", {
    forcedCount: 1,
    resourceKind: "prey",
    trophicEfficiency: true,
  });
  if (repairing && result)
    emitPassiveEffect(
      state,
      "Hematofagia",
      "🩸 Hematofagia forneceu energia para regenerar a forma perdida.",
      {
        pieceId: piece.id,
        outcome: "blood-fed-autotomy-repair",
        value: 1,
      },
    );
  else if (result)
    emitPassiveEffect(
      state,
      "Hematofagia",
      "🩸 Hematofagia forneceu alimento para uma reprodução predatória.",
      {
        pieceId: piece.id,
        outcome: "blood-fed-reproduction",
        value: 1,
      },
    );
  else
    emitPassiveEffect(
      state,
      "Hematofagia",
      "🩸 Hematofagia alimentou a criatura, mas não houve prole.",
      { pieceId: piece.id, outcome: "blood-fed" },
    );
  log(
    state,
    `${OWNERS[piece.owner]}: 🩸 Hematofagia drenou o hospedeiro em ${coord(target.r, target.c)} sem matá-lo.`,
  );
  if (result > 0 && deferReproductionPlacement(state, piece)) return;
  completeMove(ctx, piece, false, false);
}

function broodParasiteProfile(piece) {
  return {
    owner: piece.owner,
    rank: piece.rank,
    traits: [...piece.traits],
    ancestry: [...(piece.ancestry ?? piece.traits ?? [])],
    genome: cloneGenome(piece.genome),
    mutations: piece.mutations ?? 0,
    generation: (piece.generation ?? 0) + 1,
    parentId: piece.id,
    parentIds: [piece.id],
  };
}

function resolveBroodParasitism(ctx, action) {
  const state = ctx.state,
    parasite = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    host = broodParasitismTargets(state, parasite).find(
      (candidate) => candidate.id === action.targetId,
    );
  if (!parasite || !host)
    throw Error("Parasitismo de Ninhada indisponível.");

  if (
    nacarizationReady(state, host) &&
    has(host, "Incubação")
  ) {
    triggerNacarization(state, host, parasite, "o Parasitismo de Ninhada");
    log(
      state,
      `${OWNERS[host.owner]}: 🪺 Incubação reconheceu a ninhada invasora e 🔮 Nacarização a encapsulou automaticamente.`,
    );
    emitPassiveEffect(
      state,
      "Incubação",
      "🪺 Incubação reconheceu a ninhada parasita sem consumir a ação do hospedeiro.",
      { pieceId: host.id, outcome: "auto-rejected-brood-parasite" },
    );
    advanceTurn(ctx);
    settle(ctx);
    return;
  }

  host.broodParasite = {
    parasiteId: parasite.id,
    parasiteOwner: parasite.owner,
    profile: broodParasiteProfile(parasite),
    expiresRound: round(state) + 3,
  };
  log(
    state,
    `${OWNERS[parasite.owner]}: 🪹 Parasitismo de Ninhada infiltrou ${coord(host.r, host.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Parasitismo de Ninhada",
    "🪹 Um ovo parasita foi infiltrado na próxima ninhada do hospedeiro.",
    { pieceId: parasite.id, outcome: "brood-parasitized" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveBroodParasiteRejection(ctx, action) {
  const state = ctx.state,
    host = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    );
  if (!canRejectBroodParasite(state, host))
    throw Error("Não há ovo parasita reconhecível para rejeitar.");
  host.broodParasite = null;
  log(
    state,
    `${OWNERS[host.owner]}: 🪺 Incubação reconheceu e rejeitou o ovo parasita.`,
  );
  emitPassiveEffect(
    state,
    "Incubação",
    "🪺 Incubação reconheceu e rejeitou o ovo parasita.",
    { pieceId: host.id, outcome: "rejected-brood-parasite" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveNicheBuild(ctx, action) {
  const state = ctx.state,
    p = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    ),
    target = nicheConstructionTargets(state, p).find(
      (cell) => cell.r === action.r && cell.c === action.c,
    );
  if (!p || !target)
    throw Error("Construtor de Nicho só pode erguer uma barreira ortogonal a partir de um canto.");
  const cell = square(target.r, target.c);
  state.barriers.push(cell);
  recordEarthUsage(state, "Construtor de Nicho");
  log(
    state,
    `${OWNERS[p.owner]}: 🧱 Construtor de Nicho criou uma barreira em ${coord(target.r, target.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Construtor de Nicho",
    "🧱 Construtor de Nicho criou uma barreira ortogonal.",
    { pieceId: p.id, outcome: "built-corner-barrier" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveBudding(ctx, action) {
  const state = ctx.state,
    p = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    );
  if (!canBud(state, p)) throw Error("Brotamento indisponível.");
  const born = bud(ctx, p);
  recordEarthUsage(state, "Brotamento");
  if (born)
    log(
      state,
      `${OWNERS[p.owner]}: 🪸 Brotamento produziu um descendente.`,
    );
  advanceTurn(ctx);
  settle(ctx);
}

function resolvePupation(ctx, action) {
  const state = ctx.state,
    p = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    );
  if (!canPupate(state, p)) throw Error("Metamorfose indisponível.");
  p.metamorphosisUsed = true;
  p.pupaUntilRound = round(state) + 1;
  log(
    state,
    `${OWNERS[p.owner]}: 🦋 entrou em pupa por uma rodada.`,
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveParasitism(ctx, action) {
  const state = ctx.state,
    p = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    );
  if (!canParasitize(state, p)) throw Error("Parasitismo indisponível.");

  if (!Number.isInteger(action.targetId))
    throw Error("Escolha uma criatura adversária adjacente para o Parasitismo.");
  const target = parasitismTargets(state, p).find(
    (candidate) => candidate.id === action.targetId,
  );
  if (!target)
    throw Error("Escolha uma criatura adversária adjacente para o Parasitismo.");
  if (nacarizationReady(state, target)) {
    const cell = square(target.r, target.c),
      degradedFertility = state.board[cell] === "fertile";
    if (degradedFertility) state.board[cell] = "neutral";
    triggerNacarization(state, target, p, "o Parasitismo");
    log(
      state,
      degradedFertility
        ? `${OWNERS[target.owner]}: 🔮 Nacarização conteve o ataque; a Casa Fértil em ${coord(target.r, target.c)} tornou-se Neutra.`
        : `${OWNERS[target.owner]}: 🔮 Nacarização conteve o ataque e preservou o habitat em ${coord(target.r, target.c)}.`,
    );
  } else {
    state.board[square(target.r, target.c)] = "hostile";
    log(
      state,
      `${OWNERS[p.owner]}: 🪱 Parasitismo atacou o habitat em ${coord(target.r, target.c)}.`,
    );
  }

  advanceTurn(ctx);
  settle(ctx);
}

function resolveMonocarpismStore(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    );
  if (!piece || !monocarpismStoreAvailable(state, piece))
    throw Error("Investimento de Monocarpismo indisponível.");
  const cost = reproductionEnergyCost(piece),
    nutritionUsed = !!piece.carnivoryNutrition,
    resource = consumeSexualResource(state, piece, null);
  if (!resource) throw Error("Monocarpismo exige um recurso reprodutivo.");
  if (!spendEnergy(piece, cost, state.turn))
    throw Error("Energia insuficiente para investir em Monocarpismo.");
  if (nutritionUsed) delete piece.carnivoryNutrition;
  piece.monocarpismCharges = Math.min(4, (piece.monocarpismCharges ?? 0) + 1);
  piece.lastEnergyActivityTurn = state.turn;
  log(
    state,
    `${OWNERS[piece.owner]}: 🕰️ Monocarpismo acumulou investimento reprodutivo ${piece.monocarpismCharges}/4.`,
  );
  emitPassiveEffect(
    state,
    "Monocarpismo",
    `🕰️ Investimento reprodutivo acumulado: ${piece.monocarpismCharges}/4.`,
    {
      pieceId: piece.id,
      outcome: "stored-monocarpic-investment",
      value: piece.monocarpismCharges,
    },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveMonocarpismBloom(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    );
  if (!piece || !monocarpismBloomAvailable(state, piece))
    throw Error("Floração monocárpica indisponível.");
  const charges = piece.monocarpismCharges ?? 0,
    born = monocarpicBloom(ctx, piece);
  if (!born) throw Error("Não há espaço para a floração monocárpica.");
  log(
    state,
    `${OWNERS[piece.owner]}: 🕰️ Floração monocárpica dispersou ${born} semente(s) a até três casas.`,
  );
  emitPassiveEffect(
    state,
    "Monocarpismo",
    `🕰️ Floração terminal liberou ${born} semente(s); a planta completou seu ciclo de vida.`,
    {
      pieceId: piece.id,
      outcome: "terminal-monocarpic-bloom",
      value: born,
    },
  );
  ctx.kill(piece.id, `Monocarpismo após ${charges} investimento(s)`, null);
  advanceTurn(ctx);
  settle(ctx);
}

function resolveNursing(ctx, action) {
  const state = ctx.state,
    parent = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    ),
    child = nursingTargets(state, parent).find(
      (candidate) => candidate.id === action.childId,
    );
  if (!parent || !child) throw Error("Escolha uma cria juvenil adjacente.");
  child.maturesRound = round(state);
  recordEarthUsage(state, "Lactação");
  log(
    state,
    `${OWNERS[parent.owner]}: 🐮 Lactação amadureceu a cria em ${coord(child.r, child.c)}.`,
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveDetoxification(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    );
  if (!piece || !detoxificationAvailable(state, piece))
    throw Error("Biotransformação Hepática indisponível.");
  const source = piece.venom?.source ?? "toxina";
  delete piece.venom;
  piece.hepaticDetoxReadyRound = round(state) + 4;
  log(
    state,
    `${OWNERS[piece.owner]}: ⚗️ Biotransformação Hepática eliminou ${source} e consumiu a ação.`,
  );
  emitPassiveEffect(
    state,
    "Biotransformação Hepática",
    "⚗️ Biotransformação Hepática eliminou o agente tóxico; a ação foi consumida.",
    {
      pieceId: piece.id,
      outcome: "hepatic-detoxification",
      value: 4,
    },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function consumeSexualResource(state, parent, mate) {
  const resource = sexualReproductionResource(state, parent, mate);
  if (!resource) return null;
  const provider = state.pieces.find((piece) => piece.id === resource.providerId);
  if (!provider) return null;
  if (resource.kind === "predation-energy") {
    if (!consumePredationVivification(provider)) return null;
  } else if (resource.kind === "fertile") {
    if (!consumeReproductionResource(state, provider, resource.cell)) return null;
  } else if (resource.kind === "biofilm") {
    if (!consumeReproductionResource(state, provider, resource.cell)) return null;
    markBiofilmResourceUsed(state, resource);
    log(
      state,
      `${OWNERS[parent.owner]}: 🌐 Biofilme compartilhou fertilidade da rede para reprodução sexuada.`,
    );
    emitPassiveEffect(
      state,
      "Biofilme",
      "🌐 Biofilme compartilhou uma Casa Fértil pela matriz comunitária.",
      { pieceId: parent.id, outcome: "shared-fertile-resource" },
    );
  } else {
    if (
      !has(provider, "Coletor") ||
      (provider.seeds ?? 0) <= 0 ||
      provider.seedUsedTurn === state.turn
    )
      return null;
    if (!consumeCollectorSeed(state, provider)) return null;
  }
  return resource;
}

function finishSpecialReproduction(ctx, parent, born, resource) {
  const state = ctx.state,
    build =
      born > 0 &&
      resource?.kind === "fertile" &&
      has(parent, "Antropização");
  if (
    born > 0 &&
    deferReproductionPlacement(state, parent, { build })
  )
    return;
  state.phase = "move";
  finishMovement(ctx, parent, null, false, false, build);
}

function resolveNitrogenFixation(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) =>
        candidate.id === action.id && candidate.owner === state.current,
    ),
    target = nitrogenFixationTargets(state, piece).find(
      (candidate) =>
        candidate.r === action.r && candidate.c === action.c,
    );
  if (!piece || !target)
    throw Error("Fixação de Nitrogênio indisponível.");
  const cell = square(target.r, target.c);
  setUnderlyingTerrain(state, cell, "fertile");
  recordEarthUsage(state, "Fixação de Nitrogênio");
  piece.nitrogenFixationReadyRound =
    round(state) + NITROGEN_FIXATION_COOLDOWN_ROUNDS;
  log(
    state,
    `${OWNERS[piece.owner]}: ☁️ Fixação de Nitrogênio tornou ${coord(target.r, target.c)} fértil.`,
  );
  emitPassiveEffect(
    state,
    "Fixação de Nitrogênio",
    "☁️ Fixação de Nitrogênio enriqueceu o ambiente e criou uma Casa Fértil.",
    {
      pieceId: piece.id,
      outcome: "fixed-nitrogen",
      value: NITROGEN_FIXATION_COOLDOWN_ROUNDS,
    },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveRadula(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) => candidate.id === action.id && candidate.owner === state.current,
    ),
    target = radulaTargets(state, piece).find(
      (candidate) => candidate.r === action.r && candidate.c === action.c,
    );
  if (!piece || !target) throw Error("Rádula indisponível.");
  consumeFertileTerrain(state, square(target.r, target.c));
  const before = energyValue(piece);
  restoreEnergy(piece, 2);
  piece.lastEnergyActivityTurn = state.turn;
  const gained = energyValue(piece) - before;
  log(
    state,
    `${OWNERS[piece.owner]}: 🪚 Rádula raspou ${coord(target.r, target.c)} e recuperou ${gained} Energia.`,
  );
  emitPassiveEffect(
    state,
    "Rádula",
    `🪚 Rádula raspou o substrato e recuperou ${gained} Energia.`,
    { pieceId: piece.id, outcome: "rasped-fertility", value: gained },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveByssusAttach(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) => candidate.id === action.id && candidate.owner === state.current,
    ),
    target = byssusTargets(state, piece).find(
      (candidate) => candidate.r === action.r && candidate.c === action.c,
    );
  if (!piece || !target) throw Error("Bisso indisponível.");
  if (!recordExertion(state, piece)) throw Error("Energia insuficiente para Bisso.");
  reactiveRelocation(ctx, piece, target.r, target.c, "fixação por Bisso");
  if (state.pieces.some((candidate) => candidate.id === piece.id)) {
    piece.byssusAttached = { cell: square(target.r, target.c) };
    log(
      state,
      `${OWNERS[piece.owner]}: 🧵 Bisso fixou a criatura ao substrato em ${coord(target.r, target.c)}.`,
    );
    emitPassiveEffect(
      state,
      "Bisso",
      "🧵 Bisso fixou a criatura ao substrato sem destruir a barreira.",
      { pieceId: piece.id, outcome: "attached-to-barrier" },
    );
  }
  advanceTurn(ctx);
  settle(ctx);
}

function resolveTentaclePull(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) => candidate.id === action.id && candidate.owner === state.current,
    ),
    option = tentacleTargets(state, piece).find(
      (candidate) => candidate.targetId === action.targetId,
    ),
    target = state.pieces.find(
      (candidate) => candidate.id === option?.targetId && candidate.owner !== piece?.owner,
    );
  if (!piece || !option || !target) throw Error("Tentáculo Preênsil indisponível.");
  if (!spendEnergy(piece, 1, state.turn)) throw Error("Energia insuficiente para Tentáculo Preênsil.");
  reactiveRelocation(
    ctx,
    target,
    option.landingR,
    option.landingC,
    "puxão por Tentáculo Preênsil",
  );
  if (state.pieces.some((candidate) => candidate.id === target.id))
    target.tentacleProtection = {
      sourceId: piece.id,
      throughTurn: state.turn + 1,
    };
  piece.tentacleReadyRound = round(state) + TENTACLE_COOLDOWN_ROUNDS;
  log(
    state,
    `${OWNERS[piece.owner]}: ➿ Tentáculo Preênsil puxou a presa para ${coord(option.landingR, option.landingC)}.`,
  );
  emitPassiveEffect(
    state,
    "Tentáculo Preênsil",
    "➿ Tentáculo puxou a presa; ela não pode contra-atacar este Molusco no próximo turno.",
    {
      pieceId: piece.id,
      outcome: "pulled-prey",
      value: TENTACLE_COOLDOWN_ROUNDS,
    },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveChromaticCrypsis(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) => candidate.id === action.id && candidate.owner === state.current,
    );
  if (!piece || !chromaticCrypsisAvailable(state, piece))
    throw Error("Cromatóforos Neurais indisponíveis.");
  piece.chromaticCrypsis = true;
  log(
    state,
    `${OWNERS[piece.owner]}: 🎨 Cromatóforos Neurais ativaram Cripsis Cromática.`,
  );
  emitPassiveEffect(
    state,
    "Cromatóforos Neurais",
    "🎨 Cripsis Cromática: a criatura não pode atacar nem ser atacada até sua próxima ação.",
    { pieceId: piece.id, outcome: "entered-chromatic-crypsis" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function endChromaticCrypsis(state, piece) {
  if (!piece?.chromaticCrypsis) return false;
  piece.chromaticCrypsis = false;
  piece.chromaticReadyRound = round(state) + CHROMATIC_COOLDOWN_ROUNDS;
  emitPassiveEffect(
    state,
    "Cromatóforos Neurais",
    "🎨 O padrão cromático retornou ao normal.",
    {
      pieceId: piece.id,
      outcome: "left-chromatic-crypsis",
      value: CHROMATIC_COOLDOWN_ROUNDS,
    },
  );
  return true;
}

function resolveChromaticWait(ctx, action) {
  const state = ctx.state,
    piece = state.pieces.find(
      (candidate) => candidate.id === action.id && candidate.owner === state.current,
    );
  if (!piece?.chromaticCrypsis) throw Error("Cripsis Cromática indisponível.");
  endChromaticCrypsis(state, piece);
  advanceTurn(ctx);
  settle(ctx);
}

function resolvePheromoneSignal(ctx, action) {
  const state = ctx.state,
    emitter = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    ),
    option = pheromoneTargets(state, emitter).find(
      (candidate) => candidate.targetId === action.targetId,
    ),
    target = state.pieces.find(
      (piece) => piece.id === option?.targetId && piece.owner === emitter?.owner,
    );
  if (!emitter || !option || !target)
    throw Error("Sinal de Feromônios indisponível.");

  target.r = option.r;
  target.c = option.c;
  target.lastMoveRound = round(state);
  target.stationarySinceRound = round(state);
  emitter.pheromoneReadyRound = round(state) + PHEROMONE_COOLDOWN_ROUNDS;
  log(
    state,
    `${OWNERS[emitter.owner]}: 👃 Feromônios orientaram um aliado até ${coord(target.r, target.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Feromônios",
    "👃 Feromônios: um aliado respondeu ao sinal químico.",
    {
      pieceId: emitter.id,
      outcome: "pheromone-guidance",
      value: PHEROMONE_COOLDOWN_ROUNDS,
    },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveBioluminescentLure(ctx, action) {
  const state = ctx.state,
    emitter = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    ),
    option = bioluminescentLureTargets(state, emitter).find(
      (candidate) => candidate.targetId === action.targetId,
    ),
    target = state.pieces.find(
      (piece) => piece.id === option?.targetId && piece.owner !== emitter?.owner,
    );
  if (!emitter || !option || !target)
    throw Error("Isca de Bioluminescência Predatória indisponível.");

  target.r = option.r;
  target.c = option.c;
  target.lastMoveRound = round(state);
  target.stationarySinceRound = round(state);
  emitter.bioluminescentLureReadyRound =
    round(state) + BIOLUMINESCENT_LURE_COOLDOWN_ROUNDS;
  log(
    state,
    `${OWNERS[emitter.owner]}: 🎣 Bioluminescência Predatória atraiu uma presa até ${coord(target.r, target.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Bioluminescência Predatória",
    "🎣 Bioluminescência Predatória: a isca luminosa atraiu a presa uma casa.",
    {
      pieceId: emitter.id,
      outcome: "lured-prey",
      value: BIOLUMINESCENT_LURE_COOLDOWN_ROUNDS,
    },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveParthenogenesis(ctx, action) {
  const state = ctx.state,
    parent = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    );
  if (!parent || !parthenogenesisAvailable(state, parent))
    throw Error("Partenogênese indisponível.");
  const resource = consumeSexualResource(state, parent, null);
  if (!resource) throw Error("Partenogênese precisa de um recurso fértil.");
  const born = reproduce(ctx, parent, null, "Partenogênese", {
    forcedCount: 1,
    fertileReproduction: resource.kind === "fertile",
    resourceKind: resource.kind,
    resourceProviderId: resource.providerId,
  });
  if (born)
    emitPassiveEffect(
      state,
      "Partenogênese",
      "♀️ Partenogênese gerou uma prole sem parceiro sexual.",
      { pieceId: parent.id, outcome: "asexual-fallback", value: born },
    );
  finishSpecialReproduction(ctx, parent, born, resource);
}

function resolveAggressiveMate(ctx, action) {
  const state = ctx.state,
    parent = state.pieces.find(
      (piece) =>
        piece.id === action.parentId && piece.owner === state.current,
    ),
    mate = aggressivePartnersFor(state, parent).find(
      (candidate) => candidate.id === action.id,
    );
  if (!parent || !mate) throw Error("Cópula Agressiva indisponível.");

  if (has(mate, "Cópula Agressiva")) {
    ctx.kill(
      parent.id,
      "contra-agressão por Cópula Agressiva",
      mate,
      true,
      { consumed: true, suppressTanatosis: true },
    );
    emitPassiveEffect(
      state,
      "Cópula Agressiva",
      "🦆 Cópula Agressiva encontrou resistência equivalente: o agressor morreu.",
      { pieceId: mate.id, outcome: "killed-aggressive-mate" },
    );
    advanceTurn(ctx);
    settle(ctx);
    return;
  }

  const resource = consumeSexualResource(state, parent, null);
  if (!resource)
    throw Error("Cópula Agressiva precisa de um recurso fértil do atacante.");
  const born = reproduce(ctx, parent, mate, "Cópula Agressiva", {
    forcedCount: 1,
    fertileReproduction: resource.kind === "fertile",
    resourceKind: resource.kind,
    resourceProviderId: resource.providerId,
  });
  if (born) {
    log(
      state,
      `${OWNERS[parent.owner]}: 🦆 Cópula Agressiva gerou uma prole usando um parceiro adversário.`,
    );
    emitPassiveEffect(
      state,
      "Cópula Agressiva",
      "🦆 Cópula Agressiva gerou uma prole usando um parceiro adversário.",
      { pieceId: parent.id, outcome: "aggressive-mating", value: born },
    );
  }
  finishSpecialReproduction(ctx, parent, born, resource);
}

function resolveDirectPartner(ctx, action) {
  const state = ctx.state,
    p = state.pieces.find(
      (piece) =>
        piece.id === action.parentId &&
        piece.owner === state.current,
    ),
    candidates = partnersFor(state, p),
    compatibleCandidates = partnersFor(state, p, { requireResource: false });
  if (
    !p ||
    (state.chain && state.chain !== p.id) ||
    !candidates.length
  )
    throw Error("Reprodução sexuada indisponível.");
  const requested = candidates.find((candidate) => candidate.id === action.id);
  if (!requested) throw Error("Escolha um parceiro destacado.");
  const firstMate = has(p, "Acasalamento Preferencial")
    ? candidates[0]
    : requested;
  const second = state.chain === p.id;
  state.phase = "partner";
  state.partner = {
    id: p.id,
    selectedIds: [],
    second,
    locomotion: false,
    collectorStay: false,
    predation: false,
    manipulation: null,
  };
  state.chain = null;
  state.chainTrait = null;
  if (
    has(p, "Acasalamento Múltiplo") &&
    compatibleCandidates.some((candidate) => candidate.id !== firstMate.id)
  ) {
    state.partner.selectedIds = [firstMate.id];
    if (has(p, "Acasalamento Preferencial")) {
      const secondMate = compatibleCandidates.find(
        (candidate) => candidate.id !== firstMate.id,
      );
      choosePartner(ctx, secondMate.id);
    }
    return;
  }
  choosePartner(ctx, firstMate.id);
}

function choosePartner(ctx, id) {
  const state = ctx.state,
    pending = state.partner,
    p = state.pieces.find((x) => x.id === pending.id),
    selectedIds = pending.selectedIds ?? [],
    mate = partnersFor(state, p, {
      requireResource: selectedIds.length === 0,
    }).find((x) => x.id === id && !selectedIds.includes(x.id));
  if (!mate) throw Error("Escolha um parceiro destacado.");
  if (
    has(p, "Acasalamento Múltiplo") &&
    selectedIds.length === 0 &&
    partnersFor(state, p, { requireResource: false }).some(
      (candidate) => candidate.id !== mate.id,
    )
  ) {
    pending.selectedIds = [mate.id];
    return;
  }
  const firstMate = selectedIds.length
      ? state.pieces.find((candidate) => candidate.id === selectedIds[0])
      : mate,
    secondMate = selectedIds.length ? mate : null;
  if (!firstMate) throw Error("Parceiro inicial indisponível.");
  const resource = consumeSexualResource(state, p, firstMate);
  if (!resource) throw Error("O casal precisa de um recurso fértil disponível.");
  const sexualCannibalism = has(p, "Canibalismo Sexual"),
    born = reproduce(
      ctx,
      p,
      firstMate,
      sexualCannibalism
        ? "Canibalismo Sexual"
        : secondMate
          ? "acasalamento múltiplo"
          : "reprodução sexuada",
      {
        forcedCount: sexualCannibalism ? 2 : undefined,
        fertileReproduction: resource.kind === "fertile",
        additionalMate: sexualCannibalism ? null : secondMate,
        resourceKind: resource.kind,
        resourceProviderId: resource.providerId,
      },
    );
  if (
    born > 0 &&
    has(p, "Mimetismo Sexual") &&
    distance(p, firstMate) > 1
  ) {
    const bridge = sexualMimicryBridge(state, p, firstMate);
    if (bridge) {
      log(
        state,
        `${OWNERS[p.owner]}: 😏 Mimetismo Sexual usou um Artrópode como ponte de polinização.`,
      );
      emitPassiveEffect(
        state,
        "Mimetismo Sexual",
        "😏 Um Artrópode ampliou a área disponível para Reprodução Sexuada.",
        {
          pieceId: p.id,
          outcome: "arthropod-pollination-bridge",
          value: bridge.id,
        },
      );
    }
  }
  if (sexualCannibalism) {
    ctx.kill(
      firstMate.id,
      "Canibalismo Sexual",
      p,
      true,
      { consumed: true, suppressTanatosis: true },
    );
    emitPassiveEffect(
      state,
      "Canibalismo Sexual",
      `𒌐 Canibalismo Sexual consumiu o parceiro e gerou ${born} prole(s).`,
      { pieceId: p.id, outcome: "consumed-sexual-partner", value: born },
    );
  }
  state.partner = null;
  if (
    born > 0 &&
    deferReproductionPlacement(state, p, {
      manipulation: pending.manipulation ?? null,
      second: pending.second,
      locomotion: pending.locomotion,
      build:
        born > 0 &&
        resource.kind === "fertile" &&
        has(p, "Antropização"),
    })
  )
    return;
  state.phase = "move";
  finishMovement(
    ctx,
    p,
    pending.manipulation ?? null,
    pending.second,
    pending.locomotion,
    born > 0 &&
      resource.kind === "fertile" &&
      has(p, "Antropização"),
  );
}
function resolveDomesticPlacement(ctx, action) {
  const state = ctx.state,
    pending = state.domesticPlacement,
    target = domesticPlacementTargets(state).find(
      (cell) => cell.r === action.r && cell.c === action.c,
    );
  if (!pending || !target)
    throw Error("Escolha uma casa vazia destacada para o descendente.");
  const continuation = pending.continuation,
    parent = state.pieces.find((piece) => piece.id === pending.parentId),
    placed = placePendingDomesticChild(state, target.r, target.c);
  if (!placed) throw Error("Posicionamento domesticado indisponível.");
  log(
    state,
    `${OWNERS[placed.child.owner]}: ${has(placed.child, "Plantas Domesticadas") ? "🌾" : "🐖"} descendente domesticado posicionado em ${coord(placed.child.r, placed.child.c)}.`,
  );
  if (placed.remaining && domesticPlacementTargets(state).length) return;
  if (placed.remaining)
    log(
      state,
      `${OWNERS[pending.owner]}: ${placed.remaining} descendente(s) domesticado(s) não encontraram casa vazia a até duas casas e foram perdidos.`,
    );
  state.domesticPlacement = null;
  state.phase = "move";
  const semelparityDeath = parent
    ? resolveSemelparityDeath(ctx, parent)
    : false;
  if (parent && continuation && !semelparityDeath)
    finishMovement(
      ctx,
      parent,
      continuation.manipulation ?? null,
      continuation.second ?? false,
      continuation.locomotion ?? false,
      continuation.build ?? false,
      continuation.movementContinuation ?? {},
    );
  else {
    advanceTurn(ctx);
    settle(ctx);
  }
}

function resolveRadialReposition(ctx, action) {
  const state = ctx.state,
    pending = state.radialReposition,
    victim = state.pieces.find(
      (candidate) => candidate.id === pending?.victimId,
    );
  if (!pending || !victim)
    throw Error("Reposicionamento por Simetria Radial indisponível.");

  const target = radialRepositionTargets(state).find(
    (candidate) => candidate.r === action.r && candidate.c === action.c,
  );
  if (!target)
    throw Error("Escolha uma Casa Neutra destacada para a fuga radial.");

  const origin = { r: victim.r, c: victim.c };
  state.current = pending.attackerOwner;
  state.radialReposition = null;
  state.phase = "move";
  reactiveRelocation(
    ctx,
    victim,
    target.r,
    target.c,
    "fuga por Simetria Radial",
  );
  log(
    state,
    OWNERS[victim.owner] + ": ✳️ Simetria Radial desviou a criatura de " +
      coord(origin.r, origin.c) + " para " + coord(target.r, target.c) + ".",
  );
  emitPassiveEffect(
    state,
    "Simetria Radial",
    "✳️ Simetria Radial desviou a criatura para " + coord(target.r, target.c) + ".",
    { pieceId: victim.id, outcome: "radial-escape" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveSerotoninReposition(ctx, action) {
  const state = ctx.state,
    pending = state.serotoninReposition,
    piece = state.pieces.find((candidate) => candidate.id === pending?.id);
  if (!pending || !piece)
    throw Error("Reposicionamento serotoninérgico indisponível.");

  if (action.type === "SKIP_SEROTONIN_REPOSITION") {
    state.serotoninReposition = null;
    state.phase = "move";
    advanceTurn(ctx);
    settle(ctx);
    return;
  }

  const target = serotoninRepositionTargets(state).find(
    (candidate) => candidate.r === action.r && candidate.c === action.c,
  );
  if (!target) throw Error("Escolha uma casa destacada para reposicionar.");

  const origin = { r: piece.r, c: piece.c };
  state.serotoninReposition = null;
  state.phase = "move";
  reactiveRelocation(
    ctx,
    piece,
    target.r,
    target.c,
    "reposicionamento por Serotonina",
  );
  log(
    state,
    `${OWNERS[piece.owner]}: 😊 Serotonina reposicionou a criatura de ${coord(origin.r, origin.c)} para ${coord(target.r, target.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Serotonina",
    "😊 Serotonina permitiu adaptar a estratégia após a captura frustrada.",
    { pieceId: piece.id, outcome: "adaptive-reposition" },
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveSocialDefense(ctx, action) {
  const state = ctx.state,
    pending = state.socialDefense,
    sacrifice = socialDefenseTargets(state).find(
      (piece) => piece.id === action.id,
    ),
    attacker = state.pieces.find((piece) => piece.id === pending?.attackerId);
  if (!pending || !sacrifice || !attacker)
    throw Error("Escolha uma peça destacada do grupo sociável.");
  const cell = square(sacrifice.r, sacrifice.c),
    defender = sacrifice.owner;
  state.current = pending.attackerOwner;
  state.socialDefense = null;
  state.phase = "move";
  ctx.kill(sacrifice.id, "sacrifício por Sociabilidade", null, true);
  log(
    state,
    `${OWNERS[defender]}: 🐜 Sociabilidade sacrificou uma peça em ${coord(sacrifice.r, sacrifice.c)} e impediu a captura original.`,
  );
  advanceTurn(ctx);
  settle(ctx);
}

function resolveEggPlacement(ctx, action) {
  const state = ctx.state,
    pending = state.eggPlacement,
    target = eggPlacementTargets(state).find(
      (cell) => cell.r === action.r && cell.c === action.c,
    );
  if (!pending || !target)
    throw Error("Escolha um local destacado para o ovo.");
  const continuation = pending.continuation,
    parent = state.pieces.find((piece) => piece.id === pending.parentId),
    egg = placePendingAmnioticEgg(state, target.r, target.c);
  if (!egg) throw Error("Postura amniótica indisponível.");
  state.eggPlacement = null;
  state.phase = "move";
  log(
    state,
    `${OWNERS[egg.owner]}: 🥚 ovo amniótico depositado em ${coord(egg.r, egg.c)}; eclosão na próxima rodada.`,
  );
  const semelparityDeath = parent
    ? resolveSemelparityDeath(ctx, parent)
    : false;
  if (parent && continuation && !semelparityDeath)
    finishMovement(
      ctx,
      parent,
      continuation.manipulation ?? null,
      continuation.second ?? false,
      continuation.locomotion ?? false,
      continuation.build ?? false,
    );
  else {
    advanceTurn(ctx);
    settle(ctx);
  }
}

function resolveOvoviviparousLaying(ctx, action) {
  const state = ctx.state,
    parent = state.pieces.find(
      (piece) => piece.id === action.id && piece.owner === state.current,
    ),
    target = ovoviviparousPlacementTargets(state, parent).find(
      (cell) => cell.r === action.r && cell.c === action.c,
    );
  if (!parent || !target)
    throw Error("Escolha uma casa vazia adjacente para a postura.");
  const egg = placeOvoviviparousEgg(state, parent, target.r, target.c);
  if (!egg) throw Error("A prole ovovivípara ainda não está pronta.");
  log(
    state,
    `${OWNERS[parent.owner]}: ⚪ ovo ovovivíparo depositado em ${coord(egg.r, egg.c)}; eclosão na próxima rodada.`,
  );
  resolveSemelparityDeath(ctx, parent);
  advanceTurn(ctx);
  settle(ctx);
}
const TERRAIN_LOG_LABEL = {
  neutral: "neutra",
  fertile: "fértil",
  hostile: "hostil",
};

function logBoardChanges(previous, state) {
  const beforeOrganic = new Set(
      (previous.deathSites ?? []).map((site) => site.cell),
    ),
    afterOrganic = new Set((state.deathSites ?? []).map((site) => site.cell)),
    beforeCarcasses = new Set(
      (previous.carcasses ?? []).map((entry) => entry.cell),
    ),
    afterCarcasses = new Set((state.carcasses ?? []).map((entry) => entry.cell)),
    beforeBarriers = new Set(previous.barriers ?? []),
    afterBarriers = new Set(state.barriers ?? []),
    changes = [],
    changedCells = new Set();

  for (let cell = 0; cell < 64; cell++) {
    if (previous.board[cell] === state.board[cell]) continue;
    changedCells.add(cell);
    const r = Math.floor(cell / 8),
      c = cell % 8,
      overlay = afterOrganic.has(cell)
        ? " · fezes"
        : afterCarcasses.has(cell)
          ? " · carcaça"
          : "";
    changes.push(
      `${coord(r, c)} ${TERRAIN_LOG_LABEL[previous.board[cell]]}→${TERRAIN_LOG_LABEL[state.board[cell]]}${overlay}`,
    );
  }

  for (const cell of afterOrganic)
    if (!beforeOrganic.has(cell) && !changedCells.has(cell))
      changes.push(
        `${coord(Math.floor(cell / 8), cell % 8)} · 💩 fezes disponíveis`,
      );
  for (const cell of beforeOrganic)
    if (!afterOrganic.has(cell) && !changedCells.has(cell))
      changes.push(
        `${coord(Math.floor(cell / 8), cell % 8)} · fezes encerradas`,
      );
  for (const cell of afterCarcasses)
    if (!beforeCarcasses.has(cell) && !changedCells.has(cell))
      changes.push(
        `${coord(Math.floor(cell / 8), cell % 8)} · 🦴 carcaça disponível`,
      );
  for (const cell of beforeCarcasses)
    if (!afterCarcasses.has(cell) && !changedCells.has(cell))
      changes.push(
        `${coord(Math.floor(cell / 8), cell % 8)} · carcaça encerrada`,
      );
  for (const cell of afterBarriers)
    if (!beforeBarriers.has(cell))
      changes.push(
        `${coord(Math.floor(cell / 8), cell % 8)} · barreira criada`,
      );
  for (const cell of beforeBarriers)
    if (!afterBarriers.has(cell))
      changes.push(
        `${coord(Math.floor(cell / 8), cell % 8)} · barreira removida`,
      );

  if (!changes.length) return;
  const visible = changes.slice(0, 8),
    remaining = changes.length - visible.length;
  log(
    state,
    `🗺️ Tabuleiro: ${visible.join("; ")}${remaining ? `; +${remaining} mudança(s)` : ""}.`,
  );
}

function resolveAtaxicMove(state, action) {
  if (action?.type !== "MOVE" || state.phase !== "move") return action;
  const piece = state.pieces.find(
    (candidate) => candidate.id === action.id && candidate.owner === state.current,
  );
  if (!piece || !has(piece, "Ataxia")) return action;
  const moves = legalActions(state).filter(
      (candidate) => candidate.type === "MOVE" && candidate.id === piece.id,
    ),
    requested = moves.find(
      (candidate) => candidate.r === action.r && candidate.c === action.c,
    ),
    alternatives = moves.filter(
      (candidate) => candidate.r !== action.r || candidate.c !== action.c,
    );
  if (!requested || !alternatives.length || random(state) >= 1 / 4)
    return action;
  const redirected = pick(state, alternatives);
  log(
    state,
    `${OWNERS[piece.owner]}: 🥴 Ataxia desviou o movimento de ${coord(action.r, action.c)} para ${coord(redirected.r, redirected.c)}.`,
  );
  emitPassiveEffect(
    state,
    "Ataxia",
    `🥴 Ataxia desviou o movimento para ${coord(redirected.r, redirected.c)}.`,
    {
      pieceId: piece.id,
      outcome: "redirected-move",
    },
  );
  return { ...action, ...redirected };
}

/** One atomic command: validate, copy, execute domain rules, verify, commit. No DOM/timers. */
export function transition(previous, action) {
  if (action.revision !== undefined && action.revision !== previous.revision)
    return previous;
  if (action.type === "ACK_NOTICE") {
    if (previous.notices[0]?.id !== action.id) return previous;
    const state = clone(previous);
    state.notices.shift();
    state.revision++;
    return state;
  }
  if (previous.result || previous.notices.length) return previous;
  const state = clone(previous);
  action = resolveAtaxicMove(state, action);
  const ctx = context(state);
  state.movementTrace = null;
  beginNeurodivergentAction(state, action);
  if (action.type === "ORIGIN_CLICK" && state.phase === "origin")
    activateOrigin(state);
  else if (action.type === "MOVE" && state.phase === "move")
    executeMove(ctx, action);
  else if (action.type === "PARTNER" && state.phase === "move")
    resolveDirectPartner(ctx, action);
  else if (action.type === "CHEMOSYNTHESIS" && state.phase === "move")
    resolveChemosynthesis(ctx, action);
  else if (action.type === "FIX_NITROGEN" && state.phase === "move")
    resolveNitrogenFixation(ctx, action);
  else if (action.type === "PHEROMONE_SIGNAL" && state.phase === "move")
    resolvePheromoneSignal(ctx, action);
  else if (action.type === "BIOLUMINESCENT_LURE" && state.phase === "move")
    resolveBioluminescentLure(ctx, action);
  else if (action.type === "RASP" && state.phase === "move")
    resolveRadula(ctx, action);
  else if (action.type === "BYSSUS_ATTACH" && state.phase === "move")
    resolveByssusAttach(ctx, action);
  else if (action.type === "TENTACLE_PULL" && state.phase === "move")
    resolveTentaclePull(ctx, action);
  else if (action.type === "CHROMATIC_CRYPSIS" && state.phase === "move")
    resolveChromaticCrypsis(ctx, action);
  else if (action.type === "CHROMATIC_WAIT" && state.phase === "move")
    resolveChromaticWait(ctx, action);
  else if (action.type === "PARTHENOGENESIS" && state.phase === "move")
    resolveParthenogenesis(ctx, action);
  else if (action.type === "MONOCARP_STORE" && state.phase === "move")
    resolveMonocarpismStore(ctx, action);
  else if (action.type === "MONOCARP_BLOOM" && state.phase === "move")
    resolveMonocarpismBloom(ctx, action);
  else if (action.type === "AGGRESSIVE_MATE" && state.phase === "move")
    resolveAggressiveMate(ctx, action);
  else if (action.type === "NURSE" && state.phase === "move")
    resolveNursing(ctx, action);
  else if (action.type === "DETOXIFY" && state.phase === "move")
    resolveDetoxification(ctx, action);
  else if (action.type === "NICHE_BUILD" && state.phase === "move")
    resolveNicheBuild(ctx, action);
  else if (action.type === "BUD" && state.phase === "move")
    resolveBudding(ctx, action);
  else if (action.type === "PUPATE" && state.phase === "move")
    resolvePupation(ctx, action);
  else if (action.type === "PARASITIZE" && state.phase === "move")
    resolveParasitism(ctx, action);
  else if (action.type === "HEMATOPHAGY" && state.phase === "move")
    resolveHematophagy(ctx, action);
  else if (action.type === "BROOD_PARASITIZE" && state.phase === "move")
    resolveBroodParasitism(ctx, action);
  else if (
    action.type === "REJECT_BROOD_PARASITE" &&
    state.phase === "move"
  )
    resolveBroodParasiteRejection(ctx, action);
  else if (action.type === "BIO_PROJECTILE" && state.phase === "move")
    resolveBiologicalProjectile(ctx, action);
  else if (action.type === "ELECTRODISCHARGE" && state.phase === "move")
    resolveElectricDischarge(ctx, action);
  else if (action.type === "FEEDING_REACH" && state.phase === "move")
    resolveFeedingReach(ctx, action);
  else if (action.type === "EXTENDED_CAPTURE" && state.phase === "move")
    resolveExtendedCapture(ctx, action);
  else if (action.type === "RHIZOME" && state.phase === "move")
    resolveRhizome(ctx, action);
  else if (action.type === "ESTIVATE" && state.phase === "move")
    resolveEstivation(ctx, action);
  else if (
    action.type === "LAY_OVOVIVIPAROUS" &&
    state.phase === "move"
  )
    resolveOvoviviparousLaying(ctx, action);
  else if (action.type === "PARTNER" && state.phase === "partner")
    choosePartner(ctx, action.id);
  else if (
    action.type === "PLACE_EGG" &&
    state.phase === "egg-placement"
  )
    resolveEggPlacement(ctx, action);
  else if (
    action.type === "PLACE_DOMESTIC" &&
    state.phase === "domestic-placement"
  )
    resolveDomesticPlacement(ctx, action);
  else if (
    action.type === "SOCIAL_SACRIFICE" &&
    state.phase === "social-defense"
  )
    resolveSocialDefense(ctx, action);
  else if (
    action.type === "RADIAL_REPOSITION" &&
    state.phase === "radial-reposition"
  )
    resolveRadialReposition(ctx, action);
  else if (
    ["SEROTONIN_REPOSITION", "SKIP_SEROTONIN_REPOSITION"].includes(
      action.type,
    ) &&
    state.phase === "serotonin-reposition"
  )
    resolveSerotoninReposition(ctx, action);
  else if (
    ["MANIPULATE", "SKIP_MANIPULATION"].includes(action.type) &&
    state.phase === "manipulate"
  )
    resolveManipulation(ctx, action);
  else if (
    ["BUILD", "SKIP_BUILD"].includes(action.type) &&
    state.phase === "build"
  )
    resolveBuilding(ctx, action);
  else if (
    action.type === "RESOLVE_LETHAL" &&
    state.phase === "move" &&
    lethalDeathsDue(state)
  ) {
    resolveDueLethalDeaths(ctx);
    if (!state.result) settle(ctx);
  }
  else if (action.type === "PASS" && state.phase === "move") {
    log(state, `${OWNERS[state.current]} passaram a vez.`);
    advanceTurn(ctx);
    settle(ctx);
  } else if (action.type === "RESOLVE_BLOCKED" && mutuallyBlocked(state)) {
    if (!resolveEcologicalDomain(state)) {
      advanceTurn(ctx);
      settle(ctx);
    }
  } else throw Error("Ação incompatível com a fase da partida.");
  for (const piece of state.pieces) normalizeEnergy(piece);
  if (action.type === "MOVE") {
    const acted = state.pieces.find((piece) => piece.id === action.id);
    if (acted) releaseEukaryoteBuffers(state, acted, "action");
  }
  settlePredationFeedingSites(state);
  recordDemographicDelta(state, previous);
  logBoardChanges(previous, state);
  if (
    state.scenario === "earth" &&
    !state.earthReadyPeriod &&
    state.phase !== "origin" &&
    stageComplete(state)
  ) {
    state.earthReadyPeriod = currentGeologicalStage(state).id;
    log(state, "🌍 Período concluído. Você pode continuar jogando ou avançar.");
  }
  state.revision++;
  return assertState(state);
}
export function simulate(state, action) {
  const copy = clone(state);
  copy.notices = [];
  const next = transition(copy, action);
  next.notices = [];
  return next;
}
