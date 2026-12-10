import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, FileText, RotateCcw } from 'lucide-react';
import {
  VisualPerceptualResult,
  VisualPerceptualTrialRecord,
  VpsDomainCode,
  VpsScope,
} from '../types/assessment';
import {
  exportVpsProtocolCsv,
  getSampleTrialForDomain,
  getVpsTrialsForScope,
  summarizeVpsProtocol,
  VPS_TIMING,
  VpsProtocolTrial,
} from '../utils/vpsProtocol';
import { VpsStimulusSvg } from './VpsStimulusSvg';

interface VisualPerceptualTestProps {
  patientName: string;
  existingResult: VisualPerceptualResult | null;
  onComplete: (result: VisualPerceptualResult) => void;
  onViewResults: () => void;
  onDownloadPdf: () => void;
  onBackToSetup: () => void;
}

type TestStage = 'instructions' | 'running' | 'results';
type TrialPhase = 'fixation' | 'stimulus' | 'feedback' | 'iti';

interface DomainCardMeta {
  code: VpsDomainCode;
  scope: VpsScope;
  number: string;
  name: string;
  focus: string;
  description: string;
}

const DOMAIN_CARDS: DomainCardMeta[] = [
  {
    code: 'VD',
    scope: 'VD_ONLY',
    number: '01',
    name: 'Visual Discrimination',
    focus: 'Contour, chord & color-pattern matching',
    description:
      'Match the exact colored polygon, internal chords, pattern fill, and dot position against subtle contour gaps and angular foils.',
  },
  {
    code: 'FG',
    scope: 'FG_ONLY',
    number: '02',
    name: 'Figure-Ground Perception',
    focus: 'Embedded contour extraction from clutter',
    description:
      'Isolate the target colored shape embedded within overlapping polygons, colored grid lines, and intersecting diagonals.',
  },
  {
    code: 'FC',
    scope: 'FC_ONLY',
    number: '03',
    name: 'Form Constancy',
    focus: 'Invariance across rotation, scale & fill',
    description:
      'Identify the true asymmetric polygon despite rotation, scaling, color palette shifts, and hatch/dot pattern changes.',
  },
  {
    code: 'VSR',
    scope: 'VSR_ONLY',
    number: '04',
    name: 'Visual Spatial Relations',
    focus: 'Relative position, orientation & chirality',
    description:
      'Match the exact multi-colored spatial constellation (frame, arrow, ring, dot, hook) without mirror reversals or flips.',
  },
  {
    code: 'SYM',
    scope: 'SYM_ONLY',
    number: '05',
    name: 'Shape & Symbol Patterns',
    focus: 'Changing shapes, color lures, clutter & 2D layouts',
    description:
      'Match the exact Square, Circle, Triangle, Diamond, Star, Cross & Hexagon pattern while ignoring color lures, rotations, clutter, and layout traps. Symbols change freshly every test.',
  },
];

const SCOPE_LABELS: Record<VpsScope, { title: string; countLabel: string }> = {
  FULL_WITH_PRACTICE: {
    title: 'Full 5-Domain Battery + Practice',
    countLabel: '75 trials (15 practice + 60 scored)',
  },
  SCORED_60: {
    title: 'Full Scored Battery Only',
    countLabel: '60 scored trials (no practice)',
  },
  VD_ONLY: {
    title: 'Domain 01 — Visual Discrimination',
    countLabel: '15 trials (3 practice + 12 scored)',
  },
  FG_ONLY: {
    title: 'Domain 02 — Figure-Ground Perception',
    countLabel: '15 trials (3 practice + 12 scored)',
  },
  FC_ONLY: {
    title: 'Domain 03 — Form Constancy',
    countLabel: '15 trials (3 practice + 12 scored)',
  },
  VSR_ONLY: {
    title: 'Domain 04 — Visual Spatial Relations',
    countLabel: '15 trials (3 practice + 12 scored)',
  },
  SYM_ONLY: {
    title: 'Domain 05 — Shape & Symbol Patterns',
    countLabel: '15 trials (3 practice + 12 scored · fresh symbols)',
  },
};

export function VisualPerceptualTest({
  patientName,
  existingResult,
  onComplete,
  onViewResults,
  onDownloadPdf,
  onBackToSetup,
}: VisualPerceptualTestProps) {
  const [stage, setStage] = useState<TestStage>('instructions');
  const [selectedScope, setSelectedScope] = useState<VpsScope>('FULL_WITH_PRACTICE');
  const [resultFilter, setResultFilter] = useState<'all' | 'right' | 'wrong'>('all');

  const [trialQueue, setTrialQueue] = useState<VpsProtocolTrial[]>([]);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialPhase, setTrialPhase] = useState<TrialPhase>('fixation');
  const [timerPct, setTimerPct] = useState(100);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    timedOut: boolean;
    message: string;
  } | null>(null);

  const [completedResult, setCompletedResult] = useState<VisualPerceptualResult | null>(
    existingResult
  );
  const [fullLogs, setFullLogs] = useState<VisualPerceptualTrialRecord[]>(
    existingResult?.trials ?? []
  );

  // Refs for accurate timing and clean timer teardown
  const logsRef = useRef<VisualPerceptualTrialRecord[]>([]);
  const stimOnsetRef = useRef<number>(0);
  const respondedRef = useRef<boolean>(false);
  const timeoutIdsRef = useRef<number[]>([]);
  const rafIdRef = useRef<number | null>(null);

  const sampleTrials = useMemo(
    () => ({
      VD: getSampleTrialForDomain('VD'),
      FG: getSampleTrialForDomain('FG'),
      FC: getSampleTrialForDomain('FC'),
      VSR: getSampleTrialForDomain('VSR'),
      SYM: getSampleTrialForDomain('SYM'),
    }),
    []
  );

  const clearAllTimers = useCallback(() => {
    timeoutIdsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutIdsRef.current = [];
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timeoutIdsRef.current = timeoutIdsRef.current.filter((item) => item !== id);
      fn();
    }, ms);
    timeoutIdsRef.current.push(id);
    return id;
  }, []);

  const currentTrial: VpsProtocolTrial | null =
    stage === 'running' && trialIndex < trialQueue.length ? trialQueue[trialIndex] : null;

  const advanceToTrial = useCallback(
    (queue: VpsProtocolTrial[], nextIdx: number) => {
      clearAllTimers();
      if (nextIdx >= queue.length) {
        const allRecorded = [...logsRef.current];
        const summary = summarizeVpsProtocol(allRecorded);
        setFullLogs(allRecorded);
        setCompletedResult(summary);
        onComplete(summary);
        setStage('results');
        return;
      }

      setTrialIndex(nextIdx);
      setSelectedSlot(null);
      setFeedback(null);
      setTimerPct(100);
      setTrialPhase('fixation');
      respondedRef.current = false;
    },
    [clearAllTimers, onComplete]
  );

  const submitChoice = useCallback(
    (choice: number, timedOut = false) => {
      if (stage !== 'running' || trialPhase !== 'stimulus' || respondedRef.current) return;
      const trial = trialQueue[trialIndex];
      if (!trial) return;

      respondedRef.current = true;
      clearAllTimers();

      const elapsed = timedOut
        ? VPS_TIMING.TIMEOUT_MS
        : Math.max(0, Math.round(performance.now() - stimOnsetRef.current));
      const isCorrect = !timedOut && choice === trial.targetPosition;
      const chosenOption = trial.options.find((opt) => opt.slot === choice);
      const distractorErrorType = timedOut
        ? 'TIMEOUT'
        : isCorrect
          ? 'NONE'
          : chosenOption?.errorType ?? 'INCORRECT';

      const record: VisualPerceptualTrialRecord = {
        trialNumber: logsRef.current.length + 1,
        domain: trial.domain,
        domainCode: trial.domainCode,
        itemId: trial.itemId,
        trialType: trial.trialType,
        difficultyTier: trial.difficultyTier,
        distractorErrorType,
        targetPattern: `${trial.itemId} (${trial.difficultyTier})`,
        selectedOptionId: String(choice),
        correctOptionId: String(trial.targetPosition),
        isCorrect,
        responseTimeMs: elapsed,
      };

      logsRef.current.push(record);
      setSelectedSlot(timedOut ? null : choice);

      if (trial.trialType === 'PRACTICE') {
        const message = timedOut
          ? `Time expired (15.0 s). Target was Option ${trial.targetPosition}.`
          : isCorrect
            ? `Correct · ${elapsed} ms`
            : `Incorrect — Target was Option ${trial.targetPosition} · ${elapsed} ms`;
        setFeedback({ isCorrect, timedOut, message });
        setTrialPhase('feedback');
        scheduleTimeout(() => {
          setTrialPhase('iti');
          scheduleTimeout(() => {
            advanceToTrial(trialQueue, trialIndex + 1);
          }, VPS_TIMING.ITI_MS);
        }, VPS_TIMING.PRACTICE_FEEDBACK_MS);
      } else {
        setTrialPhase('iti');
        scheduleTimeout(() => {
          advanceToTrial(trialQueue, trialIndex + 1);
        }, VPS_TIMING.ITI_MS);
      }
    },
    [advanceToTrial, clearAllTimers, scheduleTimeout, stage, trialIndex, trialPhase, trialQueue]
  );

  // Drive Fixation -> Stimulus -> 15s countdown timeout cycle
  useEffect(() => {
    if (stage !== 'running' || !currentTrial) return;

    if (trialPhase === 'fixation') {
      const id = scheduleTimeout(() => {
        stimOnsetRef.current = performance.now();
        setTrialPhase('stimulus');
      }, VPS_TIMING.FIXATION_MS);
      return () => window.clearTimeout(id);
    }

    if (trialPhase === 'stimulus') {
      const startTs = stimOnsetRef.current || performance.now();
      const tick = () => {
        if (respondedRef.current) return;
        const elapsed = performance.now() - startTs;
        const remainingPct = Math.max(0, 100 - (elapsed / VPS_TIMING.TIMEOUT_MS) * 100);
        setTimerPct(remainingPct);
        if (elapsed >= VPS_TIMING.TIMEOUT_MS) {
          submitChoice(0, true);
          return;
        }
        rafIdRef.current = window.requestAnimationFrame(tick);
      };
      rafIdRef.current = window.requestAnimationFrame(tick);
      return () => {
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      };
    }
  }, [currentTrial, scheduleTimeout, stage, submitChoice, trialPhase]);

  // Keyboard listener (keys 1-4)
  useEffect(() => {
    if (stage !== 'running' || trialPhase !== 'stimulus') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        submitChoice(Number(e.key), false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stage, submitChoice, trialPhase]);

  const handleStartAssessment = (scopeOverride?: VpsScope) => {
    const scope = scopeOverride ?? selectedScope;
    const queue = getVpsTrialsForScope(scope);
    clearAllTimers();
    logsRef.current = [];
    setFullLogs([]);
    setTrialQueue(queue);
    setTrialIndex(0);
    setSelectedSlot(null);
    setFeedback(null);
    setTimerPct(100);
    setTrialPhase('fixation');
    respondedRef.current = false;
    setStage('running');
  };

  const handleExitToInstructions = () => {
    clearAllTimers();
    setStage('instructions');
  };

  const previewCount = useMemo(
    () => getVpsTrialsForScope(selectedScope).length,
    [selectedScope]
  );

  /* ============================================================================
   * 1. INSTRUCTIONS & ADMINISTRATION SCOPE VIEW
   * ============================================================================ */
  if (stage === 'instructions') {
    return (
      <main className="max-w-5xl mx-auto px-6 py-10">
        <button
          type="button"
          onClick={onBackToSetup}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Patient Setup
        </button>

        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-sm font-medium text-blue-600 mb-1.5">
                Test 03 · 5-Domain · 60-Item Colored-Pattern &amp; Shapes Protocol
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Computerised VPS Assessment
              </h1>
              <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
                Standardized 5-domain Visual Perceptual Skills battery featuring calibrated colored
                geometric patterns plus changing Shape &amp; Symbol Pattern sequences across Easy,
                Moderate, and Hard tiers.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-500 shrink-0 tabular-nums">
              12 scored + 3 practice / domain · 15 s window
            </div>
          </div>

          {/* Patient Instructions */}
          <div className="mt-6 bg-slate-50 border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Patient Instructions
            </p>
            <p className="text-[15px] text-slate-900 leading-relaxed font-medium">
              &ldquo;Examine the colored target pattern shown at the top of the screen. Select the
              one option (1, 2, 3, or 4) below that correctly matches the target according to the
              trial prompt. You may click an option card or press keys 1–4 on your keyboard. Respond
              as accurately and quickly as possible within 15 seconds.&rdquo;
            </p>
            <p className="text-xs text-slate-500 mt-3 font-mono tabular-nums">
              Timing protocol: 500 ms fixation (+) → up to 15,000 ms stimulus window → 750 ms
              inter-trial interval (practice trials include 1,000 ms accuracy feedback).
            </p>
          </div>

          {/* Administration Scope Selector */}
          <div className="mt-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Administration Scope
              </h2>
              <span className="text-xs text-slate-500">
                Run the full 5-domain battery or select a single domain below
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['FULL_WITH_PRACTICE', 'SCORED_60'] as VpsScope[]).map((scopeKey) => {
                const active = selectedScope === scopeKey;
                const info = SCOPE_LABELS[scopeKey];
                return (
                  <button
                    key={scopeKey}
                    type="button"
                    onClick={() => setSelectedScope(scopeKey)}
                    className={`text-left p-4 rounded-lg border transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{info.title}</span>
                      {active && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                          <Check className="w-3.5 h-3.5" />
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                      {info.countLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 VPS Domains with Live Colored Pattern & Shape Previews */}
          <div className="mt-7">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Five Visual Perceptual Domains (Colored Patterns &amp; Shapes)
              </h2>
              <span className="text-xs text-slate-500">Click any domain to run standalone</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DOMAIN_CARDS.map((card) => {
                const isSelected = selectedScope === card.scope;
                const sample = sampleTrials[card.code];
                return (
                  <button
                    key={card.code}
                    type="button"
                    onClick={() => setSelectedScope(card.scope)}
                    className={`text-left rounded-xl border p-4 transition-colors flex items-start gap-4 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="shrink-0 bg-slate-50 border border-slate-200 rounded-lg p-1.5 flex items-center justify-center">
                      <VpsStimulusSvg stimulus={sample.target} size={84} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-blue-700">
                          {card.number}. {card.code}
                        </span>
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                            <Check className="w-3.5 h-3.5" />
                            Selected
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-400">
                            3P + 12S
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-1">
                        {card.name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {card.description}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-2 font-medium">
                        Focus: {card.focus}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Launch Controls */}
          <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-600">
              Selected scope:{' '}
              <strong className="text-slate-900">{SCOPE_LABELS[selectedScope].title}</strong>{' '}
              <span className="font-mono text-slate-500">({previewCount} trials)</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {completedResult && (
                <button
                  type="button"
                  onClick={() => setStage('results')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  View Previous Results
                </button>
              )}
              <button
                type="button"
                onClick={() => handleStartAssessment()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                <span>Start VPS Assessment ({previewCount} Trials)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  /* ============================================================================
   * 2. ACTIVE TRIAL STAGE
   * ============================================================================ */
  if (stage === 'running' && currentTrial) {
    const isPractice = currentTrial.trialType === 'PRACTICE';
    const progressPct = ((trialIndex + 1) / trialQueue.length) * 100;

    return (
      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* 15s Live Countdown Bar */}
          <div className="w-full h-1.5 bg-slate-100">
            <div
              className={`h-full transition-none ${
                timerPct <= 25 ? 'bg-rose-600' : timerPct <= 50 ? 'bg-amber-500' : 'bg-blue-600'
              }`}
              style={{
                width: `${trialPhase === 'stimulus' ? timerPct : trialPhase === 'fixation' ? 100 : 0}%`,
              }}
            />
          </div>

          {/* Trial Header */}
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-semibold text-slate-900">{currentTrial.domainName}</span>
              <span className="text-slate-300">|</span>
              <span className="font-mono text-xs font-semibold text-blue-700">
                {currentTrial.itemId}
              </span>
              <span className="text-slate-300">|</span>
              <span className="font-mono text-xs text-slate-600">
                {isPractice ? 'PRACTICE' : currentTrial.difficultyTier}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-xs font-mono tabular-nums text-slate-600">
                Trial {trialIndex + 1} / {trialQueue.length}
              </span>
              <button
                type="button"
                onClick={handleExitToInstructions}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
              >
                Exit
              </button>
            </div>
          </div>

          {/* Quiet Overall Progress Hairline */}
          <div className="w-full h-0.5 bg-slate-100">
            <div className="h-full bg-slate-400" style={{ width: `${progressPct}%` }} />
          </div>

          {/* Main Stimulus Stage */}
          <div className="px-6 py-8 min-h-[540px] flex flex-col items-center justify-center">
            {trialPhase === 'fixation' && (
              <div
                aria-label="Fixation cross"
                className="text-6xl font-light text-slate-900 select-none leading-none"
              >
                +
              </div>
            )}

            {trialPhase === 'iti' && (
              <div aria-hidden="true" className="h-16" />
            )}

            {(trialPhase === 'stimulus' || trialPhase === 'feedback') && (
              <div className="w-full flex flex-col items-center">
                <p className="text-[15px] font-semibold text-slate-900 text-center max-w-2xl mb-5">
                  {currentTrial.prompt}
                </p>

                {/* Target Stimulus Panel */}
                <div className="flex flex-col items-center mb-7">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-2">
                    Target Pattern
                  </span>
                  <div className="w-[216px] h-[216px] bg-white border-2 border-slate-900 rounded-xl flex items-center justify-center p-2">
                    <VpsStimulusSvg stimulus={currentTrial.target} size={188} />
                  </div>
                </div>

                {/* Practice Feedback Banner */}
                {trialPhase === 'feedback' && feedback ? (
                  <div
                    role="status"
                    className={`mb-6 px-4 py-2.5 rounded-lg border text-sm font-medium ${
                      feedback.isCorrect
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {feedback.message}
                  </div>
                ) : (
                  <div className="mb-3 text-xs text-slate-500">
                    Click an option card or press keys <span className="font-mono font-semibold text-slate-700">1</span>–
                    <span className="font-mono font-semibold text-slate-700">4</span>
                  </div>
                )}

                {/* 4 Option Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full max-w-3xl">
                  {currentTrial.options.map((opt) => {
                    const isPicked = selectedSlot === opt.slot;
                    const isTarget = opt.slot === currentTrial.targetPosition;
                    let borderClass =
                      'border-slate-200 hover:border-blue-600 hover:bg-blue-50/30';
                    if (trialPhase === 'feedback') {
                      if (isTarget) {
                        borderClass = 'border-emerald-600 bg-emerald-50/50';
                      } else if (isPicked && !isTarget) {
                        borderClass = 'border-rose-500 bg-rose-50/50';
                      } else {
                        borderClass = 'border-slate-200 opacity-60';
                      }
                    }

                    return (
                      <button
                        key={opt.slot}
                        type="button"
                        disabled={trialPhase !== 'stimulus'}
                        onClick={() => submitChoice(opt.slot, false)}
                        className={`flex flex-col items-center justify-between p-3 bg-white border-2 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600/30 ${borderClass}`}
                      >
                        <div className="w-full aspect-square flex items-center justify-center">
                          <VpsStimulusSvg stimulus={opt.stimulus} size={146} />
                        </div>
                        <span className="mt-2 pt-2 w-full border-t border-slate-100 text-center text-sm font-mono font-semibold text-slate-800">
                          {opt.slot}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  /* ============================================================================
   * 3. RESULTS SUMMARY VIEW
   * ============================================================================ */
  const result = completedResult;
  if (!result) return null;

  const medianRt =
    result.medianResponseTimeMs !== undefined
      ? result.medianResponseTimeMs
      : Math.round(result.avgResponseTimeMs);

  const csvRecords = fullLogs.length > 0 ? fullLogs : result.trials;

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-sm font-medium text-emerald-700 mb-1">
              Test 03 Completed · Colored-Pattern Protocol
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Computerised VPS Assessment — Psychometric Summary
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
              onClick={() => exportVpsProtocolCsv(patientName, csvRecords)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>
        </div>

        {/* 5 KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-6">
          <div className="border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Scored Trials</p>
            <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 mt-1">
              {result.totalTrials}
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Correct</p>
            <p className="text-2xl font-mono font-bold tabular-nums text-emerald-700 mt-1">
              {result.correctCount}
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Incorrect</p>
            <p className="text-2xl font-mono font-bold tabular-nums text-rose-700 mt-1">
              {result.incorrectCount}
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Accuracy</p>
            <p className="text-2xl font-mono font-bold tabular-nums text-blue-600 mt-1">
              {result.accuracyPct.toFixed(1)}%
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Median RT</p>
            <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 mt-1">
              {medianRt} ms
            </p>
            <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
              Avg {Math.round(result.avgResponseTimeMs)} ms
            </p>
          </div>
        </div>

        {/* Four-Domain Breakdown Table */}
        {result.domainSummaries && result.domainSummaries.length > 0 && (
          <div className="mt-8">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Domain-Wise Psychometric Breakdown
            </h2>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">VPS Domain</th>
                    <th className="py-3 px-3 text-right">Raw Score</th>
                    <th className="py-3 px-4 w-44">Accuracy</th>
                    <th className="py-3 px-3">Tier Split (E / M / H)</th>
                    <th className="py-3 px-3 text-right">Median RT</th>
                    <th className="py-3 px-4 text-right">Avg RT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.domainSummaries.map((d) => (
                    <tr key={d.domain}>
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {d.label}{' '}
                        {d.code && (
                          <span className="font-mono text-xs text-slate-400">({d.code})</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {d.correctCount}/{d.totalTrials}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${d.accuracyPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums font-semibold text-slate-900 w-11 text-right">
                            {d.accuracyPct.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {d.tierSplit || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {d.medianResponseTimeMs !== undefined
                          ? `${d.medianResponseTimeMs} ms`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {Math.round(d.avgResponseTimeMs)} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Item-by-Item Right / Wrong Record */}
        <div className="mt-8">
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

          <div className="overflow-x-auto max-h-[300px] overflow-y-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Item</th>
                  <th className="py-2.5 px-3">Domain</th>
                  <th className="py-2.5 px-3">Tier</th>
                  <th className="py-2.5 px-3">Expected</th>
                  <th className="py-2.5 px-3">Patient Answer</th>
                  <th className="py-2.5 px-3">Error Type</th>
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
                    <tr key={t.itemId ?? t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/60'}>
                      <td className="py-2 px-4 font-semibold text-slate-800">
                        {t.itemId || `#${t.trialNumber}`}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{t.domainCode || 'VD'}</td>
                      <td className="py-2 px-3 text-slate-600">{t.difficultyTier || '—'}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        Option {t.correctOptionId}
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        {t.selectedOptionId === '0' ? 'TIMEOUT' : `Option ${t.selectedOptionId}`}
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {t.distractorErrorType || (t.isCorrect ? 'NONE' : 'INCORRECT')}
                      </td>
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

        {/* Footer Actions */}
        <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBackToSetup}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Back to Patient Setup
            </button>
            <button
              type="button"
              onClick={() => setStage('instructions')}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Change Scope
            </button>
            <button
              type="button"
              onClick={() => handleStartAssessment()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Retake Test
            </button>
          </div>

          <button
            type="button"
            onClick={onViewResults}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            <span>Open Overall Results Report</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
