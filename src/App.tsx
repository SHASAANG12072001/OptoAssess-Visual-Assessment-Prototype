import { useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ParticipantSetup } from './components/ParticipantSetup';
import { VisualCrowdingTest } from './components/VisualCrowdingTest';
import { FlankerTest } from './components/FlankerTest';
import { VisualPerceptualTest } from './components/VisualPerceptualTest';
import { OverallResults } from './components/OverallResults';
import { OfflineIndicator } from './components/OfflineIndicator';
import { downloadClinicalPdfReport } from './utils/printReport';
import {
  ActiveView,
  AssessmentSession,
  FlankerResult,
  ParticipantInfo,
  VisualCrowdingResult,
  VisualPerceptualResult,
} from './types/assessment';

const STORAGE_KEY = 'optoassess_session_v1';

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createInitialSession(): AssessmentSession {
  return {
    participant: {
      participantName: '',
      age: '',
      refractiveError: '',
      correctionStatus: 'glasses',
      testDate: getTodayDateString(),
    },
    visualCrowding: null,
    flanker: null,
    visualPerceptual: null,
  };
}

function loadSavedSession(): AssessmentSession {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSession();
    const parsed = JSON.parse(raw) as Partial<AssessmentSession>;
    const fallback = createInitialSession();
    return {
      participant: {
        ...fallback.participant,
        ...(parsed.participant ?? {}),
      },
      visualCrowding: parsed.visualCrowding ?? null,
      flanker: parsed.flanker ?? null,
      visualPerceptual: parsed.visualPerceptual ?? null,
    };
  } catch {
    return createInitialSession();
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('setup');
  const [session, setSession] = useState<AssessmentSession>(loadSavedSession);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors in private/restricted sandboxes
    }
  }, [session]);

  const completedCount = [
    session.visualCrowding,
    session.flanker,
    session.visualPerceptual,
  ].filter(Boolean).length;

  const handleUpdateParticipant = (participant: ParticipantInfo) => {
    setSession((prev) => ({ ...prev, participant }));
  };

  const handleCompleteVisualCrowding = (result: VisualCrowdingResult) => {
    setSession((prev) => ({ ...prev, visualCrowding: result }));
  };

  const handleCompleteFlanker = (result: FlankerResult) => {
    setSession((prev) => ({ ...prev, flanker: result }));
  };

  const handleCompleteVisualPerceptual = (result: VisualPerceptualResult) => {
    setSession((prev) => ({ ...prev, visualPerceptual: result }));
  };

  const handleResetSession = () => {
    const fresh = createInitialSession();
    setSession(fresh);
    setActiveView('setup');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        completedCount={completedCount}
      />

      <div className="flex-1">
        {activeView === 'setup' && (
          <ParticipantSetup
            session={session}
            onUpdateParticipant={handleUpdateParticipant}
            onStartTest={setActiveView}
            onResetSession={handleResetSession}
          />
        )}

        {activeView === 'visual-crowding' && (
          <VisualCrowdingTest
            existingResult={session.visualCrowding}
            onComplete={handleCompleteVisualCrowding}
            onNextTest={() => setActiveView('flanker')}
            onViewResults={() => setActiveView('results')}
            onDownloadPdf={() => downloadClinicalPdfReport(session)}
            onBackToSetup={() => setActiveView('setup')}
          />
        )}

        {activeView === 'flanker' && (
          <FlankerTest
            existingResult={session.flanker}
            onComplete={handleCompleteFlanker}
            onNextTest={() => setActiveView('visual-perceptual')}
            onViewResults={() => setActiveView('results')}
            onDownloadPdf={() => downloadClinicalPdfReport(session)}
            onBackToSetup={() => setActiveView('setup')}
          />
        )}

        {activeView === 'visual-perceptual' && (
          <VisualPerceptualTest
            patientName={session.participant.participantName}
            existingResult={session.visualPerceptual}
            onComplete={handleCompleteVisualPerceptual}
            onViewResults={() => setActiveView('results')}
            onDownloadPdf={() => downloadClinicalPdfReport(session)}
            onBackToSetup={() => setActiveView('setup')}
          />
        )}

        {activeView === 'results' && (
          <OverallResults session={session} onNavigate={setActiveView} />
        )}
      </div>
      <OfflineIndicator />
    </div>
  );
}
