import { useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import {
  ActiveView,
  AssessmentSession,
  CorrectionStatus,
  ParticipantInfo,
} from '../types/assessment';

interface ParticipantSetupProps {
  session: AssessmentSession;
  onUpdateParticipant: (next: ParticipantInfo) => void;
  onStartTest: (view: ActiveView) => void;
  onResetSession: () => void;
}

const CORRECTION_OPTIONS: Array<{ value: CorrectionStatus; label: string }> = [
  { value: 'glasses', label: 'Glasses' },
  { value: 'contacts', label: 'Contact Lenses' },
  { value: 'uncorrected', label: 'Uncorrected' },
];

export function ParticipantSetup({
  session,
  onUpdateParticipant,
  onStartTest,
  onResetSession,
}: ParticipantSetupProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const { participant, visualCrowding, flanker, visualPerceptual } = session;

  const completedCount = [visualCrowding, flanker, visualPerceptual].filter(Boolean).length;

  const handleFieldChange = <K extends keyof ParticipantInfo>(
    field: K,
    value: ParticipantInfo[K]
  ) => {
    setValidationMessage(null);
    onUpdateParticipant({
      ...participant,
      [field]: value,
    });
  };

  const handleLaunchTest = (view: ActiveView) => {
    if (!participant.participantName.trim()) {
      setValidationMessage('Enter a Patient Name before starting a clinical test.');
      return;
    }
    setValidationMessage(null);
    onStartTest(view);
  };

  const tests: Array<{
    number: string;
    view: ActiveView;
    title: string;
    code: string;
    objective: string;
    protocol: string;
    result: {
      accuracyPct: number;
      avgResponseTimeMs: number;
      correctCount: number;
      totalTrials: number;
    } | null;
  }> = [
    {
      number: '01.',
      view: 'visual-crowding',
      title: 'Visual Crowding Test',
      code: 'VC',
      objective:
        'Identify the cardinal position (Right, Left, Up, or Down) of target letter E surrounded by circular distractor letters around a central fixation plus sign.',
      protocol: '5 progressive difficulty levels · 20 scored trials · 4 cardinal buttons',
      result: visualCrowding
        ? {
            accuracyPct: visualCrowding.accuracyPct,
            avgResponseTimeMs: visualCrowding.avgResponseTimeMs,
            correctCount: visualCrowding.correctCount,
            totalTrials: visualCrowding.totalTrials,
          }
        : null,
    },
    {
      number: '02.',
      view: 'flanker',
      title: 'Flanker Interference Test',
      code: 'FI',
      objective:
        'Identify the direction of the central target arrow while ignoring surrounding congruent and incongruent flanker arrows across escalating interference.',
      protocol: 'Mild, Moderate & Severe tiers · 15 progressive trials · 4 directional buttons',
      result: flanker
        ? {
            accuracyPct: flanker.accuracyPct,
            avgResponseTimeMs: flanker.avgResponseTimeMs,
            correctCount: flanker.correctCount,
            totalTrials: flanker.totalTrials,
          }
        : null,
    },
    {
      number: '03.',
      view: 'visual-perceptual',
      title: 'Computerised VPS Assessment',
      code: 'VPS',
      objective:
        'Standardized 5-domain colored-pattern & shapes perceptual battery assessing Visual Discrimination, Figure-Ground Perception, Form Constancy, Visual Spatial Relations, and Shape & Symbol Patterns across Easy, Moderate, and Hard tiers.',
      protocol: '5 VPS domains · 60 scored colored-pattern & shape items (+15 practice) · 15s response window',
      result: visualPerceptual
        ? {
            accuracyPct: visualPerceptual.accuracyPct,
            avgResponseTimeMs: visualPerceptual.avgResponseTimeMs,
            correctCount: visualPerceptual.correctCount,
            totalTrials: visualPerceptual.totalTrials,
          }
        : null,
    },
  ];

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      {/* Page Title & Quiet Clinical Context */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-blue-600 mb-2">
            Visual Assessment Battery for Myopic Young Adults
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Patient Intake &amp; Test Selection
          </h1>
          <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
            Record patient clinical details below, then administer each visual assessment independently. Every test includes patient instructions, a guided practice trial, and automated response timing.
          </p>
        </div>

        <div className="flex items-center gap-4 text-sm text-slate-500 shrink-0 font-mono tabular-nums">
          <span>{completedCount} of 3 tests completed</span>
        </div>
      </div>

      {/* Main Asymmetric Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
        {/* Left Column: Patient Information Form */}
        <section
          aria-labelledby="patient-form-heading"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6"
        >
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2
              id="patient-form-heading"
              className="text-base font-semibold text-slate-900"
            >
              Patient Information
            </h2>
            <span className="text-xs font-mono text-slate-500">Clinical Record</span>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="patient-name"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Patient Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="patient-name"
                type="text"
                autoComplete="name"
                value={participant.participantName}
                onChange={(e) => handleFieldChange('participantName', e.target.value)}
                placeholder="e.g. Aanya Sharma"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="participant-age"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Age (years)
                </label>
                <input
                  id="participant-age"
                  type="number"
                  min={15}
                  max={45}
                  value={participant.age}
                  onChange={(e) => handleFieldChange('age', e.target.value)}
                  placeholder="e.g. 22"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="test-date"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Test Date
                </label>
                <input
                  id="test-date"
                  type="date"
                  value={participant.testDate}
                  onChange={(e) => handleFieldChange('testDate', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="refractive-error"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Refractive Error (Diopters)
              </label>
              <input
                id="refractive-error"
                type="text"
                value={participant.refractiveError}
                onChange={(e) => handleFieldChange('refractiveError', e.target.value)}
                placeholder="e.g. -2.75 D (OD) / -3.00 D (OS)"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Enter spherical equivalent or separate right (OD) / left (OS) diopter power.
              </p>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-2">
                Optical Correction During Test
              </span>
              <div
                role="radiogroup"
                aria-label="Optical correction status"
                className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg"
              >
                {CORRECTION_OPTIONS.map((opt) => {
                  const selected = participant.correctionStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleFieldChange('correctionStatus', opt.value)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {validationMessage && (
              <p
                role="alert"
                className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5"
              >
                {validationMessage}
              </p>
            )}

            {/* Session Reset Control */}
            <div className="pt-4 border-t border-slate-100">
              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Session &amp; Start New Patient
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <span className="text-xs text-slate-700">
                    Clear all recorded scores for this patient?
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetSession();
                        setConfirmingReset(false);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-md"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Three Separate Assessment Sections */}
        <section aria-labelledby="test-selection-heading" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2
              id="test-selection-heading"
              className="text-base font-semibold text-slate-900"
            >
              Assessment Modules
            </h2>
            <span className="text-xs text-slate-500">
              Administer individually in any sequence
            </span>
          </div>

          <div className="space-y-4">
            {tests.map((test) => {
              const isCompleted = Boolean(test.result);
              return (
                <div
                  key={test.view}
                  className="bg-white border border-slate-200 rounded-xl p-6 transition-colors hover:border-slate-300"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-700">
                          {test.number}
                        </span>
                        <span>{test.code} Module</span>
                        <span aria-hidden="true">·</span>
                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                            Completed
                          </span>
                        ) : (
                          <span>Not started</span>
                        )}
                      </div>

                      <h3 className="text-lg font-semibold text-slate-900">
                        {test.title}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {test.objective}
                      </p>

                      <p className="text-xs text-slate-500 pt-1">{test.protocol}</p>
                    </div>

                    <div className="sm:pt-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLaunchTest(test.view)}
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap w-full sm:w-auto ${
                          isCompleted
                            ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        <span>{isCompleted ? 'Retake Test' : 'Begin Test'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {test.result && (
                    <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 font-mono tabular-nums">
                      <span>
                        Accuracy:{' '}
                        <strong className="text-slate-900">
                          {test.result.accuracyPct.toFixed(1)}%
                        </strong>
                      </span>
                      <span>
                        Score:{' '}
                        <strong className="text-slate-900">
                          {test.result.correctCount}/{test.result.totalTrials}
                        </strong>
                      </span>
                      <span>
                        Avg RT:{' '}
                        <strong className="text-slate-900">
                          {Math.round(test.result.avgResponseTimeMs)} ms
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {completedCount > 0 && (
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => onStartTest('results')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <span>Open Overall Results Report</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
