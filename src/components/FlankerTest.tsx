import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  FileText,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CardinalDirection,
  FlankerResult,
  FlankerSeverity,
  FlankerTestMode,
  FlankerTrialRecord,
  FlankerTrialStimulus,
} from '../types/assessment';
import {
  FLANKER_SEVERITIES,
  generateFlankerDeck,
  generateFlankerTrial,
  summarizeFlanker,
} from '../utils/stimuli';

interface FlankerTestProps {
  existingResult: FlankerResult | null;
  onComplete: (result: FlankerResult) => void;
  onNextTest: () => void;
  onViewResults: () => void;
  onDownloadPdf: () => void;
  onBackToSetup: () => void;
}

type TestPhase = 'instructions' | 'practice' | 'running' | 'results';
type StimulusStage = 'tier-banner' | 'fixation' | 'showing' | 'hidden';

const TIER_BANNER_MS = 1150;
const FIXATION_MS = 380;

const DIRECTION_BUTTONS: Array<{
  direction: CardinalDirection;
  label: string;
  Icon: typeof ArrowRight;
}> = [
  { direction: 'RIGHT', label: 'RIGHT', Icon: ArrowRight },
  { direction: 'LEFT', label: 'LEFT', Icon: ArrowLeft },
  { direction: 'UP', label: 'UP', Icon: ArrowUp },
  { direction: 'DOWN', label: 'DOWN', Icon: ArrowDown },
];

const ARROW_ROTATION: Record<CardinalDirection, number> = {
  RIGHT: 0,
  DOWN: 90,
  LEFT: 180,
  UP: 270,
};

const SEVERITY_MAP = {
  mild: FLANKER_SEVERITIES[0],
  moderate: FLANKER_SEVERITIES[1],
  severe: FLANKER_SEVERITIES[2],
};

function buildPracticeStimuli(mode: FlankerTestMode): FlankerTrialStimulus[] {
  if (mode === 'mild') {
    return [
      generateFlankerTrial('RIGHT', 'congruent', 0, 'mild', false),
      generateFlankerTrial('LEFT', 'incongruent', 1, 'mild', false),
    ];
  }
  if (mode === 'moderate') {
    return [
      generateFlankerTrial('LEFT', 'incongruent', 0, 'moderate', false),
      generateFlankerTrial('UP', 'incongruent', 1, 'moderate', true),
    ];
  }
  if (mode === 'severe') {
    return [
      generateFlankerTrial('UP', 'incongruent', 0, 'severe', false),
      generateFlankerTrial('RIGHT', 'incongruent', 1, 'severe', true),
    ];
  }
  return [
    generateFlankerTrial('RIGHT', 'congruent', 0, 'mild', false),
    generateFlankerTrial('LEFT', 'incongruent', 1, 'moderate', false),
    generateFlankerTrial('UP', 'incongruent', 2, 'severe', false),
  ];
}

function DirectionalArrowSvg({
  direction,
  sizeClass,
  heavyFlanker = false,
  highlighted = false,
  label,
}: {
  direction: CardinalDirection;
  sizeClass: string;
  heavyFlanker?: boolean;
  highlighted?: boolean;
  label: string;
}) {
  const strokeColor = highlighted ? '#1D4ED8' : heavyFlanker ? '#020617' : '#0F172A';
  const strokeWidth = heavyFlanker ? 7.2 : 5.8;

  return (
    <svg viewBox="0 0 64 64" className={`${sizeClass} shrink-0`} aria-label={label}>
      {highlighted && (
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="10"
          fill="#DBEAFE"
          stroke="#2563EB"
          strokeWidth="2.5"
        />
      )}
      <g transform={`rotate(${ARROW_ROTATION[direction]} 32 32)`}>
        <line
          x1="10"
          y1="32"
          x2="48"
          y2="32"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <polyline
          points="34,16 52,32 34,48"
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

function FlankerStimulusStage({
  stimulus,
  stage,
  revealTarget,
}: {
  stimulus: FlankerTrialStimulus;
  stage: StimulusStage;
  revealTarget?: boolean;
}) {
  const tier = SEVERITY_MAP[stimulus.severity];

  if (stage === 'tier-banner') {
    return (
      <div className="flex flex-col items-center justify-center bg-white border border-slate-200 rounded-xl w-full max-w-[600px] h-[300px] sm:h-[320px] mx-auto px-8 text-center select-none">
        <p
          className={`text-xs font-mono font-semibold uppercase tracking-wider ${
            stimulus.severity === 'severe'
              ? 'text-rose-600'
              : stimulus.severity === 'moderate'
                ? 'text-amber-600'
                : 'text-blue-600'
          }`}
        >
          Starting Next Difficulty Tier
        </p>
        <h2 className="text-2xl font-bold text-slate-900 mt-2">{tier.label}</h2>
        <p className="text-sm text-slate-600 mt-2">{tier.description}</p>
        <p className="text-xs text-slate-500 mt-4">
          Keep your eyes locked on the exact centre of the grid.
        </p>
      </div>
    );
  }

  const showCrosshairOnly = stage === 'fixation' || (stage === 'hidden' && !revealTarget);

  const renderMatrix = () => {
    if (stimulus.severity === 'mild') {
      const items = [
        { dir: stimulus.flankerDirection, isCenter: false },
        { dir: stimulus.flankerDirection, isCenter: false },
        { dir: stimulus.targetDirection, isCenter: true },
        { dir: stimulus.flankerDirection, isCenter: false },
        { dir: stimulus.flankerDirection, isCenter: false },
      ];
      return (
        <div
          className="flex items-center justify-center gap-3 sm:gap-5"
          role="img"
          aria-label="Mild flanker stimulus: five arrows in a row. Identify the central target arrow."
        >
          {items.map((item, idx) => (
            <DirectionalArrowSvg
              key={idx}
              direction={item.dir}
              sizeClass="w-12 h-12 sm:w-16 sm:h-16"
              highlighted={Boolean(revealTarget && item.isCenter)}
              label={item.isCenter ? 'Central target arrow' : 'Surrounding flanker arrow'}
            />
          ))}
        </div>
      );
    }

    if (stimulus.severity === 'moderate') {
      const cells = Array.from({ length: 9 }, (_, idx) => {
        const isCenter = idx === 4;
        return {
          dir: isCenter ? stimulus.targetDirection : stimulus.flankerDirection,
          isCenter,
          heavy: !isCenter,
        };
      });

      return (
        <div
          className="grid grid-cols-3 gap-2.5 sm:gap-3"
          role="img"
          aria-label="Moderate flanker stimulus: 3 by 3 arrow grid. Identify the central target arrow."
        >
          {cells.map((cell, idx) => (
            <DirectionalArrowSvg
              key={idx}
              direction={cell.dir}
              sizeClass="w-12 h-12 sm:w-14 sm:h-14"
              heavyFlanker={cell.heavy}
              highlighted={Boolean(revealTarget && cell.isCenter)}
              label={cell.isCenter ? 'Central target arrow' : 'Surrounding flanker arrow'}
            />
          ))}
        </div>
      );
    }

    // Severe: 5x5 dense dual-conflict matrix (25 arrows — 24 heavy surrounding flankers)
    const cells = Array.from({ length: 25 }, (_, idx) => {
      const row = Math.floor(idx / 5);
      const col = idx % 5;
      const isCenter = row === 2 && col === 2;
      const isInnerRing = !isCenter && Math.abs(row - 2) <= 1 && Math.abs(col - 2) <= 1;

      const dir = isCenter
        ? stimulus.targetDirection
        : isInnerRing
          ? stimulus.flankerDirection
          : stimulus.outerFlankerDirection;

      return {
        dir,
        isCenter,
        heavy: !isCenter,
      };
    });

    return (
      <div
        className="grid grid-cols-5 gap-1.5 sm:gap-2"
        role="img"
        aria-label="Severe flanker stimulus: 5 by 5 dense arrow grid with dual-ring conflicting flankers. Identify the exact central target arrow."
      >
        {cells.map((cell, idx) => (
          <DirectionalArrowSvg
            key={idx}
            direction={cell.dir}
            sizeClass="w-9 h-9 sm:w-11 sm:h-11"
            heavyFlanker={cell.heavy}
            highlighted={Boolean(revealTarget && cell.isCenter)}
            label={cell.isCenter ? 'Central target arrow' : 'Surrounding flanker arrow'}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex items-center justify-center bg-white border border-slate-200 rounded-xl w-full max-w-[600px] h-[300px] sm:h-[320px] mx-auto px-6 select-none">
      {showCrosshairOnly ? (
        <svg viewBox="0 0 40 40" className="w-8 h-8" aria-label="Central fixation crosshair">
          <g stroke="#64748B" strokeWidth="3" strokeLinecap="square">
            <line x1="8" y1="20" x2="32" y2="20" />
            <line x1="20" y1="8" x2="20" y2="32" />
          </g>
        </svg>
      ) : (
        renderMatrix()
      )}
    </div>
  );
}

export function FlankerTest({
  existingResult,
  onComplete,
  onNextTest,
  onViewResults,
  onDownloadPdf,
  onBackToSetup,
}: FlankerTestProps) {
  const [phase, setPhase] = useState<TestPhase>('instructions');
  const [selectedMode, setSelectedMode] = useState<FlankerTestMode>('all');
  const [resultFilter, setResultFilter] = useState<'all' | 'right' | 'wrong'>('all');
  const [stimulusStage, setStimulusStage] = useState<StimulusStage>('fixation');

  // Practice state
  const [practiceDeck, setPracticeDeck] = useState<FlankerTrialStimulus[]>(() =>
    buildPracticeStimuli('all')
  );
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceFeedback, setPracticeFeedback] = useState<{
    selected: CardinalDirection;
    correct: boolean;
    expected: CardinalDirection;
    severity: FlankerSeverity;
  } | null>(null);

  // Scored main test state
  const [deck, setDeck] = useState<FlankerTrialStimulus[]>([]);
  const [trialIndex, setTrialIndex] = useState(0);
  const [records, setRecords] = useState<FlankerTrialRecord[]>([]);
  const [latestResult, setLatestResult] = useState<FlankerResult | null>(existingResult);

  const stimulusStartRef = useRef<number>(0);
  const bannerTimerRef = useRef<number | null>(null);
  const fixationTimerRef = useRef<number | null>(null);
  const exposureTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    if (fixationTimerRef.current !== null) {
      window.clearTimeout(fixationTimerRef.current);
      fixationTimerRef.current = null;
    }
    if (exposureTimerRef.current !== null) {
      window.clearTimeout(exposureTimerRef.current);
      exposureTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const startStimulusCycle = useCallback(
    (severity: FlankerSeverity, isPractice = false, showTierBanner = false) => {
      clearTimers();

      const cfg = SEVERITY_MAP[severity];
      const exposureMs =
        cfg.exposureMs === null
          ? null
          : isPractice
            ? cfg.exposureMs + 350
            : cfg.exposureMs;

      const beginFixationThenFlash = () => {
        setStimulusStage('fixation');
        fixationTimerRef.current = window.setTimeout(() => {
          setStimulusStage('showing');
          stimulusStartRef.current = performance.now();

          if (exposureMs !== null) {
            exposureTimerRef.current = window.setTimeout(() => {
              setStimulusStage('hidden');
            }, exposureMs);
          }
        }, FIXATION_MS);
      };

      if (showTierBanner) {
        setStimulusStage('tier-banner');
        bannerTimerRef.current = window.setTimeout(beginFixationThenFlash, TIER_BANNER_MS);
      } else {
        beginFixationThenFlash();
      }
    },
    [clearTimers]
  );

  const startPractice = (mode: FlankerTestMode = selectedMode) => {
    const pDeck = buildPracticeStimuli(mode);
    setPracticeDeck(pDeck);
    setPracticeIndex(0);
    setPracticeFeedback(null);
    setPhase('practice');
    startStimulusCycle(pDeck[0].severity, true, false);
  };

  const startScoredTest = (mode: FlankerTestMode = selectedMode) => {
    const newDeck = generateFlankerDeck(mode);
    setDeck(newDeck);
    setTrialIndex(0);
    setRecords([]);
    setPhase('running');
    startStimulusCycle(newDeck[0].severity, false, true);
  };

  const handleExitToInstructions = () => {
    clearTimers();
    setPhase('instructions');
  };

  const handlePracticeResponse = useCallback(
    (direction: CardinalDirection) => {
      if (practiceFeedback || stimulusStage === 'fixation' || stimulusStage === 'tier-banner') {
        return;
      }
      clearTimers();
      const current = practiceDeck[practiceIndex];
      if (!current) return;
      setPracticeFeedback({
        selected: direction,
        correct: direction === current.targetDirection,
        expected: current.targetDirection,
        severity: current.severity,
      });
    },
    [clearTimers, practiceDeck, practiceFeedback, practiceIndex, stimulusStage]
  );

  const handleNextPractice = () => {
    const nextIdx = practiceIndex + 1;
    if (nextIdx < practiceDeck.length) {
      setPracticeIndex(nextIdx);
      setPracticeFeedback(null);
      startStimulusCycle(practiceDeck[nextIdx].severity, true, false);
    } else {
      startScoredTest(selectedMode);
    }
  };

  const handleScoredResponse = useCallback(
    (direction: CardinalDirection) => {
      if (phase !== 'running' || stimulusStage === 'fixation' || stimulusStage === 'tier-banner') {
        return;
      }
      const currentStimulus = deck[trialIndex];
      if (!currentStimulus) return;

      clearTimers();
      const responseTimeMs = Math.max(50, performance.now() - stimulusStartRef.current);
      const isCorrect = direction === currentStimulus.targetDirection;

      const nextRecord: FlankerTrialRecord = {
        trialNumber: trialIndex + 1,
        severity: currentStimulus.severity,
        targetDirection: currentStimulus.targetDirection,
        flankerDirection: currentStimulus.flankerDirection,
        condition: currentStimulus.condition,
        selectedDirection: direction,
        isCorrect,
        responseTimeMs,
      };

      const updatedRecords = [...records, nextRecord];
      setRecords(updatedRecords);

      const nextIdx = trialIndex + 1;
      if (nextIdx >= deck.length) {
        const result = summarizeFlanker(updatedRecords);
        setLatestResult(result);
        onComplete(result);
        setPhase('results');
        return;
      }

      const nextStimulus = deck[nextIdx];
      const tierChanged = nextStimulus.severity !== currentStimulus.severity;

      setTrialIndex(nextIdx);
      startStimulusCycle(nextStimulus.severity, false, tierChanged);
    },
    [clearTimers, deck, onComplete, phase, records, startStimulusCycle, stimulusStage, trialIndex]
  );

  // Keyboard arrow key support
  useEffect(() => {
    if (phase !== 'practice' && phase !== 'running') return;

    const onKeyDown = (e: KeyboardEvent) => {
      let dir: CardinalDirection | null = null;
      if (e.key === 'ArrowRight') dir = 'RIGHT';
      else if (e.key === 'ArrowLeft') dir = 'LEFT';
      else if (e.key === 'ArrowUp') dir = 'UP';
      else if (e.key === 'ArrowDown') dir = 'DOWN';

      if (!dir) return;
      e.preventDefault();
      if (phase === 'practice') {
        handlePracticeResponse(dir);
      } else {
        handleScoredResponse(dir);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePracticeResponse, handleScoredResponse, phase]);

  /* ---------------- INSTRUCTIONS VIEW ---------------- */
  if (phase === 'instructions') {
    const modeTrialCount = selectedMode === 'all' ? 15 : 8;

    return (
      <main className="max-w-4xl mx-auto px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-blue-600 mb-1">
                Test 02 · Flanker Interference Assessment
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Flanker Interference Test
              </h1>
            </div>
            <button
              type="button"
              onClick={onBackToSetup}
              className="text-sm font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
            >
              Back to Setup
            </button>
          </div>

          <div className="mt-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 mb-2">
                Patient Instructions
              </h2>
              <p className="text-base text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-5">
                Keep your eyes locked on the central fixation crosshair before each trial. When the
                arrows appear, identify the direction of the{' '}
                <strong className="font-semibold text-slate-900">single central target arrow</strong>{' '}
                and ignore all surrounding flanker arrows. Select RIGHT, LEFT, UP, or DOWN as
                accurately and quickly as possible.
              </p>
            </div>

            {/* Selectable Difficulty Mode for Main Test */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Select Main Test Interference Level
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedMode('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    selectedMode === 'all'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                  }`}
                >
                  All 3 Tiers: Mild → Moderate → Severe (15 trials)
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {FLANKER_SEVERITIES.map((tier, idx) => {
                  const isDirectlySelected = selectedMode === tier.severity;
                  const isIncludedInAll = selectedMode === 'all';
                  return (
                    <button
                      key={tier.severity}
                      type="button"
                      onClick={() => setSelectedMode(tier.severity)}
                      className={`text-left border-2 rounded-lg p-4 transition-colors ${
                        isDirectlySelected
                          ? 'border-blue-600 bg-blue-50/40'
                          : isIncludedInAll
                            ? 'border-slate-200 bg-white hover:border-slate-300'
                            : 'border-slate-200 bg-white opacity-70 hover:opacity-100 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-700">
                          Tier 0{idx + 1}
                        </span>
                        <span className="font-mono tabular-nums">
                          {isDirectlySelected ? 'Selected · 8 trials' : isIncludedInAll ? '5 trials' : '8 trials'}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mt-1.5">
                        {tier.label}
                      </p>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {tier.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Click any individual tier above to test it directly in the main test, or keep{' '}
              <strong className="font-medium text-slate-700">All 3 Tiers</strong> selected to step
              automatically through Mild (Trials 1–5), Moderate 3×3 (Trials 6–10), and Severe 5×5
              dual-conflict (Trials 11–15).
            </p>

            <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
              {existingResult ? (
                <button
                  type="button"
                  onClick={() => {
                    setLatestResult(existingResult);
                    setPhase('results');
                  }}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                  View Previous Results ({existingResult.accuracyPct.toFixed(1)}%)
                </button>
              ) : (
                <span className="text-xs text-slate-500">
                  Main test: {modeTrialCount} scored trials
                </span>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => startPractice(selectedMode)}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Practice First
                </button>
                <button
                  type="button"
                  onClick={() => startScoredTest(selectedMode)}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  Start Main Test ({modeTrialCount} Trials)
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  /* ---------------- PRACTICE & RUNNING STAGE ---------------- */
  if (phase === 'practice' || phase === 'running') {
    const isPractice = phase === 'practice';
    const currentStimulus = isPractice ? practiceDeck[practiceIndex] : deck[trialIndex];
    const currentTier = SEVERITY_MAP[currentStimulus.severity];
    const progressPct = isPractice
      ? ((practiceIndex + (practiceFeedback ? 1 : 0)) / practiceDeck.length) * 100
      : (trialIndex / deck.length) * 100;

    const canRespond =
      stimulusStage !== 'fixation' &&
      stimulusStage !== 'tier-banner' &&
      !(isPractice && Boolean(practiceFeedback));

    let promptLine = 'Lock your gaze on the central crosshair…';
    if (stimulusStage === 'tier-banner') {
      promptLine = `Preparing ${currentTier.label}…`;
    } else if (stimulusStage === 'showing') {
      promptLine = `Identify the exact central arrow (${currentTier.label} · ${currentTier.totalArrows} arrows).`;
    } else if (stimulusStage === 'hidden') {
      promptLine =
        isPractice && practiceFeedback
          ? 'Review the central arrow location highlighted above, then continue.'
          : 'Arrows hidden — select the direction of the central arrow from memory.';
    }

    return (
      <main className="max-w-3xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">
              {isPractice
                ? `Practice Trial ${practiceIndex + 1} of ${practiceDeck.length}`
                : `Main Test · Trial ${trialIndex + 1} of ${deck.length}`}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono text-xs font-semibold ${
                currentStimulus.severity === 'severe'
                  ? 'text-rose-700'
                  : currentStimulus.severity === 'moderate'
                    ? 'text-amber-700'
                    : 'text-blue-700'
              }`}
            >
              {currentTier.label} ({currentTier.gridRows}×{currentTier.gridCols})
            </span>
          </div>

          <button
            type="button"
            onClick={handleExitToInstructions}
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            Change Tier / Exit
          </button>
        </div>

        {/* Live 3-Tier Indicator Strip for Progressive Mode */}
        {!isPractice && selectedMode === 'all' && (
          <div className="grid grid-cols-3 gap-2 mb-4">
            {FLANKER_SEVERITIES.map((tier, idx) => {
              const isActive = currentStimulus.severity === tier.severity;
              const tierOrder = { mild: 0, moderate: 1, severe: 2 };
              const isPast = tierOrder[currentStimulus.severity] > idx;
              return (
                <div
                  key={tier.severity}
                  className={`px-3 py-1.5 rounded-lg border text-xs flex items-center justify-between ${
                    isActive
                      ? 'bg-white border-blue-600 text-slate-900 font-semibold'
                      : isPast
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <span>
                    0{idx + 1}. {tier.shortLabel}
                  </span>
                  <span className="font-mono text-[11px]">
                    {tier.gridRows}×{tier.gridCols}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mb-5">
          <div
            className="h-full bg-blue-600 transition-transform duration-150 origin-left"
            style={{ transform: `scaleX(${Math.max(0.02, progressPct / 100)})` }}
          />
        </div>

        <p
          className={`text-center text-sm mb-5 min-h-[20px] ${
            stimulusStage === 'hidden' && !practiceFeedback
              ? 'font-medium text-blue-700'
              : 'text-slate-600'
          }`}
        >
          {promptLine}
        </p>

        <FlankerStimulusStage
          stimulus={currentStimulus}
          stage={stimulusStage}
          revealTarget={isPractice && Boolean(practiceFeedback)}
        />

        {isPractice && practiceFeedback && (
          <div
            className={`mt-5 max-w-[600px] mx-auto rounded-lg border p-4 flex items-center justify-between gap-4 ${
              practiceFeedback.correct
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-start gap-2.5 text-sm">
              {practiceFeedback.correct ? (
                <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
              ) : (
                <X className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
              )}
              <span>
                {practiceFeedback.correct
                  ? `Correct (${SEVERITY_MAP[practiceFeedback.severity].shortLabel}). The central target arrow points ${practiceFeedback.expected}.`
                  : `You selected ${practiceFeedback.selected}. In this ${SEVERITY_MAP[practiceFeedback.severity].shortLabel} trial, the central arrow points ${practiceFeedback.expected} (highlighted above).`}
              </span>
            </div>
            <button
              type="button"
              onClick={handleNextPractice}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              {practiceIndex + 1 < practiceDeck.length
                ? 'Next Practice'
                : 'Begin Main Test'}
            </button>
          </div>
        )}

        {/* Exactly FOUR Response Buttons Below the Stimulus: RIGHT, LEFT, UP, DOWN */}
        <div className="mt-7 max-w-[520px] mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {DIRECTION_BUTTONS.map(({ direction, label, Icon }) => (
              <button
                key={direction}
                type="button"
                disabled={!canRespond}
                onClick={() =>
                  isPractice
                    ? handlePracticeResponse(direction)
                    : handleScoredResponse(direction)
                }
                className="flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:border-blue-600 hover:bg-blue-50/60 hover:text-blue-700 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
    );
  }

  /* ---------------- RESULTS VIEW ---------------- */
  const result = latestResult ?? existingResult;
  if (!result) return null;

  return (
    <main className="max-w-4xl mx-auto px-6 py-10">
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-emerald-700 mb-1">
              Test 02 Complete · Flanker Interference
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Flanker Interference Results
            </h1>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleExitToInstructions}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              Select Tier
            </button>
            <button
              type="button"
              onClick={onDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Download PDF Report
            </button>
            <button
              type="button"
              onClick={() => startScoredTest(selectedMode)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Retake Test
            </button>
          </div>
        </div>

        {/* 5 Primary Clinical Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-6 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Total Trials</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {result.totalTrials}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Correct</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-emerald-700 mt-1">
              {result.correctCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Errors</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-rose-700 mt-1">
              {result.incorrectCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Accuracy</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {result.accuracyPct.toFixed(1)}
              <span className="text-xs font-normal text-slate-400 ml-0.5">%</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Avg Response Time</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {Math.round(result.avgResponseTimeMs)}
              <span className="text-xs font-normal text-slate-400 ml-1">ms</span>
            </p>
          </div>
        </div>

        {/* Severity-Wise Performance Breakdown (Mild, Moderate, Severe) */}
        {result.severitySummaries && result.severitySummaries.length > 0 && (
          <div className="mt-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">
              Severity-Wise Performance (Mild · Moderate · Severe)
            </h2>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Interference Tier</th>
                    <th className="py-3 px-4">Arrows</th>
                    <th className="py-3 px-4">Correct / Trials</th>
                    <th className="py-3 px-4 w-44">Accuracy</th>
                    <th className="py-3 px-4 text-right">Avg RT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.severitySummaries.map((tier) => (
                    <tr key={tier.severity} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {tier.label} Interference
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                        {tier.totalArrows}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {tier.correctCount} / {tier.totalTrials}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${tier.accuracyPct}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-xs font-medium text-slate-800 w-12 text-right">
                            {tier.accuracyPct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 text-right">
                        {Math.round(tier.avgResponseTimeMs)} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Congruent vs Incongruent Interference Analysis */}
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Congruency Analysis (Congruent vs. Incongruent)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Congruent Trials</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1.5">
                {result.congruentAccuracyPct.toFixed(1)}%
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                Avg RT: {Math.round(result.congruentAvgRtMs)} ms
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Incongruent Trials</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1.5">
                {result.incongruentAccuracyPct.toFixed(1)}%
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                Avg RT: {Math.round(result.incongruentAvgRtMs)} ms
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70">
              <p className="text-xs text-slate-500">Flanker Interference Effect</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1.5">
                {result.interferenceEffectMs >= 0 ? '+' : ''}
                {Math.round(result.interferenceEffectMs)}{' '}
                <span className="text-xs font-normal text-slate-500">ms</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Incongruent RT minus Congruent RT
              </p>
            </div>
          </div>
        </div>

        {/* Item-by-Item Right / Wrong Record */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Item-by-Item Right / Wrong Record ({result.correctCount} Right · {result.incorrectCount} Wrong)
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'right', label: 'Right' },
                  { id: 'wrong', label: 'Wrong' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setResultFilter(f.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    resultFilter === f.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[280px] overflow-y-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Trial</th>
                  <th className="py-2.5 px-3">Tier</th>
                  <th className="py-2.5 px-3">Condition</th>
                  <th className="py-2.5 px-3">Expected</th>
                  <th className="py-2.5 px-3">Patient Answer</th>
                  <th className="py-2.5 px-3">Result</th>
                  <th className="py-2.5 px-4 text-right">RT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {result.trials
                  .filter((t) =>
                    resultFilter === 'all' ? true : resultFilter === 'right' ? t.isCorrect : !t.isCorrect
                  )
                  .map((t) => (
                    <tr key={t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/60'}>
                      <td className="py-2 px-4 text-slate-500">#{t.trialNumber}</td>
                      <td className="py-2 px-3 font-sans capitalize font-medium text-slate-800">
                        {t.severity || 'mild'}
                      </td>
                      <td className="py-2 px-3 font-sans capitalize text-slate-600">
                        {t.condition}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900">{t.targetDirection}</td>
                      <td className="py-2 px-3 text-slate-800">{t.selectedDirection}</td>
                      <td
                        className={`py-2 px-3 font-sans font-bold ${
                          t.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {t.isCorrect ? 'RIGHT' : 'WRONG'}
                      </td>
                      <td className="py-2 px-4 text-right text-slate-700">
                        {Math.round(t.responseTimeMs)} ms
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Next Navigation Actions */}
        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onViewResults}
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            View Overall Results Report
          </button>

          <button
            type="button"
            onClick={onNextTest}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            <span>Continue to Computerised VPS Assessment</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
