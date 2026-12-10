export type CardinalDirection = 'RIGHT' | 'LEFT' | 'UP' | 'DOWN';

export type ActiveView =
  | 'setup'
  | 'visual-crowding'
  | 'flanker'
  | 'visual-perceptual'
  | 'results';

export type CorrectionStatus = 'glasses' | 'contacts' | 'uncorrected';

export interface ParticipantInfo {
  participantName: string;
  age: string;
  refractiveError: string;
  correctionStatus: CorrectionStatus;
  testDate: string;
}

/* ---------------- Visual Crowding (VC) ---------------- */

export interface VisualCrowdingLevelConfig {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  shortLabel: string;
  description: string;
  totalLetters: number;
  boldDistractorCount: number;
  exposureMs: number;
  ringRadius: number;
  fontSize: number;
}

export interface VisualCrowdingLetterPlacement {
  id: string;
  letter: string;
  angleDeg: number;
  x: number;
  y: number;
  isTarget: boolean;
  isBold: boolean;
}

export interface VisualCrowdingTrialStimulus {
  trialIndex: number;
  level: 1 | 2 | 3 | 4 | 5;
  targetDirection: CardinalDirection;
  ringRadius: number;
  fontSize: number;
  letters: VisualCrowdingLetterPlacement[];
}

export interface VisualCrowdingTrialRecord {
  trialNumber: number;
  level: 1 | 2 | 3 | 4 | 5;
  targetDirection: CardinalDirection;
  selectedDirection: CardinalDirection;
  isCorrect: boolean;
  responseTimeMs: number;
}

export interface VisualCrowdingLevelSummary {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  totalLetters: number;
  totalTrials: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  avgResponseTimeMs: number;
}

export interface VisualCrowdingResult {
  completedAt: string;
  totalTrials: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  avgResponseTimeMs: number;
  levelSummaries: VisualCrowdingLevelSummary[];
  trials: VisualCrowdingTrialRecord[];
}

/* ---------------- Flanker Interference ---------------- */

export type FlankerCondition = 'congruent' | 'incongruent';
export type FlankerSeverity = 'mild' | 'moderate' | 'severe';
export type FlankerTestMode = 'all' | FlankerSeverity;

export interface FlankerSeverityConfig {
  severity: FlankerSeverity;
  label: string;
  shortLabel: string;
  gridRows: number;
  gridCols: number;
  totalArrows: number;
  exposureMs: number | null; // null = stays visible until response
  description: string;
}

export interface FlankerTrialStimulus {
  trialIndex: number;
  severity: FlankerSeverity;
  targetDirection: CardinalDirection;
  flankerDirection: CardinalDirection;
  outerFlankerDirection: CardinalDirection;
  condition: FlankerCondition;
}

export interface FlankerTrialRecord {
  trialNumber: number;
  severity: FlankerSeverity;
  targetDirection: CardinalDirection;
  flankerDirection: CardinalDirection;
  condition: FlankerCondition;
  selectedDirection: CardinalDirection;
  isCorrect: boolean;
  responseTimeMs: number;
}

export interface FlankerSeveritySummary {
  severity: FlankerSeverity;
  label: string;
  totalArrows: number;
  totalTrials: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  avgResponseTimeMs: number;
}

export interface FlankerResult {
  completedAt: string;
  totalTrials: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  avgResponseTimeMs: number;
  congruentAccuracyPct: number;
  incongruentAccuracyPct: number;
  congruentAvgRtMs: number;
  incongruentAvgRtMs: number;
  interferenceEffectMs: number;
  severitySummaries: FlankerSeveritySummary[];
  trials: FlankerTrialRecord[];
}

/* ---------------- Visual Perceptual Skills (Computerised 48-Item VPS) ---------------- */

export type ShapeType = 'square' | 'circle' | 'triangle';
export type PrimaryColor = 'red' | 'green' | 'blue';

export type VpsDomain =
  | 'visual-discrimination'
  | 'figure-ground'
  | 'form-constancy'
  | 'visual-spatial-relations'
  | 'shape-symbol-matching';

export type VpsDomainCode = 'VD' | 'FG' | 'FC' | 'VSR' | 'SYM';
export type VpsDifficultyTier = 'EASY' | 'MODERATE' | 'HARD';
export type VpsScope =
  | 'FULL_WITH_PRACTICE'
  | 'SCORED_60'
  | 'VD_ONLY'
  | 'FG_ONLY'
  | 'FC_ONLY'
  | 'VSR_ONLY'
  | 'SYM_ONLY';

export type VpsTestMode = 'all' | VpsDomain;

export type SpatialLayoutId =
  | 'pyramid'
  | 'inverted-pyramid'
  | 'l-left'
  | 'l-right'
  | 'diag-up'
  | 'diag-down';

export interface VpsDomainConfig {
  domain: VpsDomain;
  code: VpsDomainCode;
  number: string;
  label: string;
  shortLabel: string;
  description: string;
  clinicalFocus: string;
}

export interface ColoredShape {
  shape: ShapeType;
  color: PrimaryColor;
  rotationDeg?: number;
  scale?: number;
}

export interface VisualPerceptualOption {
  id: 'A' | 'B' | 'C' | 'D';
  shapes: [ColoredShape, ColoredShape, ColoredShape];
  isCorrect: boolean;
  spatialLayout?: SpatialLayoutId;
  bgSeed?: number;
}

export interface VisualPerceptualTrialStimulus {
  trialIndex: number;
  domain: VpsDomain;
  targetShapes: [ColoredShape, ColoredShape, ColoredShape];
  targetSpatialLayout?: SpatialLayoutId;
  targetBgSeed?: number;
  options: [
    VisualPerceptualOption,
    VisualPerceptualOption,
    VisualPerceptualOption,
    VisualPerceptualOption,
  ];
  correctOptionId: 'A' | 'B' | 'C' | 'D';
}

export interface VisualPerceptualTrialRecord {
  trialNumber: number;
  domain: VpsDomain;
  domainCode?: VpsDomainCode;
  itemId?: string;
  trialType?: 'PRACTICE' | 'SCORED';
  difficultyTier?: VpsDifficultyTier;
  distractorErrorType?: string;
  targetPattern: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean;
  responseTimeMs: number;
}

export interface VpsDomainSummary {
  domain: VpsDomain;
  code?: VpsDomainCode;
  label: string;
  shortLabel: string;
  totalTrials: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  avgResponseTimeMs: number;
  medianResponseTimeMs?: number;
  tierSplit?: string;
}

export interface VisualPerceptualResult {
  completedAt: string;
  totalTrials: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number;
  avgResponseTimeMs: number;
  medianResponseTimeMs?: number;
  domainSummaries: VpsDomainSummary[];
  trials: VisualPerceptualTrialRecord[];
}

/* ---------------- Overall Session ---------------- */

export interface AssessmentSession {
  participant: ParticipantInfo;
  visualCrowding: VisualCrowdingResult | null;
  flanker: FlankerResult | null;
  visualPerceptual: VisualPerceptualResult | null;
}
