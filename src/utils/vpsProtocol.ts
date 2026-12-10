import {
  VisualPerceptualResult,
  VisualPerceptualTrialRecord,
  VpsDifficultyTier,
  VpsDomain,
  VpsDomainCode,
  VpsDomainSummary,
  VpsScope,
} from '../types/assessment';
import { saveTextFile } from './nativeDownload';

export type Point2D = [number, number];

export type ColoredPatternKind = 'hatch' | 'crosshatch' | 'dots' | 'stripes' | 'solid' | 'tint';

export interface ColorPalette {
  name: string;
  primary: string;     // main contour / outline stroke
  secondary: string;   // chord / secondary accent / arrow
  accent: string;      // dot / marker / ring
  tertiary: string;    // extra element (hook / outer clutter)
  fillSoft: string;    // translucent tinted fill
  patternInk: string;  // hatch / dot pattern stroke
}

/**
 * Calibrated clinical high-contrast color palettes for colored geometric VPS patterns.
 */
export const VPS_COLOR_PALETTES: ColorPalette[] = [
  {
    name: 'Cobalt & Crimson',
    primary: '#1D4ED8',
    secondary: '#DC2626',
    accent: '#16A34A',
    tertiary: '#D97706',
    fillSoft: '#DBEAFE',
    patternInk: '#2563EB',
  },
  {
    name: 'Emerald & Violet',
    primary: '#15803D',
    secondary: '#7C3AED',
    accent: '#DC2626',
    tertiary: '#2563EB',
    fillSoft: '#DCFCE7',
    patternInk: '#16A34A',
  },
  {
    name: 'Crimson & Teal',
    primary: '#B91C1C',
    secondary: '#0F766E',
    accent: '#2563EB',
    tertiary: '#9333EA',
    fillSoft: '#FEE2E2',
    patternInk: '#DC2626',
  },
  {
    name: 'Violet & Amber',
    primary: '#6D28D9',
    secondary: '#D97706',
    accent: '#0D9488',
    tertiary: '#DC2626',
    fillSoft: '#EDE9FE',
    patternInk: '#7C3AED',
  },
  {
    name: 'Teal & Magenta',
    primary: '#0F766E',
    secondary: '#BE185D',
    accent: '#2563EB',
    tertiary: '#D97706',
    fillSoft: '#CCFBF1',
    patternInk: '#0D9488',
  },
  {
    name: 'Amber & Indigo',
    primary: '#B45309',
    secondary: '#3730A3',
    accent: '#16A34A',
    tertiary: '#DC2626',
    fillSoft: '#FEF3C7',
    patternInk: '#D97706',
  },
];

/* ---------------- Structured Stimulus Payloads ---------------- */

export interface VdStimulusData {
  kind: 'VD';
  points: Point2D[];
  isOpenPolyline: boolean;
  gapPoint?: Point2D;
  chord: [Point2D, Point2D];
  extraChord?: [Point2D, Point2D];
  dot: Point2D;
  palette: ColorPalette;
  patternKind: ColoredPatternKind;
}

export interface FgClutterData {
  polygons: Array<{ points: Point2D[]; color: string }>;
  horizontalLines: Array<{ y: number; color: string }>;
  hasDiagonals: boolean;
  diagonalColor: string;
  hasHardOverlay: boolean;
  hardOverlayColor: string;
}

export interface FgStimulusData {
  kind: 'FG';
  targetPolygon: Point2D[];
  isIncompletePolyline: boolean;
  clutter: FgClutterData | null;
  palette: ColorPalette;
  patternKind: ColoredPatternKind;
  showFillOnTarget: boolean;
}

export interface FcStimulusData {
  kind: 'FC';
  points: Point2D[];
  angle: number;
  scaleX: number;
  scaleY: number;
  fillMode: 'outline' | 'hatch' | 'crosshatch' | 'dots' | 'solid';
  palette: ColorPalette;
}

export interface VsrConstellationData {
  hasFrame: boolean;
  dot1: Point2D;
  arrowPos: Point2D;
  arrowRot: number;
  ring: Point2D;
  hasHook: boolean;
  hookPos: Point2D;
  hookRot: number;
}

export interface VsrStimulusData {
  kind: 'VSR';
  constellation: VsrConstellationData;
  mirrorX: boolean;
  palette: ColorPalette;
  gridTint: string;
}

export type SymShapeKind =
  | 'square'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'cross'
  | 'hexagon';

export type SymLayoutKind =
  | 'row'
  | 'pyramid'
  | 'inverted-pyramid'
  | 'l-left'
  | 'l-right'
  | 'diag-up'
  | 'diag-down';

export interface SymPlacedShape {
  shape: SymShapeKind;
  color: string;
  rotationDeg: number;
  scale: number;
}

export interface SymStimulusData {
  kind: 'SYM';
  shapes: SymPlacedShape[];
  layout: SymLayoutKind;
  clutterSeed: number | null;
}

export type VpsStimulusData =
  | VdStimulusData
  | FgStimulusData
  | FcStimulusData
  | VsrStimulusData
  | SymStimulusData;

export interface VpsOptionSlot {
  slot: 1 | 2 | 3 | 4;
  stimulus: VpsStimulusData;
  errorType: string | null;
}

export interface VpsProtocolTrial {
  domain: VpsDomain;
  domainCode: VpsDomainCode;
  domainName: string;
  trialType: 'PRACTICE' | 'SCORED';
  itemId: string;
  difficultyTier: VpsDifficultyTier;
  targetPosition: 1 | 2 | 3 | 4;
  prompt: string;
  target: VpsStimulusData;
  options: [VpsOptionSlot, VpsOptionSlot, VpsOptionSlot, VpsOptionSlot];
}

export const DOMAIN_CODE_TO_ID: Record<VpsDomainCode, VpsDomain> = {
  VD: 'visual-discrimination',
  FG: 'figure-ground',
  FC: 'form-constancy',
  VSR: 'visual-spatial-relations',
  SYM: 'shape-symbol-matching',
};

export const DOMAIN_ID_TO_CODE: Record<VpsDomain, VpsDomainCode> = {
  'visual-discrimination': 'VD',
  'figure-ground': 'FG',
  'form-constancy': 'FC',
  'visual-spatial-relations': 'VSR',
  'shape-symbol-matching': 'SYM',
};

export const VPS_TIMING = {
  FIXATION_MS: 500,
  TIMEOUT_MS: 15000,
  PRACTICE_FEEDBACK_MS: 1000,
  ITI_MS: 750,
} as const;

/* ---------------- Deterministic PRNG (mulberry32) ---------------- */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tierForIndex(i: number): VpsDifficultyTier {
  return i < 4 ? 'EASY' : i < 8 ? 'MODERATE' : 'HARD';
}

function arrangeOptions(
  correctStim: VpsStimulusData,
  distractors: Array<{ stimulus: VpsStimulusData; errorType: string }>,
  targetSlot: 1 | 2 | 3 | 4
): [VpsOptionSlot, VpsOptionSlot, VpsOptionSlot, VpsOptionSlot] {
  const slots: Array<VpsOptionSlot | null> = [null, null, null, null];
  slots[targetSlot - 1] = {
    slot: targetSlot,
    stimulus: correctStim,
    errorType: null,
  };
  let dIdx = 0;
  for (let s = 0; s < 4; s++) {
    if (!slots[s]) {
      const d = distractors[dIdx++];
      slots[s] = {
        slot: (s + 1) as 1 | 2 | 3 | 4,
        stimulus: d.stimulus,
        errorType: d.errorType,
      };
    }
  }
  return slots as [VpsOptionSlot, VpsOptionSlot, VpsOptionSlot, VpsOptionSlot];
}

function makePolygon(
  rng: () => number,
  sides: number,
  rMin: number,
  rMax: number
): Point2D[] {
  const pts: Point2D[] = [];
  for (let k = 0; k < sides; k++) {
    const baseAngle = (2 * Math.PI * k) / sides - Math.PI / 2;
    const jitterAngle = baseAngle + (rng() - 0.5) * ((0.38 / sides) * 4);
    const rad = rMin + rng() * (rMax - rMin);
    pts.push([Math.cos(jitterAngle) * rad, Math.sin(jitterAngle) * rad]);
  }
  return pts;
}

/* ============================================================================
 * DOMAIN 1: VISUAL DISCRIMINATION (VD — 3 Practice + 12 Scored)
 * ============================================================================ */

function buildVisualDiscrimination(): VpsProtocolTrial[] {
  const rng = mulberry32(101);
  const items: VpsProtocolTrial[] = [];
  const patterns: ColoredPatternKind[] = ['hatch', 'dots', 'crosshatch', 'stripes'];

  function createVdTrial(
    trialType: 'PRACTICE' | 'SCORED',
    itemId: string,
    tier: VpsDifficultyTier,
    targetSlot: 1 | 2 | 3 | 4,
    seqIndex: number
  ): VpsProtocolTrial {
    const sides = tier === 'EASY' ? 4 : tier === 'MODERATE' ? 5 : 7;
    const pts = makePolygon(rng, sides, 24, 38);
    const p0 = pts[0];
    const pMid = pts[Math.floor(sides / 2)];
    const pAlt = pts[(Math.floor(sides / 2) + 1) % sides];
    const dotX = (p0[0] + pAlt[0]) * 0.32;
    const dotY = (p0[1] + pAlt[1]) * 0.32;
    const shiftMag = tier === 'EASY' ? 13 : tier === 'MODERATE' ? 8 : 5;
    const angleShift = tier === 'EASY' ? 11 : tier === 'MODERATE' ? 7.5 : 4.5;
    const extraChord: [Point2D, Point2D] | undefined =
      tier === 'HARD' ? [pts[1], pts[sides - 2]] : undefined;

    const palette = VPS_COLOR_PALETTES[seqIndex % VPS_COLOR_PALETTES.length];
    const patternKind = patterns[seqIndex % patterns.length];

    const baseStim: VdStimulusData = {
      kind: 'VD',
      points: pts,
      isOpenPolyline: false,
      chord: [p0, pMid],
      extraChord,
      dot: [dotX, dotY],
      palette,
      patternKind,
    };

    // Distractor A: Internal detail shift (dot moved)
    const distA: VdStimulusData = {
      ...baseStim,
      dot: [dotX + shiftMag, dotY - shiftMag],
    };

    // Distractor B: Contour gap (open closing edge)
    const last = pts[pts.length - 1];
    const gapRatio = tier === 'EASY' ? 0.65 : tier === 'MODERATE' ? 0.74 : 0.82;
    const gapPt: Point2D = [
      p0[0] + (last[0] - p0[0]) * gapRatio,
      p0[1] + (last[1] - p0[1]) * gapRatio,
    ];
    const distB: VdStimulusData = {
      ...baseStim,
      isOpenPolyline: true,
      gapPoint: gapPt,
    };

    // Distractor C: Angle / proportion shift on vertex 1
    const ptsC: Point2D[] = pts.map((p, idx) =>
      idx === 1 ? [p[0] + angleShift, p[1] - angleShift * 0.6] : p
    );
    const distC: VdStimulusData = {
      ...baseStim,
      points: ptsC,
      chord: [ptsC[0], ptsC[Math.floor(sides / 2)]],
      extraChord: tier === 'HARD' ? [ptsC[1], ptsC[sides - 2]] : undefined,
    };

    return {
      domain: 'visual-discrimination',
      domainCode: 'VD',
      domainName: 'Visual Discrimination',
      trialType,
      itemId,
      difficultyTier: tier,
      targetPosition: targetSlot,
      prompt: 'Select the option that matches the colored target pattern exactly.',
      target: baseStim,
      options: arrangeOptions(
        baseStim,
        [
          { stimulus: distA, errorType: 'INTERNAL_DETAIL' },
          { stimulus: distB, errorType: 'CONTOUR_GAP' },
          { stimulus: distC, errorType: 'ANGLE_PROPORTION_SHIFT' },
        ],
        targetSlot
      ),
    };
  }

  for (let p = 0; p < 3; p++) {
    items.push(
      createVdTrial('PRACTICE', `VD_P${p + 1}`, 'EASY', ((p % 4) + 1) as 1 | 2 | 3 | 4, p)
    );
  }
  for (let i = 0; i < 12; i++) {
    items.push(
      createVdTrial(
        'SCORED',
        `VD_${String(i + 1).padStart(2, '0')}`,
        tierForIndex(i),
        (((i * 3 + 1) % 4) + 1) as 1 | 2 | 3 | 4,
        i + 3
      )
    );
  }
  return items;
}

/* ============================================================================
 * DOMAIN 2: FIGURE-GROUND PERCEPTION (FG — 3 Practice + 12 Scored)
 * ============================================================================ */

function buildFigureGround(): VpsProtocolTrial[] {
  const rng = mulberry32(202);
  const items: VpsProtocolTrial[] = [];
  const patterns: ColoredPatternKind[] = ['hatch', 'dots', 'stripes', 'crosshatch'];

  function buildClutter(tier: VpsDifficultyTier, palette: ColorPalette): FgClutterData {
    const clutterColors = [palette.primary, palette.secondary, palette.accent, palette.tertiary];
    const polyCount = tier === 'EASY' ? 2 : tier === 'MODERATE' ? 3 : 4;
    const polygons: Array<{ points: Point2D[]; color: string }> = [];
    for (let p = 0; p < polyCount; p++) {
      polygons.push({
        points: makePolygon(rng, 5, 36, 62),
        color: clutterColors[p % clutterColors.length],
      });
    }

    const hatchCount = tier === 'EASY' ? 3 : tier === 'MODERATE' ? 6 : 10;
    const horizontalLines: Array<{ y: number; color: string }> = [];
    for (let h = 0; h < hatchCount; h++) {
      const y = -58 + (116 * h) / Math.max(1, hatchCount - 1);
      horizontalLines.push({
        y,
        color: clutterColors[(h + 1) % clutterColors.length],
      });
    }

    return {
      polygons,
      horizontalLines,
      hasDiagonals: tier !== 'EASY',
      diagonalColor: palette.secondary,
      hasHardOverlay: tier === 'HARD',
      hardOverlayColor: palette.primary,
    };
  }

  function createFgTrial(
    trialType: 'PRACTICE' | 'SCORED',
    itemId: string,
    tier: VpsDifficultyTier,
    targetSlot: 1 | 2 | 3 | 4,
    seqIndex: number
  ): VpsProtocolTrial {
    const sides = tier === 'EASY' ? 4 : tier === 'MODERATE' ? 5 : 6;
    const tPts = makePolygon(rng, sides, 22, 34);
    const palette = VPS_COLOR_PALETTES[(seqIndex + 2) % VPS_COLOR_PALETTES.length];
    const patternKind = patterns[seqIndex % patterns.length];
    const clutter = buildClutter(tier, palette);

    const targetStim: FgStimulusData = {
      kind: 'FG',
      targetPolygon: tPts,
      isIncompletePolyline: false,
      clutter: null,
      palette,
      patternKind,
      showFillOnTarget: true,
    };

    const correctStim: FgStimulusData = {
      kind: 'FG',
      targetPolygon: tPts,
      isIncompletePolyline: false,
      clutter,
      palette,
      patternKind,
      showFillOnTarget: false,
    };

    // Distractor A: Incomplete contour
    const distA: FgStimulusData = {
      ...correctStim,
      targetPolygon: tPts.slice(0, sides - 1),
      isIncompletePolyline: true,
    };

    // Distractor B: Decoy pinched vertex
    const distB: FgStimulusData = {
      ...correctStim,
      targetPolygon: tPts.map((p, idx) =>
        idx === 1 ? [p[0] * 0.35, p[1] * 0.35] : p
      ),
    };

    // Distractor C: Chiral mirror decoy
    const distC: FgStimulusData = {
      ...correctStim,
      targetPolygon: tPts.map((p) => [-p[0], p[1]]),
    };

    return {
      domain: 'figure-ground',
      domainCode: 'FG',
      domainName: 'Figure-Ground Perception',
      trialType,
      itemId,
      difficultyTier: tier,
      targetPosition: targetSlot,
      prompt: 'Locate the exact unrotated target contour embedded within the colored background pattern.',
      target: targetStim,
      options: arrangeOptions(
        correctStim,
        [
          { stimulus: distA, errorType: 'INCOMPLETE_CONTOUR' },
          { stimulus: distB, errorType: 'DECOY_VERTEX' },
          { stimulus: distC, errorType: 'CHIRAL_DECOY' },
        ],
        targetSlot
      ),
    };
  }

  for (let p = 0; p < 3; p++) {
    items.push(
      createFgTrial('PRACTICE', `FG_P${p + 1}`, 'EASY', (((p + 1) % 4) + 1) as 1 | 2 | 3 | 4, p)
    );
  }
  for (let i = 0; i < 12; i++) {
    items.push(
      createFgTrial(
        'SCORED',
        `FG_${String(i + 1).padStart(2, '0')}`,
        tierForIndex(i),
        (((i * 3 + 2) % 4) + 1) as 1 | 2 | 3 | 4,
        i + 3
      )
    );
  }
  return items;
}

/* ============================================================================
 * DOMAIN 3: FORM CONSTANCY (FC — 3 Practice + 12 Scored)
 * ============================================================================ */

function buildFormConstancy(): VpsProtocolTrial[] {
  const rng = mulberry32(303);
  const items: VpsProtocolTrial[] = [];

  function createFcTrial(
    trialType: 'PRACTICE' | 'SCORED',
    itemId: string,
    tier: VpsDifficultyTier,
    targetSlot: 1 | 2 | 3 | 4,
    seqIndex: number
  ): VpsProtocolTrial {
    const basePts: Point2D[] = [
      [-24, -28],
      [14 + Math.round((rng() - 0.5) * 10), -28],
      [14, -6],
      [32, -6 + Math.round((rng() - 0.5) * 8)],
      [32, 24],
      [-8, 24],
      [-24, 8],
    ];

    let angle = 90;
    let scale = 1.25;
    let optionFillMode: FcStimulusData['fillMode'] = 'hatch';

    if (tier === 'EASY') {
      angle = rng() > 0.5 ? 90 : 180;
      scale = rng() > 0.5 ? 0.72 : 1.32;
      optionFillMode = seqIndex % 2 === 0 ? 'hatch' : 'dots';
    } else if (tier === 'MODERATE') {
      const angles = [45, 135, 225, 315];
      angle = angles[Math.floor(rng() * angles.length)];
      scale = rng() > 0.5 ? 0.78 : 1.25;
      optionFillMode = seqIndex % 2 === 0 ? 'crosshatch' : 'dots';
    } else {
      angle = 30 + Math.floor(rng() * 10) * 30;
      scale = rng() > 0.5 ? 0.8 : 1.22;
      optionFillMode = rng() > 0.5 ? 'hatch' : 'solid';
    }

    const targetPalette = VPS_COLOR_PALETTES[seqIndex % VPS_COLOR_PALETTES.length];
    // Shift option colour palette on Moderate & Hard to reinforce colour-independent form constancy
    const optionPalette =
      tier === 'EASY'
        ? targetPalette
        : VPS_COLOR_PALETTES[(seqIndex + 3) % VPS_COLOR_PALETTES.length];

    const targetStim: FcStimulusData = {
      kind: 'FC',
      points: basePts,
      angle: 0,
      scaleX: 1,
      scaleY: 1,
      fillMode: 'outline',
      palette: targetPalette,
    };

    const correctStim: FcStimulusData = {
      kind: 'FC',
      points: basePts,
      angle,
      scaleX: scale,
      scaleY: scale,
      fillMode: optionFillMode,
      palette: optionPalette,
    };

    // Distractor A: Chiral mirror flip
    const distA: FcStimulusData = {
      ...correctStim,
      scaleX: -scale,
      scaleY: scale,
    };

    // Distractor B: Proportion foil (step shifted inward)
    const distB: FcStimulusData = {
      ...correctStim,
      points: basePts.map((p, idx) => (idx === 1 || idx === 2 ? [p[0] - 12, p[1]] : p)),
    };

    // Distractor C: Aspect/corner foil
    const distC: FcStimulusData = {
      ...correctStim,
      points: basePts.map((p, idx) => (idx === 6 ? [-24, 24] : [p[0] * 1.15, p[1] * 0.88])),
    };

    return {
      domain: 'form-constancy',
      domainCode: 'FC',
      domainName: 'Form Constancy',
      trialType,
      itemId,
      difficultyTier: tier,
      targetPosition: targetSlot,
      prompt:
        'Identify the matching form despite changes in size, rotation, color, or pattern fill (ignore mirror flips).',
      target: targetStim,
      options: arrangeOptions(
        correctStim,
        [
          { stimulus: distA, errorType: 'CHIRAL_MIRROR' },
          { stimulus: distB, errorType: 'PROPORTION_FOIL' },
          { stimulus: distC, errorType: 'ASPECT_CORNER_FOIL' },
        ],
        targetSlot
      ),
    };
  }

  for (let p = 0; p < 3; p++) {
    items.push(
      createFcTrial('PRACTICE', `FC_P${p + 1}`, 'EASY', (((p + 2) % 4) + 1) as 1 | 2 | 3 | 4, p)
    );
  }
  for (let i = 0; i < 12; i++) {
    items.push(
      createFcTrial(
        'SCORED',
        `FC_${String(i + 1).padStart(2, '0')}`,
        tierForIndex(i),
        (((i * 3 + 3) % 4) + 1) as 1 | 2 | 3 | 4,
        i + 3
      )
    );
  }
  return items;
}

/* ============================================================================
 * DOMAIN 4: VISUAL SPATIAL RELATIONS (VSR — 3 Practice + 12 Scored)
 * ============================================================================ */

function buildVisualSpatialRelations(): VpsProtocolTrial[] {
  const rng = mulberry32(404);
  const items: VpsProtocolTrial[] = [];

  function createVsrTrial(
    trialType: 'PRACTICE' | 'SCORED',
    itemId: string,
    tier: VpsDifficultyTier,
    targetSlot: 1 | 2 | 3 | 4,
    seqIndex: number
  ): VpsProtocolTrial {
    const arrowAngles = [0, 90, 180, 270];
    const cfg: VsrConstellationData = {
      hasFrame: tier !== 'HARD',
      dot1: [-20, -20],
      arrowPos: [4, 2],
      arrowRot: arrowAngles[Math.floor(rng() * 4)],
      ring: [26, 22],
      hasHook: tier !== 'EASY',
      hookPos: [24, -22],
      hookRot: arrowAngles[Math.floor(rng() * 4)],
    };

    const palette = VPS_COLOR_PALETTES[(seqIndex + 4) % VPS_COLOR_PALETTES.length];
    const gridTint = palette.fillSoft;

    const targetStim: VsrStimulusData = {
      kind: 'VSR',
      constellation: cfg,
      mirrorX: false,
      palette,
      gridTint,
    };

    // Distractor A: Mirror reversal
    const distA: VsrStimulusData = {
      ...targetStim,
      mirrorX: true,
    };

    // Distractor B: Relative position shift of dot1
    const distB: VsrStimulusData = {
      ...targetStim,
      constellation: { ...cfg, dot1: [-20, 22] },
    };

    // Distractor C: Orientation flip (arrow in Easy, hook in Moderate/Hard)
    const distC: VsrStimulusData = {
      ...targetStim,
      constellation:
        tier === 'EASY'
          ? { ...cfg, arrowRot: (cfg.arrowRot + 180) % 360 }
          : { ...cfg, hookRot: (cfg.hookRot + 180) % 360 },
    };

    return {
      domain: 'visual-spatial-relations',
      domainCode: 'VSR',
      domainName: 'Visual Spatial Relations',
      trialType,
      itemId,
      difficultyTier: tier,
      targetPosition: targetSlot,
      prompt:
        'Select the colored spatial arrangement matching all relative positions and element orientations.',
      target: targetStim,
      options: arrangeOptions(
        targetStim,
        [
          { stimulus: distA, errorType: 'MIRROR_REVERSAL' },
          { stimulus: distB, errorType: 'RELATIVE_POSITION' },
          { stimulus: distC, errorType: 'ORIENTATION_FLIP' },
        ],
        targetSlot
      ),
    };
  }

  for (let p = 0; p < 3; p++) {
    items.push(
      createVsrTrial('PRACTICE', `VSR_P${p + 1}`, 'EASY', (((p + 3) % 4) + 1) as 1 | 2 | 3 | 4, p)
    );
  }
  for (let i = 0; i < 12; i++) {
    items.push(
      createVsrTrial(
        'SCORED',
        `VSR_${String(i + 1).padStart(2, '0')}`,
        tierForIndex(i),
        (((i * 3) % 4) + 1) as 1 | 2 | 3 | 4,
        i + 3
      )
    );
  }
  return items;
}

/* ============================================================================
 * DOMAIN 5: SHAPE & SYMBOL PATTERN MATCHING (SYM — Changing Shapes + Color Lures)
 * Combines the classic 3-shape sequence (Square, Circle, Triangle) with expanded
 * geometric symbols, RGB color-interference traps, rotation/scale constancy,
 * background clutter, and 2D spatial arrangements that change on every run.
 * ============================================================================ */

const SYM_CORE_SHAPES: SymShapeKind[] = ['square', 'circle', 'triangle'];
const SYM_EXTENDED_SHAPES: SymShapeKind[] = [
  'square',
  'circle',
  'triangle',
  'diamond',
  'star',
  'cross',
  'hexagon',
];

const SYM_PRIMARY_COLORS: string[] = [
  '#DC2626', // Clinical Red
  '#16A34A', // Clinical Green
  '#2563EB', // Clinical Blue
  '#D97706', // Clinical Amber
  '#7C3AED', // Clinical Violet
];

const SYM_SPATIAL_LAYOUTS: SymLayoutKind[] = [
  'pyramid',
  'inverted-pyramid',
  'l-left',
  'l-right',
  'diag-up',
  'diag-down',
];

const SYM_CONFUSABLE_SWAP: Record<SymShapeKind, SymShapeKind> = {
  square: 'diamond',
  diamond: 'square',
  circle: 'hexagon',
  hexagon: 'circle',
  triangle: 'star',
  star: 'triangle',
  cross: 'diamond',
};

function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildSymColorPerm(
  rng: () => number,
  count: number,
  avoid?: string[]
): string[] {
  const pool = SYM_PRIMARY_COLORS.slice(0, count === 3 ? 3 : 4);
  for (let attempt = 0; attempt < 16; attempt++) {
    const candidate = seededShuffle(pool, rng).slice(0, count);
    if (!avoid || candidate.some((c, i) => c !== avoid[i])) {
      return candidate;
    }
  }
  return [...pool.slice(1), pool[0]].slice(0, count);
}

function createSymStimulus(
  shapes: SymShapeKind[],
  colors: string[],
  layout: SymLayoutKind,
  useTransforms: boolean,
  clutterSeed: number | null,
  rng: () => number
): SymStimulusData {
  const rotOptions = [-28, -18, 0, 18, 28, 36];
  const scaleOptions = [0.84, 0.94, 1.0, 1.08];
  return {
    kind: 'SYM',
    layout,
    clutterSeed,
    shapes: shapes.map((shape, idx) => ({
      shape,
      color: colors[idx % colors.length],
      rotationDeg: useTransforms
        ? rotOptions[Math.floor(rng() * rotOptions.length)]
        : 0,
      scale: useTransforms
        ? scaleOptions[Math.floor(rng() * scaleOptions.length)]
        : 1,
    })),
  };
}

function createSymTrial(
  trialType: 'PRACTICE' | 'SCORED',
  itemId: string,
  tier: VpsDifficultyTier,
  targetPos: 1 | 2 | 3 | 4,
  rng: () => number,
  prevShapeSignature: string
): { trial: VpsProtocolTrial; signature: string } {
  const isEasy = tier === 'EASY';
  const isModerate = tier === 'MODERATE';
  const isHard = tier === 'HARD';

  // Pick a fresh non-repeating target shape sequence every trial
  let targetShapes: SymShapeKind[] = [];
  for (let attempt = 0; attempt < 20; attempt++) {
    if (isEasy) {
      targetShapes = seededShuffle(SYM_CORE_SHAPES, rng);
    } else {
      targetShapes = seededShuffle(SYM_EXTENDED_SHAPES, rng).slice(0, 3);
    }
    if (targetShapes.join('-') !== prevShapeSignature) break;
  }
  const signature = targetShapes.join('-');

  const targetLayout: SymLayoutKind = isHard
    ? SYM_SPATIAL_LAYOUTS[Math.floor(rng() * SYM_SPATIAL_LAYOUTS.length)]
    : 'row';

  const altLayouts = seededShuffle(
    SYM_SPATIAL_LAYOUTS.filter((l) => l !== targetLayout),
    rng
  );

  const targetColors = buildSymColorPerm(rng, 3);
  const correctColors = buildSymColorPerm(rng, 3, targetColors);
  const distractorColors2 = buildSymColorPerm(rng, 3, targetColors);
  const distractorColors3 = buildSymColorPerm(rng, 3, targetColors);

  const baseClutterSeed = isEasy ? null : Math.floor(rng() * 10000) + 1;
  const useTransforms = isModerate || isHard;

  // Target stimulus (clean orientation in target box; clutter applied on Moderate/Hard)
  const target = createSymStimulus(
    targetShapes,
    targetColors,
    targetLayout,
    false,
    baseClutterSeed,
    rng
  );

  // Correct Option: exact same shape sequence & layout, STRICTLY DIFFERENT colors
  const correctStim = createSymStimulus(
    targetShapes,
    correctColors,
    targetLayout,
    useTransforms,
    baseClutterSeed ? baseClutterSeed + 11 : null,
    rng
  );

  // Distractor 1: COLOR_LURE_SWAP — copies the exact target colors onto adjacent-swapped shapes!
  const swapFirstTwo: SymShapeKind[] = [targetShapes[1], targetShapes[0], targetShapes[2]];
  const d1 = createSymStimulus(
    swapFirstTwo,
    targetColors,
    targetLayout,
    useTransforms,
    baseClutterSeed ? baseClutterSeed + 23 : null,
    rng
  );

  // Distractor 2:
  // - Easy: ADJACENT_SWAP (swap last two)
  // - Moderate: SYMBOL_SUBSTITUTION (replace one shape with visually confusable geometric foil)
  // - Hard: SPATIAL_LAYOUT_FOIL (exact same shapes, WRONG 2D spatial layout!)
  const swapLastTwo: SymShapeKind[] = [targetShapes[0], targetShapes[2], targetShapes[1]];
  let d2: SymStimulusData;
  let d2Type: string;

  if (isHard) {
    d2 = createSymStimulus(
      targetShapes,
      distractorColors2,
      altLayouts[0],
      useTransforms,
      baseClutterSeed ? baseClutterSeed + 37 : null,
      rng
    );
    d2Type = 'SPATIAL_LAYOUT_FOIL';
  } else if (isModerate) {
    const subIdx = Math.floor(rng() * 3);
    const subShapes = [...targetShapes];
    const candidate = SYM_CONFUSABLE_SWAP[subShapes[subIdx]];
    subShapes[subIdx] = subShapes.includes(candidate)
      ? SYM_EXTENDED_SHAPES.find((s) => !subShapes.includes(s)) ?? candidate
      : candidate;
    d2 = createSymStimulus(
      subShapes,
      distractorColors2,
      targetLayout,
      useTransforms,
      baseClutterSeed ? baseClutterSeed + 37 : null,
      rng
    );
    d2Type = 'SYMBOL_SUBSTITUTION';
  } else {
    d2 = createSymStimulus(
      swapLastTwo,
      distractorColors2,
      targetLayout,
      false,
      null,
      rng
    );
    d2Type = 'ADJACENT_SWAP';
  }

  // Distractor 3: Full permutation / reversed order foil (+ alt layout on Hard)
  const reversedShapes: SymShapeKind[] = [targetShapes[2], targetShapes[1], targetShapes[0]];
  const d3 = createSymStimulus(
    reversedShapes,
    distractorColors3,
    isHard ? altLayouts[1] : targetLayout,
    useTransforms,
    baseClutterSeed ? baseClutterSeed + 53 : null,
    rng
  );

  const options = arrangeOptions(
    correctStim,
    [
      { stimulus: d1, errorType: 'COLOR_LURE_SWAP' },
      { stimulus: d2, errorType: d2Type },
      { stimulus: d3, errorType: isHard ? 'ORDER_AND_LAYOUT_FOIL' : 'ORDER_REVERSAL_FOIL' },
    ],
    targetPos
  );

  const prompt = isHard
    ? 'Match the EXACT shape symbols and 2D spatial layout — ignore color, size, rotation, and background lines.'
    : isModerate
      ? 'Match the EXACT left-to-right shape sequence — ignore color differences, rotations, and background clutter.'
      : 'Match the EXACT left-to-right shape sequence (Square, Circle, Triangle) — ignore color differences.';

  return {
    signature,
    trial: {
      domain: 'shape-symbol-matching',
      domainCode: 'SYM',
      domainName: 'Shape & Symbol Patterns',
      trialType,
      itemId,
      difficultyTier: tier,
      targetPosition: targetPos,
      prompt,
      target,
      options,
    },
  };
}

export function buildShapeSymbolMatching(seed?: number): VpsProtocolTrial[] {
  const rng = mulberry32(seed ?? Math.floor(Math.random() * 1_000_000_000) + 505);
  const items: VpsProtocolTrial[] = [];
  let prevSig = '';

  const pPos: Array<1 | 2 | 3 | 4> = [2, 4, 1];
  for (let p = 0; p < 3; p++) {
    const res = createSymTrial('PRACTICE', `SYM_P${p + 1}`, 'EASY', pPos[p], rng, prevSig);
    items.push(res.trial);
    prevSig = res.signature;
  }

  for (let i = 0; i < 12; i++) {
    const pos = ((Math.floor(rng() * 4) + i) % 4 + 1) as 1 | 2 | 3 | 4;
    const res = createSymTrial(
      'SCORED',
      `SYM_${String(i + 1).padStart(2, '0')}`,
      tierForIndex(i),
      pos,
      rng,
      prevSig
    );
    items.push(res.trial);
    prevSig = res.signature;
  }

  return items;
}

/* ---------------- Protocol Assembly & Scope Filter ---------------- */

const FIXED_FOUR_DOMAIN_TRIALS: VpsProtocolTrial[] = [
  ...buildVisualDiscrimination(),
  ...buildFigureGround(),
  ...buildFormConstancy(),
  ...buildVisualSpatialRelations(),
];

export const ALL_VPS_PROTOCOL_TRIALS: VpsProtocolTrial[] = [
  ...FIXED_FOUR_DOMAIN_TRIALS,
  ...buildShapeSymbolMatching(505),
];

/**
 * Returns trials for the selected administration scope.
 * Domain 5 (Shape & Symbol Patterns) is freshly randomized on every test run so
 * symbols, colors, and distractors change every time to actively challenge the patient.
 */
export function getVpsTrialsForScope(scope: VpsScope): VpsProtocolTrial[] {
  const freshSymTrials = buildShapeSymbolMatching();
  const fullBattery = [...FIXED_FOUR_DOMAIN_TRIALS, ...freshSymTrials];

  switch (scope) {
    case 'SCORED_60':
      return fullBattery.filter((t) => t.trialType === 'SCORED');
    case 'VD_ONLY':
      return FIXED_FOUR_DOMAIN_TRIALS.filter((t) => t.domainCode === 'VD');
    case 'FG_ONLY':
      return FIXED_FOUR_DOMAIN_TRIALS.filter((t) => t.domainCode === 'FG');
    case 'FC_ONLY':
      return FIXED_FOUR_DOMAIN_TRIALS.filter((t) => t.domainCode === 'FC');
    case 'VSR_ONLY':
      return FIXED_FOUR_DOMAIN_TRIALS.filter((t) => t.domainCode === 'VSR');
    case 'SYM_ONLY':
      return freshSymTrials;
    case 'FULL_WITH_PRACTICE':
    default:
      return fullBattery;
  }
}

export function getSampleTrialForDomain(code: VpsDomainCode): VpsProtocolTrial {
  return (
    ALL_VPS_PROTOCOL_TRIALS.find(
      (t) => t.domainCode === code && t.trialType === 'SCORED' && t.difficultyTier === 'MODERATE'
    ) ?? ALL_VPS_PROTOCOL_TRIALS[0]
  );
}

/* ---------------- Psychometric Summary & CSV Export ---------------- */

export function calcMedian(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? Math.round(sorted[mid])
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function summarizeVpsProtocol(
  allRecords: VisualPerceptualTrialRecord[]
): VisualPerceptualResult {
  const scored = allRecords.filter((r) => r.trialType !== 'PRACTICE');
  const totalTrials = scored.length;
  const correctCount = scored.filter((r) => r.isCorrect).length;
  const incorrectCount = totalTrials - correctCount;
  const accuracyPct = totalTrials > 0 ? (correctCount / totalTrials) * 100 : 0;
  const avgResponseTimeMs =
    totalTrials > 0
      ? scored.reduce((sum, r) => sum + r.responseTimeMs, 0) / totalTrials
      : 0;
  const medianResponseTimeMs = calcMedian(scored.map((r) => r.responseTimeMs));

  const domainMeta: Array<{
    domain: VpsDomain;
    code: VpsDomainCode;
    label: string;
    shortLabel: string;
  }> = [
    {
      domain: 'visual-discrimination',
      code: 'VD',
      label: 'Visual Discrimination',
      shortLabel: 'Visual Discrimination',
    },
    {
      domain: 'figure-ground',
      code: 'FG',
      label: 'Figure-Ground Perception',
      shortLabel: 'Figure-Ground',
    },
    {
      domain: 'form-constancy',
      code: 'FC',
      label: 'Form Constancy',
      shortLabel: 'Form Constancy',
    },
    {
      domain: 'visual-spatial-relations',
      code: 'VSR',
      label: 'Visual Spatial Relations',
      shortLabel: 'Spatial Relations',
    },
    {
      domain: 'shape-symbol-matching',
      code: 'SYM',
      label: 'Shape & Symbol Patterns',
      shortLabel: 'Shape & Symbols',
    },
  ];

  const domainSummaries: VpsDomainSummary[] = domainMeta
    .map((meta) => {
      const subset = scored.filter((r) => r.domain === meta.domain);
      const n = subset.length;
      const correct = subset.filter((r) => r.isCorrect).length;
      const avgRt =
        n > 0 ? subset.reduce((sum, r) => sum + r.responseTimeMs, 0) / n : 0;
      const medRt = calcMedian(subset.map((r) => r.responseTimeMs));

      const tierSplit = (['EASY', 'MODERATE', 'HARD'] as VpsDifficultyTier[])
        .map((tier) => {
          const tItems = subset.filter((r) => r.difficultyTier === tier);
          const tCorrect = tItems.filter((r) => r.isCorrect).length;
          return `${tier[0]}:${tCorrect}/${tItems.length}`;
        })
        .join(' · ');

      return {
        domain: meta.domain,
        code: meta.code,
        label: meta.label,
        shortLabel: meta.shortLabel,
        totalTrials: n,
        correctCount: correct,
        incorrectCount: n - correct,
        accuracyPct: n > 0 ? (correct / n) * 100 : 0,
        avgResponseTimeMs: avgRt,
        medianResponseTimeMs: medRt,
        tierSplit,
      };
    })
    .filter((d) => d.totalTrials > 0);

  return {
    completedAt: new Date().toISOString(),
    totalTrials,
    correctCount,
    incorrectCount,
    accuracyPct,
    avgResponseTimeMs,
    medianResponseTimeMs,
    domainSummaries,
    trials: scored,
  };
}

export function exportVpsProtocolCsv(
  patientName: string,
  records: VisualPerceptualTrialRecord[]
): void {
  const headers = [
    'patient_name',
    'domain_code',
    'trial_type',
    'item_id',
    'difficulty_tier',
    'target_position',
    'selected_option',
    'distractor_error_type',
    'accuracy',
    'rt_ms',
  ];

  const escape = (v: string | number | undefined) =>
    `"${String(v ?? '').replace(/"/g, '""')}"`;

  const lines = [
    headers.join(','),
    ...records.map((r) =>
      [
        patientName || 'Patient',
        r.domainCode ?? DOMAIN_ID_TO_CODE[r.domain],
        r.trialType ?? 'SCORED',
        r.itemId ?? `VPS_${r.trialNumber}`,
        r.difficultyTier ?? 'MODERATE',
        r.correctOptionId,
        r.selectedOptionId,
        r.distractorErrorType ?? (r.isCorrect ? 'NONE' : 'INCORRECT'),
        r.isCorrect ? 1 : 0,
        Math.round(r.responseTimeMs),
      ]
        .map(escape)
        .join(',')
    ),
  ];

  const safeName = (patientName?.trim() || 'patient').replace(/[^a-zA-Z0-9_-]/g, '_');
  saveTextFile(
    lines.join('\r\n'),
    `vps_assessment_5domains_${safeName}.csv`,
    'text/csv;charset=utf-8;'
  );
}
