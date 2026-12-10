import {
  AssessmentSession,
  CardinalDirection,
  ColoredShape,
  FlankerCondition,
  FlankerResult,
  FlankerSeverity,
  FlankerSeverityConfig,
  FlankerSeveritySummary,
  FlankerTestMode,
  FlankerTrialRecord,
  FlankerTrialStimulus,
  PrimaryColor,
  ShapeType,
  SpatialLayoutId,
  VisualCrowdingLevelConfig,
  VisualCrowdingLevelSummary,
  VisualCrowdingLetterPlacement,
  VisualCrowdingResult,
  VisualCrowdingTrialRecord,
  VisualCrowdingTrialStimulus,
  VisualPerceptualOption,
  VisualPerceptualResult,
  VisualPerceptualTrialRecord,
  VisualPerceptualTrialStimulus,
  VpsDomain,
  VpsDomainConfig,
  VpsDomainSummary,
  VpsTestMode,
} from '../types/assessment';
import { saveTextFile } from './nativeDownload';

export const CARDINAL_DIRECTIONS: CardinalDirection[] = ['RIGHT', 'LEFT', 'UP', 'DOWN'];

const DIRECTION_ANGLES: Record<CardinalDirection, number> = {
  RIGHT: 0,
  DOWN: 90,
  LEFT: 180,
  UP: 270,
};

const OPPOSITE_DIRECTION: Record<CardinalDirection, CardinalDirection> = {
  RIGHT: 'LEFT',
  LEFT: 'RIGHT',
  UP: 'DOWN',
  DOWN: 'UP',
};

const ORTHOGONAL_DIRECTIONS: Record<CardinalDirection, [CardinalDirection, CardinalDirection]> = {
  RIGHT: ['UP', 'DOWN'],
  LEFT: ['UP', 'DOWN'],
  UP: ['LEFT', 'RIGHT'],
  DOWN: ['LEFT', 'RIGHT'],
};

/**
 * Strictly excludes the target letter 'E'.
 * Visually similar letters placed first so bold decoy distractors maximize discrimination challenge.
 */
const CONFUSABLE_BOLD_DISTRACTORS = ['F', 'B', 'H', 'R', 'P', 'K', 'T', 'M', 'L', 'G'];

const OTHER_DISTRACTOR_LETTERS = ['A', 'C', 'D', 'N', 'S', 'U', 'V', 'W', 'X', 'Z'];

export const VC_STAGE_SIZE = 420;
export const VC_CENTER = VC_STAGE_SIZE / 2;

export const VC_LEVELS: VisualCrowdingLevelConfig[] = [
  {
    level: 1,
    label: 'Level 1 — Very Easy',
    shortLabel: 'Very Easy',
    description: '6 total letters with generous circular spacing',
    totalLetters: 6,
    boldDistractorCount: 1,
    exposureMs: 1500,
    ringRadius: 152,
    fontSize: 32,
  },
  {
    level: 2,
    label: 'Level 2 — Easy',
    shortLabel: 'Easy',
    description: '8 total letters with moderate spacing',
    totalLetters: 8,
    boldDistractorCount: 2,
    exposureMs: 1250,
    ringRadius: 136,
    fontSize: 30,
  },
  {
    level: 3,
    label: 'Level 3 — Moderate',
    shortLabel: 'Moderate',
    description: '12 total letters with reduced spacing',
    totalLetters: 12,
    boldDistractorCount: 3,
    exposureMs: 1050,
    ringRadius: 120,
    fontSize: 28,
  },
  {
    level: 4,
    label: 'Level 4 — Difficult',
    shortLabel: 'Difficult',
    description: '16 total letters with tight inter-letter gaps',
    totalLetters: 16,
    boldDistractorCount: 4,
    exposureMs: 900,
    ringRadius: 108,
    fontSize: 26,
  },
  {
    level: 5,
    label: 'Level 5 — Very Difficult',
    shortLabel: 'Very Difficult',
    description: '20 total letters closely packed around fixation',
    totalLetters: 20,
    boldDistractorCount: 6,
    exposureMs: 750,
    ringRadius: 98,
    fontSize: 24,
  },
];

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ============================================================================
 * 1. VISUAL CROWDING TEST (VC)
 * ============================================================================ */

export function generateVisualCrowdingTrial(
  level: 1 | 2 | 3 | 4 | 5,
  targetDirection: CardinalDirection,
  trialIndex: number
): VisualCrowdingTrialStimulus {
  const config = VC_LEVELS[level - 1];
  const targetAngle = DIRECTION_ANGLES[targetDirection];
  const stepDeg = 360 / config.totalLetters;

  // For 6 letters (60° spacing), rotate ring by 30° when target is UP (270°) or DOWN (90°)
  // so target E always sits strictly on a cardinal axis and never diagonally.
  const baseOffset =
    config.totalLetters === 6 && (targetDirection === 'UP' || targetDirection === 'DOWN')
      ? 30
      : 0;

  const angles: number[] = [];
  for (let i = 0; i < config.totalLetters; i++) {
    angles.push((baseOffset + i * stepDeg) % 360);
  }

  // Choose which distractor slots are bolded so the patient cannot rely on boldness alone.
  // Prioritize other cardinal angles (0, 90, 180, 270) first, then random remaining ring slots.
  const cardinalAngleSet = new Set([0, 90, 180, 270]);
  const nonTargetIndices: number[] = [];
  const otherCardinalIndices: number[] = [];
  const nonCardinalIndices: number[] = [];

  angles.forEach((angleDeg, idx) => {
    const isTarget = Math.abs(angleDeg - targetAngle) < 0.001;
    if (isTarget) return;
    nonTargetIndices.push(idx);
    if (cardinalAngleSet.has(Math.round(angleDeg))) {
      otherCardinalIndices.push(idx);
    } else {
      nonCardinalIndices.push(idx);
    }
  });

  const boldDistractorOrder = [
    ...shuffleArray(otherCardinalIndices),
    ...shuffleArray(nonCardinalIndices),
  ];
  const boldDistractorSlots = new Set(
    boldDistractorOrder.slice(0, Math.min(config.boldDistractorCount, nonTargetIndices.length))
  );

  // Assign high-confusion letters (F, B, H, R, P, K, T, M, L, G) to bold distractors first,
  // and remaining unique non-E letters to regular distractors.
  const confusablePool = shuffleArray(CONFUSABLE_BOLD_DISTRACTORS);
  const regularPool = shuffleArray([
    ...confusablePool.slice(boldDistractorSlots.size),
    ...OTHER_DISTRACTOR_LETTERS,
  ]);
  let boldLetterIdx = 0;
  let regularLetterIdx = 0;

  const letters: VisualCrowdingLetterPlacement[] = angles.map((angleDeg, idx) => {
    const isTarget = Math.abs(angleDeg - targetAngle) < 0.001;
    const isBold = isTarget || boldDistractorSlots.has(idx);
    const rad = (angleDeg * Math.PI) / 180;
    const x = VC_CENTER + config.ringRadius * Math.cos(rad);
    const y = VC_CENTER + config.ringRadius * Math.sin(rad);

    let letter: string;
    if (isTarget) {
      letter = 'E';
    } else if (isBold) {
      letter = confusablePool[boldLetterIdx++ % confusablePool.length];
    } else {
      letter = regularPool[regularLetterIdx++ % regularPool.length];
    }

    return {
      id: `vc-l${level}-t${trialIndex}-${idx}`,
      letter,
      angleDeg,
      x,
      y,
      isTarget,
      isBold,
    };
  });

  return {
    trialIndex,
    level,
    targetDirection,
    ringRadius: config.ringRadius,
    fontSize: config.fontSize,
    letters,
  };
}

/**
 * Generates 20 progressive trials: 4 trials per level (Level 1 -> Level 5),
 * covering all four cardinal directions (RIGHT, LEFT, UP, DOWN) in randomized order per level.
 */
export function generateVisualCrowdingDeck(): VisualCrowdingTrialStimulus[] {
  const deck: VisualCrowdingTrialStimulus[] = [];
  let trialIndex = 0;

  for (const cfg of VC_LEVELS) {
    const directions = shuffleArray(CARDINAL_DIRECTIONS);
    for (const dir of directions) {
      deck.push(generateVisualCrowdingTrial(cfg.level, dir, trialIndex));
      trialIndex++;
    }
  }

  return deck;
}

export function summarizeVisualCrowding(
  trials: VisualCrowdingTrialRecord[]
): VisualCrowdingResult {
  const totalTrials = trials.length;
  const correctCount = trials.filter((t) => t.isCorrect).length;
  const incorrectCount = totalTrials - correctCount;
  const accuracyPct = totalTrials > 0 ? (correctCount / totalTrials) * 100 : 0;
  const avgResponseTimeMs =
    totalTrials > 0
      ? trials.reduce((acc, t) => acc + t.responseTimeMs, 0) / totalTrials
      : 0;

  const levelSummaries: VisualCrowdingLevelSummary[] = VC_LEVELS.map((cfg) => {
    const levelTrials = trials.filter((t) => t.level === cfg.level);
    const lTotal = levelTrials.length;
    const lCorrect = levelTrials.filter((t) => t.isCorrect).length;
    const lIncorrect = lTotal - lCorrect;
    const lAccuracy = lTotal > 0 ? (lCorrect / lTotal) * 100 : 0;
    const lAvgRt =
      lTotal > 0
        ? levelTrials.reduce((acc, t) => acc + t.responseTimeMs, 0) / lTotal
        : 0;

    return {
      level: cfg.level,
      label: cfg.shortLabel,
      totalLetters: cfg.totalLetters,
      totalTrials: lTotal,
      correctCount: lCorrect,
      incorrectCount: lIncorrect,
      accuracyPct: lAccuracy,
      avgResponseTimeMs: lAvgRt,
    };
  });

  return {
    completedAt: new Date().toISOString(),
    totalTrials,
    correctCount,
    incorrectCount,
    accuracyPct,
    avgResponseTimeMs,
    levelSummaries,
    trials,
  };
}

/* ============================================================================
 * 2. FLANKER INTERFERENCE TEST (MILD, MODERATE, SEVERE)
 * ============================================================================ */

export const FLANKER_SEVERITIES: FlankerSeverityConfig[] = [
  {
    severity: 'mild',
    label: 'Mild Interference',
    shortLabel: 'Mild',
    gridRows: 1,
    gridCols: 5,
    totalArrows: 5,
    exposureMs: 1400,
    description: '1×5 horizontal row · 4 flankers · 1.40s flash',
  },
  {
    severity: 'moderate',
    label: 'Moderate Interference',
    shortLabel: 'Moderate',
    gridRows: 3,
    gridCols: 3,
    totalArrows: 9,
    exposureMs: 1000,
    description: '3×3 dense matrix · 8 surrounding flankers · 1.00s flash',
  },
  {
    severity: 'severe',
    label: 'Severe Interference',
    shortLabel: 'Severe',
    gridRows: 5,
    gridCols: 5,
    totalArrows: 25,
    exposureMs: 650,
    description: '5×5 dual-conflict matrix · 24 heavy flankers · 0.65s flash',
  },
];

export function generateFlankerTrial(
  targetDirection: CardinalDirection,
  condition: FlankerCondition,
  trialIndex: number,
  severity: FlankerSeverity = 'mild',
  useOrthogonalDistractor = false
): FlankerTrialStimulus {
  let flankerDirection: CardinalDirection = targetDirection;
  let outerFlankerDirection: CardinalDirection = targetDirection;

  if (condition === 'incongruent') {
    const opposite = OPPOSITE_DIRECTION[targetDirection];
    const orthos = ORTHOGONAL_DIRECTIONS[targetDirection];
    const chosenOrtho = orthos[Math.floor(Math.random() * orthos.length)];

    if (useOrthogonalDistractor) {
      flankerDirection = chosenOrtho;
      // In Severe mode, outer ring points in a second conflicting direction (opposite) to maximize cognitive load
      outerFlankerDirection = severity === 'severe' ? opposite : chosenOrtho;
    } else {
      flankerDirection = opposite;
      outerFlankerDirection = severity === 'severe' ? chosenOrtho : opposite;
    }
  }

  return {
    trialIndex,
    severity,
    targetDirection,
    flankerDirection,
    outerFlankerDirection,
    condition,
  };
}

function buildFlankerTierTrials(
  severity: FlankerSeverity,
  count: number,
  startIndex: number
): FlankerTrialStimulus[] {
  const dirs = shuffleArray(CARDINAL_DIRECTIONS);
  const raw: Array<{
    target: CardinalDirection;
    condition: FlankerCondition;
    ortho: boolean;
  }> = [];

  // Higher severity = higher proportion of incongruent trials
  const congruentCount =
    severity === 'mild'
      ? Math.max(2, Math.floor(count * 0.4))
      : severity === 'moderate'
        ? Math.max(1, Math.floor(count * 0.25))
        : 1;

  for (let i = 0; i < count; i++) {
    const target = dirs[i % dirs.length];
    const condition: FlankerCondition = i < congruentCount ? 'congruent' : 'incongruent';
    const ortho = condition === 'incongruent' && i % 2 === 1;
    raw.push({ target, condition, ortho });
  }

  return shuffleArray(raw).map((item, idx) =>
    generateFlankerTrial(item.target, item.condition, startIndex + idx, severity, item.ortho)
  );
}

/**
 * Generates scored Flanker trials:
 * - mode === 'all': 15 progressive trials (5 Mild -> 5 Moderate -> 5 Severe)
 * - mode === 'mild' | 'moderate' | 'severe': 8 focused trials for the selected severity tier
 */
export function generateFlankerDeck(mode: FlankerTestMode = 'all'): FlankerTrialStimulus[] {
  if (mode !== 'all') {
    return buildFlankerTierTrials(mode, 8, 0);
  }

  const mildTrials = buildFlankerTierTrials('mild', 5, 0);
  const moderateTrials = buildFlankerTierTrials('moderate', 5, 5);
  const severeTrials = buildFlankerTierTrials('severe', 5, 10);

  return [...mildTrials, ...moderateTrials, ...severeTrials];
}

export function summarizeFlanker(trials: FlankerTrialRecord[]): FlankerResult {
  const totalTrials = trials.length;
  const correctCount = trials.filter((t) => t.isCorrect).length;
  const incorrectCount = totalTrials - correctCount;
  const accuracyPct = totalTrials > 0 ? (correctCount / totalTrials) * 100 : 0;
  const avgResponseTimeMs =
    totalTrials > 0
      ? trials.reduce((acc, t) => acc + t.responseTimeMs, 0) / totalTrials
      : 0;

  const congruent = trials.filter((t) => t.condition === 'congruent');
  const incongruent = trials.filter((t) => t.condition === 'incongruent');

  const congruentAccuracyPct =
    congruent.length > 0
      ? (congruent.filter((t) => t.isCorrect).length / congruent.length) * 100
      : 0;
  const incongruentAccuracyPct =
    incongruent.length > 0
      ? (incongruent.filter((t) => t.isCorrect).length / incongruent.length) * 100
      : 0;

  const congruentAvgRtMs =
    congruent.length > 0
      ? congruent.reduce((acc, t) => acc + t.responseTimeMs, 0) / congruent.length
      : 0;
  const incongruentAvgRtMs =
    incongruent.length > 0
      ? incongruent.reduce((acc, t) => acc + t.responseTimeMs, 0) / incongruent.length
      : 0;

  const severitySummaries: FlankerSeveritySummary[] = FLANKER_SEVERITIES.map((cfg) => {
    const subset = trials.filter((t) => t.severity === cfg.severity);
    const sTotal = subset.length;
    const sCorrect = subset.filter((t) => t.isCorrect).length;
    const sIncorrect = sTotal - sCorrect;
    const sAccuracy = sTotal > 0 ? (sCorrect / sTotal) * 100 : 0;
    const sAvgRt =
      sTotal > 0
        ? subset.reduce((acc, t) => acc + t.responseTimeMs, 0) / sTotal
        : 0;

    return {
      severity: cfg.severity,
      label: cfg.shortLabel,
      totalArrows: cfg.totalArrows,
      totalTrials: sTotal,
      correctCount: sCorrect,
      incorrectCount: sIncorrect,
      accuracyPct: sAccuracy,
      avgResponseTimeMs: sAvgRt,
    };
  }).filter((s) => s.totalTrials > 0);

  return {
    completedAt: new Date().toISOString(),
    totalTrials,
    correctCount,
    incorrectCount,
    accuracyPct,
    avgResponseTimeMs,
    congruentAccuracyPct,
    incongruentAccuracyPct,
    congruentAvgRtMs,
    incongruentAvgRtMs,
    interferenceEffectMs: incongruentAvgRtMs - congruentAvgRtMs,
    severitySummaries,
    trials,
  };
}

/* ============================================================================
 * 3. COMPUTERISED VPS ASSESSMENT (4 PERCEPTUAL DOMAINS)
 * ============================================================================ */

export const VPS_DOMAINS: VpsDomainConfig[] = [
  {
    domain: 'visual-discrimination',
    code: 'VD',
    number: '01',
    label: 'Visual Discrimination',
    shortLabel: 'Visual Discrimination',
    description:
      'Match the exact colored polygon, internal chords, pattern fill, and dot position against contour gaps and angular foils.',
    clinicalFocus: 'Fine detail & exact colored-pattern differentiation',
  },
  {
    domain: 'figure-ground',
    code: 'FG',
    number: '02',
    label: 'Figure-Ground Perception',
    shortLabel: 'Figure-Ground',
    description:
      'Isolate and match the target colored contour embedded within overlapping polygons, grid lines, and intersecting diagonals.',
    clinicalFocus: 'Foreground contour extraction from visual clutter',
  },
  {
    domain: 'form-constancy',
    code: 'FC',
    number: '03',
    label: 'Form Constancy',
    shortLabel: 'Form Constancy',
    description:
      'Recognize the true asymmetric polygon despite rotation, scaling, color palette shifts, and hatch or dot pattern changes.',
    clinicalFocus: 'Form identity stability across size, rotation & pattern',
  },
  {
    domain: 'visual-spatial-relations',
    code: 'VSR',
    number: '04',
    label: 'Visual Spatial Relations',
    shortLabel: 'Spatial Relations',
    description:
      'Match the exact multi-colored spatial constellation (frame, arrow, ring, dot, hook) without mirror reversals or orientation flips.',
    clinicalFocus: '2D positional mapping, orientation & chirality',
  },
  {
    domain: 'shape-symbol-matching',
    code: 'SYM',
    number: '05',
    label: 'Shape & Symbol Patterns',
    shortLabel: 'Shape & Symbols',
    description:
      'Match the exact colored geometric shape sequence and 2D layout (Square, Circle, Triangle, Diamond, Star, Cross, Hexagon) while ignoring color lures, rotations, and clutter.',
    clinicalFocus: 'Changing symbol pattern matching under color & layout interference',
  },
];

const SPATIAL_LAYOUTS: SpatialLayoutId[] = [
  'pyramid',
  'inverted-pyramid',
  'l-left',
  'l-right',
  'diag-up',
  'diag-down',
];

const ALL_SHAPE_PERMUTATIONS: Array<[ShapeType, ShapeType, ShapeType]> = [
  ['square', 'circle', 'triangle'],
  ['square', 'triangle', 'circle'],
  ['circle', 'square', 'triangle'],
  ['circle', 'triangle', 'square'],
  ['triangle', 'square', 'circle'],
  ['triangle', 'circle', 'square'],
];

const COLOR_PERMUTATIONS: Array<[PrimaryColor, PrimaryColor, PrimaryColor]> = [
  ['red', 'green', 'blue'],
  ['red', 'blue', 'green'],
  ['green', 'red', 'blue'],
  ['green', 'blue', 'red'],
  ['blue', 'red', 'green'],
  ['blue', 'green', 'red'],
];

const SHAPE_LABELS: Record<ShapeType, string> = {
  square: 'Square',
  circle: 'Circle',
  triangle: 'Triangle',
};

const FORM_CONSTANCY_TRANSFORMS: Array<Array<{ rotationDeg: number; scale: number }>> = [
  [
    { rotationDeg: 22, scale: 0.82 },
    { rotationDeg: 0, scale: 1.1 },
    { rotationDeg: -26, scale: 0.86 },
  ],
  [
    { rotationDeg: -28, scale: 1.08 },
    { rotationDeg: 0, scale: 0.8 },
    { rotationDeg: 32, scale: 1.04 },
  ],
  [
    { rotationDeg: 38, scale: 0.88 },
    { rotationDeg: 0, scale: 1.08 },
    { rotationDeg: -18, scale: 0.82 },
  ],
  [
    { rotationDeg: -20, scale: 0.84 },
    { rotationDeg: 0, scale: 0.96 },
    { rotationDeg: 40, scale: 0.9 },
  ],
];

export function formatShapePattern(
  shapes: [ColoredShape, ColoredShape, ColoredShape]
): string {
  return shapes.map((s) => SHAPE_LABELS[s.shape]).join(' – ');
}

export function getVpsDomainLabel(domain: VpsDomain): string {
  return VPS_DOMAINS.find((d) => d.domain === domain)?.label ?? 'Visual Discrimination';
}

function combineShapesAndColors(
  shapes: [ShapeType, ShapeType, ShapeType],
  colors: [PrimaryColor, PrimaryColor, PrimaryColor],
  transforms?: Array<{ rotationDeg: number; scale: number }>
): [ColoredShape, ColoredShape, ColoredShape] {
  return [
    {
      shape: shapes[0],
      color: colors[0],
      rotationDeg: transforms?.[0]?.rotationDeg ?? 0,
      scale: transforms?.[0]?.scale ?? 1,
    },
    {
      shape: shapes[1],
      color: colors[1],
      rotationDeg: transforms?.[1]?.rotationDeg ?? 0,
      scale: transforms?.[1]?.scale ?? 1,
    },
    {
      shape: shapes[2],
      color: colors[2],
      rotationDeg: transforms?.[2]?.rotationDeg ?? 0,
      scale: transforms?.[2]?.scale ?? 1,
    },
  ];
}

function tupleEqual<T>(a: [T, T, T], b: [T, T, T]): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

export function generateVisualPerceptualTrial(
  trialIndex: number,
  domain: VpsDomain = 'visual-discrimination',
  forcedTargetColors?: [PrimaryColor, PrimaryColor, PrimaryColor],
  forcedTargetShapes?: [ShapeType, ShapeType, ShapeType],
  forcedSpatialLayout?: SpatialLayoutId
): VisualPerceptualTrialStimulus {
  const targetOrder =
    forcedTargetShapes ??
    ALL_SHAPE_PERMUTATIONS[Math.floor(Math.random() * ALL_SHAPE_PERMUTATIONS.length)];

  const targetColors =
    forcedTargetColors ??
    COLOR_PERMUTATIONS[Math.floor(Math.random() * COLOR_PERMUTATIONS.length)];

  const targetShapes = combineShapesAndColors(targetOrder, targetColors);

  // Pick a colour permutation strictly different from targetColors for the correct option
  // so participants cannot match by colour.
  const otherColorPerms = shuffleArray(
    COLOR_PERMUTATIONS.filter((perm) => !tupleEqual(perm, targetColors))
  );

  // Build challenging distractors: include the two adjacent-swap near-misses plus one other distinct wrong order
  const swapFirstTwo: [ShapeType, ShapeType, ShapeType] = [
    targetOrder[1],
    targetOrder[0],
    targetOrder[2],
  ];
  const swapLastTwo: [ShapeType, ShapeType, ShapeType] = [
    targetOrder[0],
    targetOrder[2],
    targetOrder[1],
  ];
  const remainingWrongOrders = shuffleArray(
    ALL_SHAPE_PERMUTATIONS.filter(
      (perm) =>
        !tupleEqual(perm, targetOrder) &&
        !tupleEqual(perm, swapFirstTwo) &&
        !tupleEqual(perm, swapLastTwo)
    )
  );
  const wrongShapeOrders = shuffleArray([
    swapFirstTwo,
    swapLastTwo,
    remainingWrongOrders[0],
  ]);

  const correctColors = otherColorPerms[0];

  // Domain-specific visual cues (all still use the exact same 3 shapes & RGB primary colours)
  const shuffledTransforms = shuffleArray(FORM_CONSTANCY_TRANSFORMS);
  const useFormConstancy = domain === 'form-constancy';

  const targetSpatialLayout: SpatialLayoutId | undefined =
    domain === 'visual-spatial-relations'
      ? forcedSpatialLayout ?? SPATIAL_LAYOUTS[trialIndex % SPATIAL_LAYOUTS.length]
      : undefined;

  const altLayouts = targetSpatialLayout
    ? shuffleArray(SPATIAL_LAYOUTS.filter((l) => l !== targetSpatialLayout))
    : [];

  // One near-miss distractor carries the exact target colour order (colour interference lure)
  const rawOptions: Array<{
    shapes: [ColoredShape, ColoredShape, ColoredShape];
    isCorrect: boolean;
    spatialLayout?: SpatialLayoutId;
    bgSeed?: number;
  }> = [
    {
      shapes: combineShapesAndColors(
        targetOrder,
        correctColors,
        useFormConstancy ? shuffledTransforms[0] : undefined
      ),
      isCorrect: true,
      spatialLayout: targetSpatialLayout,
      bgSeed: trialIndex * 17 + 3,
    },
    {
      // Wrong shape order + target colour sequence (colour lure)
      shapes: combineShapesAndColors(
        wrongShapeOrders[0],
        targetColors,
        useFormConstancy ? shuffledTransforms[1] : undefined
      ),
      isCorrect: false,
      spatialLayout: targetSpatialLayout,
      bgSeed: trialIndex * 17 + 7,
    },
    {
      // In Spatial Relations, one distractor keeps the same shape order but uses a DIFFERENT 2D layout!
      shapes: combineShapesAndColors(
        domain === 'visual-spatial-relations' ? targetOrder : wrongShapeOrders[1],
        otherColorPerms[1],
        useFormConstancy ? shuffledTransforms[2] : undefined
      ),
      isCorrect: false,
      spatialLayout:
        domain === 'visual-spatial-relations' ? altLayouts[0] : targetSpatialLayout,
      bgSeed: trialIndex * 17 + 11,
    },
    {
      shapes: combineShapesAndColors(
        wrongShapeOrders[2],
        otherColorPerms[2],
        useFormConstancy ? shuffledTransforms[3] : undefined
      ),
      isCorrect: false,
      spatialLayout:
        domain === 'visual-spatial-relations' ? altLayouts[1] : targetSpatialLayout,
      bgSeed: trialIndex * 17 + 15,
    },
  ];

  const shuffled = shuffleArray(rawOptions);
  const optionIds: ['A', 'B', 'C', 'D'] = ['A', 'B', 'C', 'D'];

  const options = shuffled.map((item, idx) => ({
    id: optionIds[idx],
    shapes: item.shapes,
    isCorrect: item.isCorrect,
    spatialLayout: item.spatialLayout,
    bgSeed: item.bgSeed,
  })) as [
    VisualPerceptualOption,
    VisualPerceptualOption,
    VisualPerceptualOption,
    VisualPerceptualOption,
  ];

  const correctOptionId = options.find((opt) => opt.isCorrect)!.id;

  return {
    trialIndex,
    domain,
    targetShapes,
    targetSpatialLayout,
    targetBgSeed: trialIndex * 17 + 1,
    options,
    correctOptionId,
  };
}

function buildNonRepeatingShapeSequence(count: number): Array<[ShapeType, ShapeType, ShapeType]> {
  const result: Array<[ShapeType, ShapeType, ShapeType]> = [];
  while (result.length < count) {
    const batch = shuffleArray(ALL_SHAPE_PERMUTATIONS);
    if (result.length > 0 && tupleEqual(result[result.length - 1], batch[0])) {
      const swapIdx = 1 + Math.floor(Math.random() * (batch.length - 1));
      [batch[0], batch[swapIdx]] = [batch[swapIdx], batch[0]];
    }
    for (const item of batch) {
      if (result.length < count) result.push(item);
    }
  }
  return result;
}

/**
 * Generates scored Computerised VPS trials:
 * - mode === 'all': 16 progressive trials (4 trials per domain across all 4 VPS domains)
 * - single domain mode: 6 focused trials for the selected VPS domain
 * Guarantees no two consecutive trials share the same target shape arrangement.
 */
export function generateVisualPerceptualDeck(
  mode: VpsTestMode = 'all'
): VisualPerceptualTrialStimulus[] {
  const domainsToRun: Array<{ domain: VpsDomain; count: number }> =
    mode === 'all'
      ? [
          { domain: 'visual-discrimination', count: 4 },
          { domain: 'figure-ground', count: 4 },
          { domain: 'form-constancy', count: 4 },
          { domain: 'visual-spatial-relations', count: 4 },
        ]
      : [{ domain: mode, count: 6 }];

  const totalCount = domainsToRun.reduce((sum, item) => sum + item.count, 0);
  const shapePool = buildNonRepeatingShapeSequence(totalCount);
  const colorPool = shuffleArray([
    ...COLOR_PERMUTATIONS,
    ...COLOR_PERMUTATIONS,
    ...COLOR_PERMUTATIONS,
  ]).slice(0, totalCount);
  const layoutPool = shuffleArray(SPATIAL_LAYOUTS);

  const deck: VisualPerceptualTrialStimulus[] = [];
  let idx = 0;
  let spatialIdx = 0;

  for (const block of domainsToRun) {
    for (let i = 0; i < block.count; i++) {
      const layout =
        block.domain === 'visual-spatial-relations'
          ? layoutPool[spatialIdx++ % layoutPool.length]
          : undefined;
      deck.push(
        generateVisualPerceptualTrial(idx, block.domain, colorPool[idx], shapePool[idx], layout)
      );
      idx++;
    }
  }

  return deck;
}

export function summarizeVisualPerceptual(
  trials: VisualPerceptualTrialRecord[]
): VisualPerceptualResult {
  const totalTrials = trials.length;
  const correctCount = trials.filter((t) => t.isCorrect).length;
  const incorrectCount = totalTrials - correctCount;
  const accuracyPct = totalTrials > 0 ? (correctCount / totalTrials) * 100 : 0;
  const avgResponseTimeMs =
    totalTrials > 0
      ? trials.reduce((acc, t) => acc + t.responseTimeMs, 0) / totalTrials
      : 0;

  const domainSummaries: VpsDomainSummary[] = VPS_DOMAINS.map((cfg) => {
    const subset = trials.filter((t) => t.domain === cfg.domain);
    const dTotal = subset.length;
    const dCorrect = subset.filter((t) => t.isCorrect).length;
    const dIncorrect = dTotal - dCorrect;
    const dAccuracy = dTotal > 0 ? (dCorrect / dTotal) * 100 : 0;
    const dAvgRt =
      dTotal > 0
        ? subset.reduce((acc, t) => acc + t.responseTimeMs, 0) / dTotal
        : 0;

    return {
      domain: cfg.domain,
      label: cfg.label,
      shortLabel: cfg.shortLabel,
      totalTrials: dTotal,
      correctCount: dCorrect,
      incorrectCount: dIncorrect,
      accuracyPct: dAccuracy,
      avgResponseTimeMs: dAvgRt,
    };
  }).filter((d) => d.totalTrials > 0);

  return {
    completedAt: new Date().toISOString(),
    totalTrials,
    correctCount,
    incorrectCount,
    accuracyPct,
    avgResponseTimeMs,
    domainSummaries,
    trials,
  };
}

/* ============================================================================
 * CSV EXPORT UTILITY
 * ============================================================================ */

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSessionToCSV(session: AssessmentSession): void {
  const rows: Array<Array<string | number | boolean>> = [];

  rows.push(['OptoAssess Clinical Visual Assessment Report']);
  rows.push(['Patient Name', session.participant.participantName || 'Not entered']);
  rows.push(['Age', session.participant.age || 'N/A']);
  rows.push(['Refractive Error', session.participant.refractiveError || 'N/A']);
  rows.push(['Correction Status', session.participant.correctionStatus]);
  rows.push(['Test Date', session.participant.testDate]);
  rows.push([]);

  rows.push([
    'Test',
    'Total Trials',
    'Correct',
    'Incorrect',
    'Accuracy (%)',
    'Average Response Time (ms)',
  ]);

  if (session.visualCrowding) {
    rows.push([
      'Visual Crowding (VC)',
      session.visualCrowding.totalTrials,
      session.visualCrowding.correctCount,
      session.visualCrowding.incorrectCount,
      session.visualCrowding.accuracyPct.toFixed(1),
      Math.round(session.visualCrowding.avgResponseTimeMs),
    ]);
  }
  if (session.flanker) {
    rows.push([
      'Flanker Interference',
      session.flanker.totalTrials,
      session.flanker.correctCount,
      session.flanker.incorrectCount,
      session.flanker.accuracyPct.toFixed(1),
      Math.round(session.flanker.avgResponseTimeMs),
    ]);
  }
  if (session.visualPerceptual) {
    rows.push([
      'Visual Perceptual Skills (VP)',
      session.visualPerceptual.totalTrials,
      session.visualPerceptual.correctCount,
      session.visualPerceptual.incorrectCount,
      session.visualPerceptual.accuracyPct.toFixed(1),
      Math.round(session.visualPerceptual.avgResponseTimeMs),
    ]);
  }

  if (session.visualCrowding) {
    rows.push([]);
    rows.push(['Visual Crowding — Level-Wise Breakdown']);
    rows.push([
      'Level',
      'Difficulty',
      'Letters',
      'Trials',
      'Correct',
      'Incorrect',
      'Accuracy (%)',
      'Avg RT (ms)',
    ]);
    for (const lvl of session.visualCrowding.levelSummaries) {
      rows.push([
        `Level ${lvl.level}`,
        lvl.label,
        lvl.totalLetters,
        lvl.totalTrials,
        lvl.correctCount,
        lvl.incorrectCount,
        lvl.accuracyPct.toFixed(1),
        Math.round(lvl.avgResponseTimeMs),
      ]);
    }

    rows.push([]);
    rows.push(['Visual Crowding — Trial Log']);
    rows.push(['Trial', 'Level', 'Target Position', 'Selected', 'Correct', 'Response Time (ms)']);
    for (const t of session.visualCrowding.trials) {
      rows.push([
        t.trialNumber,
        t.level,
        t.targetDirection,
        t.selectedDirection,
        t.isCorrect ? 'Yes' : 'No',
        Math.round(t.responseTimeMs),
      ]);
    }
  }

  if (session.flanker) {
    rows.push([]);
    rows.push(['Flanker Interference — Condition Summary']);
    rows.push([
      'Congruent Accuracy (%)',
      session.flanker.congruentAccuracyPct.toFixed(1),
      'Congruent Avg RT (ms)',
      Math.round(session.flanker.congruentAvgRtMs),
    ]);
    rows.push([
      'Incongruent Accuracy (%)',
      session.flanker.incongruentAccuracyPct.toFixed(1),
      'Incongruent Avg RT (ms)',
      Math.round(session.flanker.incongruentAvgRtMs),
    ]);
    rows.push([
      'Interference Effect (Incongruent - Congruent ms)',
      Math.round(session.flanker.interferenceEffectMs),
    ]);

    if (session.flanker.severitySummaries?.length) {
      rows.push([]);
      rows.push(['Flanker Interference — Severity Breakdown']);
      rows.push(['Severity', 'Arrows', 'Trials', 'Correct', 'Incorrect', 'Accuracy (%)', 'Avg RT (ms)']);
      for (const s of session.flanker.severitySummaries) {
        rows.push([
          s.label,
          s.totalArrows,
          s.totalTrials,
          s.correctCount,
          s.incorrectCount,
          s.accuracyPct.toFixed(1),
          Math.round(s.avgResponseTimeMs),
        ]);
      }
    }

    rows.push([]);
    rows.push(['Flanker Interference — Trial Log']);
    rows.push([
      'Trial',
      'Severity',
      'Condition',
      'Target Arrow',
      'Flanker Arrows',
      'Selected',
      'Correct',
      'Response Time (ms)',
    ]);
    for (const t of session.flanker.trials) {
      rows.push([
        t.trialNumber,
        t.severity || 'mild',
        t.condition,
        t.targetDirection,
        t.flankerDirection,
        t.selectedDirection,
        t.isCorrect ? 'Yes' : 'No',
        Math.round(t.responseTimeMs),
      ]);
    }
  }

  if (session.visualPerceptual) {
    if (session.visualPerceptual.domainSummaries?.length) {
      rows.push([]);
      rows.push(['Computerised VPS Assessment — Domain-Wise Breakdown']);
      rows.push([
        'Domain',
        'Trials',
        'Correct',
        'Incorrect',
        'Accuracy (%)',
        'Tier Split (E/M/H)',
        'Median RT (ms)',
        'Avg RT (ms)',
      ]);
      for (const d of session.visualPerceptual.domainSummaries) {
        rows.push([
          d.label,
          d.totalTrials,
          d.correctCount,
          d.incorrectCount,
          d.accuracyPct.toFixed(1),
          d.tierSplit || '—',
          d.medianResponseTimeMs !== undefined ? Math.round(d.medianResponseTimeMs) : '—',
          Math.round(d.avgResponseTimeMs),
        ]);
      }
    }

    rows.push([]);
    rows.push(['Computerised VPS Assessment — Trial Log']);
    rows.push([
      'Trial',
      'Item ID',
      'VPS Domain',
      'Tier',
      'Correct Option',
      'Selected Option',
      'Error Type',
      'Correct',
      'Response Time (ms)',
    ]);
    for (const t of session.visualPerceptual.trials) {
      rows.push([
        t.trialNumber,
        t.itemId || `VPS_${t.trialNumber}`,
        t.domain ? getVpsDomainLabel(t.domain) : 'Visual Discrimination',
        t.difficultyTier || t.targetPattern || '—',
        t.correctOptionId,
        t.selectedOptionId,
        t.distractorErrorType || (t.isCorrect ? 'NONE' : 'INCORRECT'),
        t.isCorrect ? 'Yes' : 'No',
        Math.round(t.responseTimeMs),
      ]);
    }
  }

  const csvContent = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\n');

  const safeName = (session.participant.participantName?.trim() || 'patient')
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `optoassess_${safeName}_${session.participant.testDate || 'report'}.csv`;
  saveTextFile(csvContent, filename, 'text/csv;charset=utf-8;');
}
