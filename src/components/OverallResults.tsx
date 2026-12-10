import { useState } from 'react';
import { ArrowRight, Download, FileText, Printer, X } from 'lucide-react';
import { ActiveView, AssessmentSession } from '../types/assessment';
import { exportSessionToCSV, getVpsDomainLabel } from '../utils/stimuli';
import { downloadClinicalPdfReport, isEmbeddedIframe } from '../utils/printReport';

interface OverallResultsProps {
  session: AssessmentSession;
  onNavigate: (view: ActiveView) => void;
}

type LogTab = 'vc' | 'flanker' | 'vp';

const CORRECTION_LABELS = {
  glasses: 'Corrected (Glasses)',
  contacts: 'Corrected (Contact Lenses)',
  uncorrected: 'Uncorrected',
};

export function OverallResults({ session, onNavigate }: OverallResultsProps) {
  const { participant, visualCrowding, flanker, visualPerceptual } = session;
  const completedTests = [visualCrowding, flanker, visualPerceptual].filter(Boolean).length;

  const initialTab: LogTab = visualCrowding
    ? 'vc'
    : flanker
      ? 'flanker'
      : 'vp';
  const [logTab, setLogTab] = useState<LogTab>(initialTab);
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'right' | 'wrong'>('all');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);

  const handleOpenPrintDialog = () => {
    setPrintFeedback(null);
    setShowPrintModal(true);
  };

  const handleBrowserPrint = () => {
    try {
      window.print();
      if (isEmbeddedIframe()) {
        setPrintFeedback(
          'Embedded preview frames often block the browser print dialog. Use "Download Printable PDF" above to save and print immediately.'
        );
      }
    } catch {
      setPrintFeedback(
        'Direct browser printing is restricted in this frame. Use "Download Printable PDF" above to print.'
      );
    }
  };

  const handleDownloadPdf = () => {
    downloadClinicalPdfReport(session);
    setPrintFeedback('Clinical PDF report downloaded. Open the PDF file to print.');
  };

  const combinedTrials =
    (visualCrowding?.totalTrials ?? 0) +
    (flanker?.totalTrials ?? 0) +
    (visualPerceptual?.totalTrials ?? 0);
  const combinedCorrect =
    (visualCrowding?.correctCount ?? 0) +
    (flanker?.correctCount ?? 0) +
    (visualPerceptual?.correctCount ?? 0);
  const combinedAccuracy =
    combinedTrials > 0 ? (combinedCorrect / combinedTrials) * 100 : 0;

  const testRows: Array<{
    key: string;
    name: string;
    view: ActiveView;
    data: {
      totalTrials: number;
      correctCount: number;
      incorrectCount: number;
      accuracyPct: number;
      avgResponseTimeMs: number;
    } | null;
  }> = [
    {
      key: 'vc',
      name: '01. Visual Crowding Test (VC)',
      view: 'visual-crowding',
      data: visualCrowding,
    },
    {
      key: 'flanker',
      name: '02. Flanker Interference Test',
      view: 'flanker',
      data: flanker,
    },
    {
      key: 'vp',
      name: '03. Computerised VPS Assessment',
      view: 'visual-perceptual',
      data: visualPerceptual,
    },
  ];

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      {/* Header & Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-sm font-medium text-blue-600 mb-1">
            Combined Clinical Summary
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Overall Visual Assessment Results
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 no-print">
          <button
            type="button"
            onClick={handleOpenPrintDialog}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            Save PDF
          </button>
          <button
            type="button"
            disabled={completedTests === 0}
            onClick={() => exportSessionToCSV(session)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Patient Clinical Metadata Strip */}
      <section
        aria-label="Patient details"
        className="mt-6 bg-white border border-slate-200 rounded-xl p-6 print-break-avoid"
      >
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6">
          <div>
            <p className="text-xs text-slate-500">Patient Name</p>
            <p className="text-sm font-semibold text-slate-900 mt-1">
              {participant.participantName || 'Not entered'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Age</p>
            <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {participant.age ? `${participant.age} yrs` : 'Not entered'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Refractive Error</p>
            <p className="text-sm font-mono font-semibold text-slate-900 mt-1">
              {participant.refractiveError || 'Not entered'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Optical Correction</p>
            <p className="text-sm font-medium text-slate-900 mt-1">
              {CORRECTION_LABELS[participant.correctionStatus]}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Test Date</p>
            <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {participant.testDate || '—'}
            </p>
          </div>
        </div>
      </section>

      {/* Cross-Test Performance Summary Table */}
      <section className="mt-8 bg-white border border-slate-200 rounded-xl overflow-hidden print-break-avoid">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Battery Summary ({completedTests}/3 Tests Completed)
          </h2>
          {completedTests > 0 && (
            <span className="text-xs font-mono tabular-nums text-slate-600">
              Combined Accuracy: {combinedAccuracy.toFixed(1)}% ({combinedCorrect}/{combinedTrials})
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3.5 px-6">Assessment Test</th>
                <th className="py-3.5 px-4 text-right">Trials</th>
                <th className="py-3.5 px-4 text-right">Correct</th>
                <th className="py-3.5 px-4 text-right">Incorrect</th>
                <th className="py-3.5 px-4 text-right">Accuracy</th>
                <th className="py-3.5 px-4 text-right">Avg Response Time</th>
                <th className="py-3.5 px-6 text-right no-print">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {testRows.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/50">
                  <td className="py-4 px-6 font-medium text-slate-900">{row.name}</td>
                  {row.data ? (
                    <>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.data.totalTrials}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-emerald-700 font-medium">
                        {row.data.correctCount}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-rose-700 font-medium">
                        {row.data.incorrectCount}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-900 font-semibold">
                        {row.data.accuracyPct.toFixed(1)}%
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-700">
                        {Math.round(row.data.avgResponseTimeMs)} ms
                      </td>
                    </>
                  ) : (
                    <td
                      colSpan={5}
                      className="py-4 px-4 text-right text-xs text-slate-400 italic"
                    >
                      Not completed yet
                    </td>
                  )}
                  <td className="py-4 px-6 text-right no-print">
                    <button
                      type="button"
                      onClick={() => onNavigate(row.view)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
                    >
                      <span>{row.data ? 'Retake' : 'Start Test'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Breakdowns Grid */}
      {(visualCrowding || flanker) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
          {/* Visual Crowding Level-Wise Performance */}
          {visualCrowding && (
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 print-break-avoid">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">
                  Visual Crowding — Level-Wise Performance
                </h2>
                <span className="text-xs font-mono text-slate-500">Levels 1–5</span>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Difficulty Level</th>
                      <th className="py-2.5 px-3">Letters</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3 w-36">Accuracy</th>
                      <th className="py-2.5 pl-3 text-right">Avg RT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visualCrowding.levelSummaries.map((lvl) => (
                      <tr key={lvl.level}>
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          L{lvl.level} · {lvl.label}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-600">
                          {lvl.totalLetters}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                          {lvl.correctCount}/{lvl.totalTrials}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full"
                                style={{ width: `${lvl.accuracyPct}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums text-slate-800 w-10 text-right">
                              {lvl.accuracyPct.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums text-slate-700">
                          {Math.round(lvl.avgResponseTimeMs)} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Flanker Interference Breakdown */}
          {flanker && (
            <section
              className={`${
                visualCrowding ? 'lg:col-span-5' : 'lg:col-span-12'
              } bg-white border border-slate-200 rounded-xl p-6 print-break-avoid`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">
                  Flanker Interference Analysis
                </h2>
                <span className="text-xs font-mono text-slate-500">Congruency</span>
              </div>

              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <div>
                    <p className="text-sm font-medium text-slate-900">Congruent Trials</p>
                    <p className="text-xs text-slate-500">Flankers aligned with target</p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-semibold text-slate-900">
                      {flanker.congruentAccuracyPct.toFixed(1)}%
                    </p>
                    <p className="text-xs text-slate-500">
                      {Math.round(flanker.congruentAvgRtMs)} ms
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <div>
                    <p className="text-sm font-medium text-slate-900">Incongruent Trials</p>
                    <p className="text-xs text-slate-500">Flankers conflicting with target</p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-semibold text-slate-900">
                      {flanker.incongruentAccuracyPct.toFixed(1)}%
                    </p>
                    <p className="text-xs text-slate-500">
                      {Math.round(flanker.incongruentAvgRtMs)} ms
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Interference Effect (&Delta; RT)
                    </p>
                    <p className="text-xs text-slate-500">Incongruent RT − Congruent RT</p>
                  </div>
                  <p className="text-xl font-mono font-semibold tabular-nums text-blue-600">
                    {flanker.interferenceEffectMs >= 0 ? '+' : ''}
                    {Math.round(flanker.interferenceEffectMs)} ms
                  </p>
                </div>

                {flanker.severitySummaries && flanker.severitySummaries.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-700 mb-2.5">
                      By Severity Tier (Mild · Moderate · Severe)
                    </p>
                    <div className="space-y-2">
                      {flanker.severitySummaries.map((tier) => (
                        <div
                          key={tier.severity}
                          className="flex items-center justify-between text-xs py-1"
                        >
                          <span className="font-medium text-slate-800">
                            {tier.label}{' '}
                            <span className="text-slate-400 font-normal">
                              ({tier.totalArrows} arrows)
                            </span>
                          </span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {tier.accuracyPct.toFixed(0)}% ({tier.correctCount}/{tier.totalTrials}) ·{' '}
                            {Math.round(tier.avgResponseTimeMs)} ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Computerised VPS Assessment 4-Domain Breakdown */}
      {visualPerceptual &&
        visualPerceptual.domainSummaries &&
        visualPerceptual.domainSummaries.length > 0 && (
          <section className="mt-8 bg-white border border-slate-200 rounded-xl p-6 print-break-avoid">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Computerised VPS Assessment — Domain-Wise Performance
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {visualPerceptual.domainSummaries.length} Perceptual Domain
                {visualPerceptual.domainSummaries.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">VPS Domain</th>
                    <th className="py-2.5 px-3">Correct / Trials</th>
                    <th className="py-2.5 px-3 w-44">Accuracy</th>
                    <th className="py-2.5 px-3">Tier Split (E / M / H)</th>
                    <th className="py-2.5 px-3 text-right">Median RT</th>
                    <th className="py-2.5 pl-3 text-right">Avg RT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visualPerceptual.domainSummaries.map((d) => (
                    <tr key={d.domain}>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {d.label}
                        {d.code && (
                          <span className="ml-1.5 font-mono text-xs text-slate-400">
                            ({d.code})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                        {d.correctCount}/{d.totalTrials}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${d.accuracyPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-800 w-10 text-right">
                            {d.accuracyPct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {d.tierSplit || '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                        {d.medianResponseTimeMs !== undefined
                          ? `${Math.round(d.medianResponseTimeMs)} ms`
                          : '—'}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono tabular-nums text-slate-700">
                        {Math.round(d.avgResponseTimeMs)} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

      {/* Per-Trial Clinical Log (Right vs. Wrong Record) */}
      {completedTests > 0 && (
        <section className="mt-8 bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Item-by-Item Right / Wrong Clinical Record
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every scored response recorded with expected answer, patient answer, and right/wrong outcome (included in the PDF report).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Outcome Filter */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'right', label: 'Right Only' },
                    { id: 'wrong', label: 'Wrong Only' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOutcomeFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      outcomeFilter === f.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Test Selector */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {visualCrowding && (
                  <button
                    type="button"
                    onClick={() => setLogTab('vc')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      logTab === 'vc'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Visual Crowding ({visualCrowding.trials.length})
                  </button>
                )}
                {flanker && (
                  <button
                    type="button"
                    onClick={() => setLogTab('flanker')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      logTab === 'flanker'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Flanker ({flanker.trials.length})
                  </button>
                )}
                {visualPerceptual && (
                  <button
                    type="button"
                    onClick={() => setLogTab('vp')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      logTab === 'vp'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Computerised VPS ({visualPerceptual.trials.length})
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            {logTab === 'vc' && visualCrowding && (() => {
              const filtered = visualCrowding.trials.filter((t) =>
                outcomeFilter === 'all' ? true : outcomeFilter === 'right' ? t.isCorrect : !t.isCorrect
              );
              return (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-6">Trial</th>
                      <th className="py-2.5 px-4">Level</th>
                      <th className="py-2.5 px-4">Expected (E)</th>
                      <th className="py-2.5 px-4">Patient Answer</th>
                      <th className="py-2.5 px-4">Result</th>
                      <th className="py-2.5 px-6 text-right">Response Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 px-6 text-center font-sans text-slate-500">
                          No matching trials for this filter.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((t) => (
                        <tr key={t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/60'}>
                          <td className="py-2.5 px-6 text-slate-500">#{t.trialNumber}</td>
                          <td className="py-2.5 px-4 text-slate-800">Level {t.level}</td>
                          <td className="py-2.5 px-4 text-slate-800 font-medium">{t.targetDirection}</td>
                          <td className="py-2.5 px-4 text-slate-800">{t.selectedDirection}</td>
                          <td
                            className={`py-2.5 px-4 font-sans font-bold ${
                              t.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {t.isCorrect ? 'RIGHT' : 'WRONG'}
                          </td>
                          <td className="py-2.5 px-6 text-right text-slate-700">
                            {Math.round(t.responseTimeMs)} ms
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              );
            })()}

            {logTab === 'flanker' && flanker && (() => {
              const filtered = flanker.trials.filter((t) =>
                outcomeFilter === 'all' ? true : outcomeFilter === 'right' ? t.isCorrect : !t.isCorrect
              );
              return (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-6">Trial</th>
                      <th className="py-2.5 px-4">Severity</th>
                      <th className="py-2.5 px-4">Condition</th>
                      <th className="py-2.5 px-4">Expected Arrow</th>
                      <th className="py-2.5 px-4">Flankers</th>
                      <th className="py-2.5 px-4">Patient Answer</th>
                      <th className="py-2.5 px-4">Result</th>
                      <th className="py-2.5 px-6 text-right">Response Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 px-6 text-center font-sans text-slate-500">
                          No matching trials for this filter.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((t) => (
                        <tr key={t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/60'}>
                          <td className="py-2.5 px-6 text-slate-500">#{t.trialNumber}</td>
                          <td className="py-2.5 px-4 font-sans capitalize font-medium text-slate-800">
                            {t.severity || 'mild'}
                          </td>
                          <td className="py-2.5 px-4 font-sans capitalize text-slate-700">
                            {t.condition}
                          </td>
                          <td className="py-2.5 px-4 text-slate-800 font-medium">{t.targetDirection}</td>
                          <td className="py-2.5 px-4 text-slate-500">{t.flankerDirection}</td>
                          <td className="py-2.5 px-4 text-slate-800">{t.selectedDirection}</td>
                          <td
                            className={`py-2.5 px-4 font-sans font-bold ${
                              t.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {t.isCorrect ? 'RIGHT' : 'WRONG'}
                          </td>
                          <td className="py-2.5 px-6 text-right text-slate-700">
                            {Math.round(t.responseTimeMs)} ms
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              );
            })()}

            {logTab === 'vp' && visualPerceptual && (() => {
              const filtered = visualPerceptual.trials.filter((t) =>
                outcomeFilter === 'all' ? true : outcomeFilter === 'right' ? t.isCorrect : !t.isCorrect
              );
              return (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-6">Item</th>
                      <th className="py-2.5 px-4">VPS Domain</th>
                      <th className="py-2.5 px-4">Tier</th>
                      <th className="py-2.5 px-4">Expected</th>
                      <th className="py-2.5 px-4">Patient Answer</th>
                      <th className="py-2.5 px-4">Error Type</th>
                      <th className="py-2.5 px-4">Result</th>
                      <th className="py-2.5 px-6 text-right">Response Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 px-6 text-center font-sans text-slate-500">
                          No matching trials for this filter.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((t) => (
                        <tr key={t.itemId ?? t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/60'}>
                          <td className="py-2.5 px-6 text-slate-700 font-semibold">
                            {t.itemId || `#${t.trialNumber}`}
                          </td>
                          <td className="py-2.5 px-4 font-sans font-medium text-slate-800">
                            {t.domain ? getVpsDomainLabel(t.domain) : 'Visual Discrimination'}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">
                            {t.difficultyTier || t.targetPattern || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-slate-800 font-medium">
                            Option {t.correctOptionId}
                          </td>
                          <td className="py-2.5 px-4 text-slate-800">
                            {t.selectedOptionId === '0' ? 'Timeout' : `Option ${t.selectedOptionId}`}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500">
                            {t.distractorErrorType || (t.isCorrect ? 'NONE' : 'INCORRECT')}
                          </td>
                          <td
                            className={`py-2.5 px-4 font-sans font-bold ${
                              t.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {t.isCorrect ? 'RIGHT' : 'WRONG'}
                          </td>
                          <td className="py-2.5 px-6 text-right text-slate-700">
                            {Math.round(t.responseTimeMs)} ms
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              );
            })()}
          </div>
        </section>
      )}

      {completedTests === 0 && (
        <section className="mt-8 bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No Test Results Recorded Yet
          </h2>
          <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
            Complete one or more of the three visual assessments to view combined accuracy, response times, level-wise Visual Crowding data, and exportable clinical logs.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            Return to Patient Setup
          </button>
        </section>
      )}

      {/* Print Preview & Printable PDF Modal */}
      {showPrintModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 sm:p-6 no-print"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Toolbar */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50">
              <div>
                <h2
                  id="print-modal-title"
                  className="text-base font-semibold text-slate-900"
                >
                  Print Clinical Report
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Download a formatted A4 PDF ready for printing, or print directly from your browser.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <FileText className="w-4 h-4" />
                  Download Printable PDF
                </button>
                <button
                  type="button"
                  onClick={handleBrowserPrint}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  Browser Print
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  aria-label="Close print preview"
                  className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {printFeedback && (
              <div className="px-6 py-2.5 bg-blue-50 border-b border-blue-100 text-xs text-blue-900">
                {printFeedback}
              </div>
            )}

            {/* Printable A4 Sheet Preview */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-100">
              <div className="bg-white border border-slate-200 max-w-[740px] mx-auto p-8 space-y-6 text-slate-900">
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="text-xl font-bold tracking-tight">
                    OptoAssess — Clinical Visual Assessment Report
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Visual Crowding · Flanker Interference · Visual Perceptual Skills
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
                  <div>
                    <p className="text-slate-500">Patient Name</p>
                    <p className="font-semibold mt-0.5">
                      {participant.participantName || 'Not entered'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Age</p>
                    <p className="font-mono font-semibold mt-0.5">
                      {participant.age ? `${participant.age} yrs` : 'Not entered'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Refractive Error</p>
                    <p className="font-mono font-semibold mt-0.5">
                      {participant.refractiveError || 'Not entered'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Correction</p>
                    <p className="font-medium mt-0.5">
                      {CORRECTION_LABELS[participant.correctionStatus]}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Test Date</p>
                    <p className="font-mono font-semibold mt-0.5">
                      {participant.testDate || '—'}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold mb-2">1. Overall Assessment Summary</h4>
                  <table className="w-full text-left border-collapse text-xs border border-slate-200">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2 px-3">Assessment Test</th>
                        <th className="py-2 px-2 text-right">Trials</th>
                        <th className="py-2 px-2 text-right">Correct</th>
                        <th className="py-2 px-2 text-right">Incorrect</th>
                        <th className="py-2 px-2 text-right">Accuracy</th>
                        <th className="py-2 px-3 text-right">Avg RT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {testRows.map((row) => (
                        <tr key={row.key}>
                          <td className="py-2 px-3 font-medium">{row.name}</td>
                          {row.data ? (
                            <>
                              <td className="py-2 px-2 text-right font-mono tabular-nums">
                                {row.data.totalTrials}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-700">
                                {row.data.correctCount}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-700">
                                {row.data.incorrectCount}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                                {row.data.accuracyPct.toFixed(1)}%
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {Math.round(row.data.avgResponseTimeMs)} ms
                              </td>
                            </>
                          ) : (
                            <td
                              colSpan={5}
                              className="py-2 px-3 text-right text-slate-400 italic"
                            >
                              Not completed
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {visualCrowding && (
                  <div>
                    <h4 className="text-sm font-semibold mb-2">
                      2. Visual Crowding — Level-Wise Performance
                    </h4>
                    <table className="w-full text-left border-collapse text-xs border border-slate-200">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-2 px-3">Difficulty Level</th>
                          <th className="py-2 px-2 text-right">Letters</th>
                          <th className="py-2 px-2 text-right">Score</th>
                          <th className="py-2 px-2 text-right">Accuracy</th>
                          <th className="py-2 px-3 text-right">Avg RT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visualCrowding.levelSummaries.map((lvl) => (
                          <tr key={lvl.level}>
                            <td className="py-2 px-3 font-medium">
                              Level {lvl.level} — {lvl.label}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">
                              {lvl.totalLetters}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">
                              {lvl.correctCount}/{lvl.totalTrials}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                              {lvl.accuracyPct.toFixed(0)}%
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {Math.round(lvl.avgResponseTimeMs)} ms
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {flanker && (
                  <div>
                    <h4 className="text-sm font-semibold mb-2">
                      3. Flanker Interference Breakdown
                    </h4>
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div className="border border-slate-200 rounded-lg p-3">
                        <p className="text-slate-500">Congruent</p>
                        <p className="text-sm font-mono font-semibold mt-0.5">
                          {flanker.congruentAccuracyPct.toFixed(1)}% ·{' '}
                          {Math.round(flanker.congruentAvgRtMs)} ms
                        </p>
                      </div>
                      <div className="border border-slate-200 rounded-lg p-3">
                        <p className="text-slate-500">Incongruent</p>
                        <p className="text-sm font-mono font-semibold mt-0.5">
                          {flanker.incongruentAccuracyPct.toFixed(1)}% ·{' '}
                          {Math.round(flanker.incongruentAvgRtMs)} ms
                        </p>
                      </div>
                      <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                        <p className="text-slate-500">Interference (&Delta; RT)</p>
                        <p className="text-sm font-mono font-semibold text-blue-600 mt-0.5">
                          {flanker.interferenceEffectMs >= 0 ? '+' : ''}
                          {Math.round(flanker.interferenceEffectMs)} ms
                        </p>
                      </div>
                    </div>

                    {flanker.severitySummaries && flanker.severitySummaries.length > 0 && (
                      <table className="w-full text-left border-collapse text-xs border border-slate-200 mt-3">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-1.5 px-3">Interference Tier</th>
                            <th className="py-1.5 px-2 text-right">Arrows</th>
                            <th className="py-1.5 px-2 text-right">Score</th>
                            <th className="py-1.5 px-2 text-right">Accuracy</th>
                            <th className="py-1.5 px-3 text-right">Avg RT</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {flanker.severitySummaries.map((tier) => (
                            <tr key={tier.severity}>
                              <td className="py-1.5 px-3 font-medium">{tier.label}</td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                                {tier.totalArrows}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                                {tier.correctCount}/{tier.totalTrials}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums font-semibold">
                                {tier.accuracyPct.toFixed(0)}%
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                                {Math.round(tier.avgResponseTimeMs)} ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {visualPerceptual &&
                  visualPerceptual.domainSummaries &&
                  visualPerceptual.domainSummaries.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2">
                        4. Computerised VPS Assessment — Domain-Wise Performance
                      </h4>
                      <table className="w-full text-left border-collapse text-xs border border-slate-200">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-1.5 px-3">VPS Domain</th>
                            <th className="py-1.5 px-2 text-right">Score</th>
                            <th className="py-1.5 px-2 text-right">Accuracy</th>
                            <th className="py-1.5 px-2">Tier Split (E/M/H)</th>
                            <th className="py-1.5 px-2 text-right">Med RT</th>
                            <th className="py-1.5 px-3 text-right">Avg RT</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {visualPerceptual.domainSummaries.map((d) => (
                            <tr key={d.domain}>
                              <td className="py-1.5 px-3 font-medium">{d.label}</td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                                {d.correctCount}/{d.totalTrials}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums font-semibold">
                                {d.accuracyPct.toFixed(0)}%
                              </td>
                              <td className="py-1.5 px-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                {d.tierSplit || '—'}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                                {d.medianResponseTimeMs !== undefined
                                  ? `${Math.round(d.medianResponseTimeMs)} ms`
                                  : '—'}
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                                {Math.round(d.avgResponseTimeMs)} ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                {/* Item-by-Item Right / Wrong Records inside Print Preview */}
                {visualCrowding && (
                  <div>
                    <h4 className="text-sm font-semibold mb-2">
                      5A. Visual Crowding — Item-by-Item Right / Wrong Record ({visualCrowding.correctCount} Right · {visualCrowding.incorrectCount} Wrong)
                    </h4>
                    <table className="w-full text-left border-collapse text-[11px] border border-slate-200">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-1.5 px-2.5">Trial</th>
                          <th className="py-1.5 px-2">Level</th>
                          <th className="py-1.5 px-2">Expected (E)</th>
                          <th className="py-1.5 px-2">Patient</th>
                          <th className="py-1.5 px-2">Result</th>
                          <th className="py-1.5 px-2.5 text-right">RT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {visualCrowding.trials.map((t) => (
                          <tr key={t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/70'}>
                            <td className="py-1 px-2.5 text-slate-500">#{t.trialNumber}</td>
                            <td className="py-1 px-2">L{t.level}</td>
                            <td className="py-1 px-2">{t.targetDirection}</td>
                            <td className="py-1 px-2">{t.selectedDirection}</td>
                            <td className={`py-1 px-2 font-sans font-bold ${t.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {t.isCorrect ? 'RIGHT' : 'WRONG'}
                            </td>
                            <td className="py-1 px-2.5 text-right">{Math.round(t.responseTimeMs)} ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {flanker && (
                  <div>
                    <h4 className="text-sm font-semibold mb-2">
                      5B. Flanker Interference — Item-by-Item Right / Wrong Record ({flanker.correctCount} Right · {flanker.incorrectCount} Wrong)
                    </h4>
                    <table className="w-full text-left border-collapse text-[11px] border border-slate-200">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-1.5 px-2.5">Trial</th>
                          <th className="py-1.5 px-2">Tier</th>
                          <th className="py-1.5 px-2">Condition</th>
                          <th className="py-1.5 px-2">Expected</th>
                          <th className="py-1.5 px-2">Patient</th>
                          <th className="py-1.5 px-2">Result</th>
                          <th className="py-1.5 px-2.5 text-right">RT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {flanker.trials.map((t) => (
                          <tr key={t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/70'}>
                            <td className="py-1 px-2.5 text-slate-500">#{t.trialNumber}</td>
                            <td className="py-1 px-2 uppercase">{t.severity || 'mild'}</td>
                            <td className="py-1 px-2 font-sans capitalize">{t.condition}</td>
                            <td className="py-1 px-2">{t.targetDirection}</td>
                            <td className="py-1 px-2">{t.selectedDirection}</td>
                            <td className={`py-1 px-2 font-sans font-bold ${t.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {t.isCorrect ? 'RIGHT' : 'WRONG'}
                            </td>
                            <td className="py-1 px-2.5 text-right">{Math.round(t.responseTimeMs)} ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {visualPerceptual && (
                  <div>
                    <h4 className="text-sm font-semibold mb-2">
                      5C. Computerised VPS — Item-by-Item Right / Wrong Record ({visualPerceptual.correctCount} Right · {visualPerceptual.incorrectCount} Wrong)
                    </h4>
                    <table className="w-full text-left border-collapse text-[11px] border border-slate-200">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-1.5 px-2.5">Item</th>
                          <th className="py-1.5 px-2">Domain</th>
                          <th className="py-1.5 px-2">Tier</th>
                          <th className="py-1.5 px-2">Expected</th>
                          <th className="py-1.5 px-2">Patient</th>
                          <th className="py-1.5 px-2">Error Type</th>
                          <th className="py-1.5 px-2">Result</th>
                          <th className="py-1.5 px-2.5 text-right">RT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {visualPerceptual.trials.map((t) => (
                          <tr key={t.itemId ?? t.trialNumber} className={t.isCorrect ? '' : 'bg-rose-50/70'}>
                            <td className="py-1 px-2.5 font-semibold">{t.itemId || `#${t.trialNumber}`}</td>
                            <td className="py-1 px-2">{t.domainCode || 'VD'}</td>
                            <td className="py-1 px-2">{t.difficultyTier || '—'}</td>
                            <td className="py-1 px-2">Opt {t.correctOptionId}</td>
                            <td className="py-1 px-2">
                              {t.selectedOptionId === '0' ? 'TIMEOUT' : `Opt ${t.selectedOptionId}`}
                            </td>
                            <td className="py-1 px-2 text-slate-500">
                              {t.distractorErrorType || (t.isCorrect ? 'NONE' : 'INCORRECT')}
                            </td>
                            <td className={`py-1 px-2 font-sans font-bold ${t.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {t.isCorrect ? 'RIGHT' : 'WRONG'}
                            </td>
                            <td className="py-1 px-2.5 text-right">{Math.round(t.responseTimeMs)} ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                  Click &ldquo;Download Printable PDF&rdquo; above to save this full Right/Wrong clinical record as an A4 PDF document.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
