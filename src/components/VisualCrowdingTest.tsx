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
  VisualCrowdingResult,
  VisualCrowdingTrialRecord,
  VisualCrowdingTrialStimulus,
} from '../types/assessment';
import {
  VC_CENTER,
  VC_LEVELS,
  VC_STAGE_SIZE,
  generateVisualCrowdingDeck,
  generateVisualCrowdingTrial,
  summarizeVisualCrowding,
} from '../utils/stimuli';

interface VisualCrowdingTestProps {
  existingResult: VisualCrowdingResult | null;
  onComplete: (result: VisualCrowdingResult) => void;
  onNextTest: () => void;
  onViewResults: () => void;
  onDownloadPdf: () => void;
  onBackToSetup: () => void;
}

type TestPhase = 'instructions' | 'practice' | 'running' | 'results';
type StimulusStage = 'fixation' | 'showing' | 'recall';

const FIXATION_MS = 400;
const PRACTICE_EXPOSURE_MS = 1600;

const PATIENT_INSTRUCTION =
  'Look at the central plus sign. Find the letter E among the surrounding letters. Identify whether the letter E is located on the RIGHT, LEFT, UP or DOWN side of the plus sign. Select the correct direction using the four buttons below. Do not select the direction of any other letter.';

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

const PRACTICE_DIRECTIONS: CardinalDirection[] = ['RIGHT', 'UP'];

function VisualCrowdingStimulus({
  stimulus,
  lettersVisible,
  highlightTarget,
}: {
  stimulus: VisualCrowdingTrialStimulus;
  lettersVisible: boolean;
  highlightTarget?: boolean;
}) {
  return (
    <div className="flex items-center justify-center bg-white border border-slate-200 rounded-xl w-full max-w-[460px] aspect-square mx-auto select-none">
      <svg
        viewBox={`0 0 ${VC_STAGE_SIZE} ${VC_STAGE_SIZE}`}
        className="w-full h-full max-w-[420px] max-h-[420px]"
        role="img"
        aria-label="Visual crowding stimulus with central fixation plus sign and surrounding circular letters"
      >
        {/* Central fixation PLUS SIGN ONLY — strictly no alphabet at centre */}
        <g stroke="#0F172A" strokeWidth="3.5" strokeLinecap="square">
          <line x1={VC_CENTER - 13} y1={VC_CENTER} x2={VC_CENTER + 13} y2={VC_CENTER} />
          <line x1={VC_CENTER} y1={VC_CENTER - 13} x2={VC_CENTER} y2={VC_CENTER + 13} />
        </g>

        {/* Surrounding circular alphabet ring — visible only during brief presentation (or practice reveal) */}
        {lettersVisible &&
          stimulus.letters.map((item) => {
            const isHighlighted = Boolean(highlightTarget && item.isTarget);
            return (
              <g key={item.id}>
                {isHighlighted && (
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r={stimulus.fontSize * 0.72}
                    fill="#DBEAFE"
                    stroke="#2563EB"
                    strokeWidth="2"
                  />
                )}
                <text
                  x={item.x}
                  y={item.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isHighlighted ? '#1D4ED8' : item.isBold ? '#020617' : '#334155'}
                  stroke={isHighlighted ? '#1D4ED8' : item.isBold ? '#020617' : 'none'}
                  strokeWidth={item.isBold || isHighlighted ? 0.95 : 0}
                  paintOrder="stroke"
                  fontSize={item.isBold ? stimulus.fontSize + 1 : stimulus.fontSize}
                  fontWeight={item.isBold ? 800 : 400}
                  fontFamily="'Plus Jakarta Sans', Arial, sans-serif"
                >
                  {item.letter}
                </text>
              </g>
            );
          })}
      </svg>
    </div>
  );
}

export function VisualCrowdingTest({
  existingResult,
  onComplete,
  onNextTest,
  onViewResults,
  onDownloadPdf,
  onBackToSetup,
}: VisualCrowdingTestProps) {
  const [phase, setPhase] = useState<TestPhase>('instructions');
  const [stimulusStage, setStimulusStage] = useState<StimulusStage>('fixation');
  const [resultFilter, setResultFilter] = useState<'all' | 'right' | 'wrong'>('all');

  // Practice state
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceStimulus, setPracticeStimulus] = useState<VisualCrowdingTrialStimulus>(() =>
    generateVisualCrowdingTrial(1, PRACTICE_DIRECTIONS[0], 0)
  );
  const [practiceFeedback, setPracticeFeedback] = useState<{
    selected: CardinalDirection;
    correct: boolean;
    expected: CardinalDirection;
  } | null>(null);

  // Scored test state
  const [deck, setDeck] = useState<VisualCrowdingTrialStimulus[]>([]);
  const [trialIndex, setTrialIndex] = useState(0);
  const [records, setRecords] = useState<VisualCrowdingTrialRecord[]>([]);
  const [latestResult, setLatestResult] = useState<VisualCrowdingResult | null>(existingResult);

  const recallStartRef = useRef<number>(0);
  const fixationTimerRef = useRef<number | null>(null);
  const exposureTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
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

  /**
   * Runs the 3-step tachistoscopic trial sequence:
   * 1) Brief fixation (+) -> 2) Present letters briefly -> 3) Hide all letters so patient recalls E
   */
  const runPresentationCycle = useCallback(
    (exposureMs: number) => {
      clearTimers();
      setStimulusStage('fixation');

      fixationTimerRef.current = window.setTimeout(() => {
        setStimulusStage('showing');
        exposureTimerRef.current = window.setTimeout(() => {
          setStimulusStage('recall');
          recallStartRef.current = performance.now();
        }, exposureMs);
      }, FIXATION_MS);
    },
    [clearTimers]
  );

  const startPractice = () => {
    setPracticeIndex(0);
    setPracticeStimulus(generateVisualCrowdingTrial(1, PRACTICE_DIRECTIONS[0], 0));
    setPracticeFeedback(null);
    setPhase('practice');
    runPresentationCycle(PRACTICE_EXPOSURE_MS);
  };

  const startScoredTest = () => {
    const newDeck = generateVisualCrowdingDeck();
    setDeck(newDeck);
    setTrialIndex(0);
    setRecords([]);
    setPhase('running');
    const firstLevelCfg = VC_LEVELS[newDeck[0].level - 1];
    runPresentationCycle(firstLevelCfg.exposureMs);
  };

  const handleExitToInstructions = () => {
    clearTimers();
    setPhase('instructions');
  };

  const handlePracticeResponse = useCallback(
    (direction: CardinalDirection) => {
      if (practiceFeedback || stimulusStage !== 'recall') return;
      const isCorrect = direction === practiceStimulus.targetDirection;
      setPracticeFeedback({
        selected: direction,
        correct: isCorrect,
        expected: practiceStimulus.targetDirection,
      });
    },
    [practiceFeedback, practiceStimulus.targetDirection, stimulusStage]
  );

  const handleNextPractice = () => {
    const nextIdx = practiceIndex + 1;
    if (nextIdx < PRACTICE_DIRECTIONS.length) {
      setPracticeIndex(nextIdx);
      setPracticeStimulus(generateVisualCrowdingTrial(1, PRACTICE_DIRECTIONS[nextIdx], nextIdx));
      setPracticeFeedback(null);
      runPresentationCycle(PRACTICE_EXPOSURE_MS);
    } else {
      startScoredTest();
    }
  };

  const handleScoredResponse = useCallback(
    (direction: CardinalDirection) => {
      if (phase !== 'running' || stimulusStage !== 'recall') return;
      const currentStimulus = deck[trialIndex];
      if (!currentStimulus) return;

      const responseTimeMs = Math.max(50, performance.now() - recallStartRef.current);
      const isCorrect = direction === currentStimulus.targetDirection;

      const nextRecord: VisualCrowdingTrialRecord = {
        trialNumber: trialIndex + 1,
        level: currentStimulus.level,
        targetDirection: currentStimulus.targetDirection,
        selectedDirection: direction,
        isCorrect,
        responseTimeMs,
      };

      const updatedRecords = [...records, nextRecord];
      setRecords(updatedRecords);

      const nextIndex = trialIndex + 1;
      if (nextIndex >= deck.length) {
        clearTimers();
        const result = summarizeVisualCrowding(updatedRecords);
        setLatestResult(result);
        onComplete(result);
        setPhase('results');
        return;
      }

      setTrialIndex(nextIndex);
      const nextLevelCfg = VC_LEVELS[deck[nextIndex].level - 1];
      runPresentationCycle(nextLevelCfg.exposureMs);
    },
    [clearTimers, deck, onComplete, phase, records, runPresentationCycle, stimulusStage, trialIndex]
  );

  // Keyboard arrow key support once letters are hidden and recall window is active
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
    return (
      <main className="max-w-4xl mx-auto px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-blue-600 mb-1">
                Test 01 · Visual Crowding Assessment (VC)
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Visual Crowding Test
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
                {PATIENT_INSTRUCTION}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Five Progressive Difficulty Levels
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-600">
                  {VC_LEVELS.map((lvl) => (
                    <li
                      key={lvl.level}
                      className="flex items-baseline justify-between gap-4 py-1 border-b border-slate-100 last:border-b-0"
                    >
                      <span className="font-medium text-slate-800">
                        Level {lvl.level}: {lvl.shortLabel}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {lvl.totalLetters} letters · {(lvl.exposureMs / 1000).toFixed(2)}s display
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Stimulus &amp; Recall Rules
                </h3>
                <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                  <li>
                    Fixate on the central plus sign (<span className="font-mono font-semibold text-slate-900">+</span>) at the centre of the display.
                  </li>
                  <li>
                    The target letter is bold capital <span className="font-mono font-bold text-slate-900">E</span> (with other distracting letters also bolded to test careful verification).
                  </li>
                  <li>
                    <strong className="font-semibold text-slate-900">Brief presentation &amp; memory recall:</strong>{' '}
                    All letters appear briefly and then become invisible. Remember where <span className="font-mono font-bold text-slate-900">E</span> appeared and select its direction once the buttons activate.
                  </li>
                  <li>
                    20 scored trials (4 trials per difficulty level) automatically advance after each response.
                  </li>
                </ul>
              </div>
            </div>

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
                  Includes 2 practice trials before scored recording begins
                </span>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={startScoredTest}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Skip Practice &amp; Start Test
                </button>
                <button
                  type="button"
                  onClick={startPractice}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  Start Practice Trial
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
    const currentStimulus = isPractice ? practiceStimulus : deck[trialIndex];
    const currentLevelConfig = VC_LEVELS[currentStimulus.level - 1];
    const progressPct = isPractice
      ? ((practiceIndex + (practiceFeedback ? 1 : 0)) / PRACTICE_DIRECTIONS.length) * 100
      : (trialIndex / deck.length) * 100;

    // Letters are visible ONLY during the brief presentation window (or during practice answer confirmation)
    const lettersVisible =
      stimulusStage === 'showing' || (isPractice && Boolean(practiceFeedback));
    const canRespond =
      stimulusStage === 'recall' && !(isPractice && Boolean(practiceFeedback));

    let stagePrompt = 'Focus on the central + sign…';
    if (stimulusStage === 'showing') {
      stagePrompt = 'Look at the central + and memorize where the letter E appears.';
    } else if (stimulusStage === 'recall') {
      stagePrompt =
        isPractice && practiceFeedback
          ? 'Review where E appeared, then continue to the next trial.'
          : 'Letters hidden — remember where the letter E appeared and select its direction below.';
    }

    return (
      <main className="max-w-3xl mx-auto px-6 py-8">
        {/* Clean Top Trial Progress Bar */}
        <div className="flex items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">
              {isPractice
                ? `Practice Trial ${practiceIndex + 1} of ${PRACTICE_DIRECTIONS.length}`
                : `Trial ${trialIndex + 1} of ${deck.length}`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-xs text-slate-500">
              {currentLevelConfig.label} ({currentLevelConfig.totalLetters} letters)
            </span>
          </div>

          <button
            type="button"
            onClick={handleExitToInstructions}
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            Exit Test
          </button>
        </div>

        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-blue-600 transition-transform duration-150 origin-left"
            style={{ transform: `scaleX(${Math.max(0.02, progressPct / 100)})` }}
          />
        </div>

        {/* Focused Stage Guidance Line */}
        <p
          className={`text-center text-sm mb-5 min-h-[20px] ${
            stimulusStage === 'recall' && !practiceFeedback
              ? 'font-medium text-blue-700'
              : 'text-slate-600'
          }`}
        >
          {stagePrompt}
        </p>

        {/* Optical Stimulus Stage */}
        <VisualCrowdingStimulus
          stimulus={currentStimulus}
          lettersVisible={lettersVisible}
          highlightTarget={isPractice && Boolean(practiceFeedback)}
        />

        {/* Practice Feedback Banner */}
        {isPractice && practiceFeedback && (
          <div
            className={`mt-5 max-w-[460px] mx-auto rounded-lg border p-4 flex items-center justify-between gap-4 ${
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
                  ? `Correct. The target letter E was on the ${practiceFeedback.expected} side of the plus sign.`
                  : `You selected ${practiceFeedback.selected}. The target letter E was on the ${practiceFeedback.expected} side (highlighted above).`}
              </span>
            </div>
            <button
              type="button"
              onClick={handleNextPractice}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              {practiceIndex + 1 < PRACTICE_DIRECTIONS.length
                ? 'Next Practice'
                : 'Begin Scored Test'}
            </button>
          </div>
        )}

        {/* Exactly FOUR Response Buttons Below the Stimulus: RIGHT, LEFT, UP, DOWN */}
        <div className="mt-6 max-w-[520px] mx-auto">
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
              Test 01 Complete · Visual Crowding (VC)
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Visual Crowding Results
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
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
              onClick={startScoredTest}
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
            <p className="text-xs text-slate-500">Incorrect</p>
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
            <p className="text-xs text-slate-500">Avg Recall RT</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {Math.round(result.avgResponseTimeMs)}
              <span className="text-xs font-normal text-slate-400 ml-1">ms</span>
            </p>
          </div>
        </div>

        {/* Level-Wise Performance Breakdown (Levels 1 to 5) */}
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Level-Wise Performance (Difficulty Levels 1–5)
          </h2>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Level</th>
                  <th className="py-3 px-4">Letters</th>
                  <th className="py-3 px-4">Correct / Trials</th>
                  <th className="py-3 px-4 w-44">Accuracy</th>
                  <th className="py-3 px-4 text-right">Avg RT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.levelSummaries.map((lvl) => (
                  <tr key={lvl.level} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      Level {lvl.level}{' '}
                      <span className="text-slate-500 font-normal">— {lvl.label}</span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                      {lvl.totalLetters}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {lvl.correctCount} / {lvl.totalTrials}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{ width: `${lvl.accuracyPct}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-xs font-medium text-slate-800 w-12 text-right">
                          {lvl.accuracyPct.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 text-right">
                      {Math.round(lvl.avgResponseTimeMs)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                  <th className="py-2.5 px-4">Level</th>
                  <th className="py-2.5 px-4">Expected (E)</th>
                  <th className="py-2.5 px-4">Patient Answer</th>
                  <th className="py-2.5 px-4">Result</th>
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
                      <td className="py-2 px-4 text-slate-800">Level {t.level}</td>
                      <td className="py-2 px-4 font-medium text-slate-900">{t.targetDirection}</td>
                      <td className="py-2 px-4 text-slate-800">{t.selectedDirection}</td>
                      <td
                        className={`py-2 px-4 font-sans font-bold ${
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
            <span>Continue to Flanker Interference Test</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
