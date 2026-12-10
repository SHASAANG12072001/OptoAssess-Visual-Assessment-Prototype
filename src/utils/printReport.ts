import { jsPDF } from 'jspdf';
import { AssessmentSession } from '../types/assessment';
import { getVpsDomainLabel } from './stimuli';
import { trySaveBase64OnAndroid } from './nativeDownload';

const CORRECTION_LABELS = {
  glasses: 'Corrected (Glasses)',
  contacts: 'Corrected (Contact Lenses)',
  uncorrected: 'Uncorrected',
};

export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

interface RightWrongRow {
  cells: string[];
  isCorrect: boolean;
}

export function downloadClinicalPdfReport(session: AssessmentSession): void {
  const { participant, visualCrowding, flanker, visualPerceptual } = session;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 17;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 17) {
      doc.addPage();
      y = 17;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.setTextColor(15, 23, 42);
  doc.text('OptoAssess — Clinical Visual Assessment Report', margin, y);

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Item-by-Item Right / Wrong Clinical Record · Visual Crowding · Flanker Interference · Computerised VPS',
    margin,
    y
  );

  y += 4;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Patient Details Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'FD');

  const fields = [
    { label: 'Patient Name', value: participant.participantName || 'Not entered' },
    { label: 'Age', value: participant.age ? `${participant.age} yrs` : 'Not entered' },
    { label: 'Refractive Error', value: participant.refractiveError || 'Not entered' },
    { label: 'Optical Correction', value: CORRECTION_LABELS[participant.correctionStatus] },
    { label: 'Test Date', value: participant.testDate || '-' },
  ];

  const colW = contentWidth / fields.length;
  fields.forEach((f, idx) => {
    const x = margin + 3 + idx * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(f.label, x, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    const clipped = doc.splitTextToSize(f.value, colW - 4)[0] ?? f.value;
    doc.text(clipped, x, y + 13.8);
  });

  y += 28;

  // Combined Right vs. Wrong Quick Summary Strip
  const totalTrialsAll =
    (visualCrowding?.totalTrials ?? 0) +
    (flanker?.totalTrials ?? 0) +
    (visualPerceptual?.totalTrials ?? 0);
  const totalRightAll =
    (visualCrowding?.correctCount ?? 0) +
    (flanker?.correctCount ?? 0) +
    (visualPerceptual?.correctCount ?? 0);
  const totalWrongAll = totalTrialsAll - totalRightAll;
  const combinedAcc = totalTrialsAll > 0 ? (totalRightAll / totalTrialsAll) * 100 : 0;

  if (totalTrialsAll > 0) {
    const kpiW = (contentWidth - 9) / 4;
    const kpis = [
      { label: 'TOTAL SCORED ITEMS', val: String(totalTrialsAll), rgb: [15, 23, 42] as [number, number, number], fill: [248, 250, 252] as [number, number, number] },
      { label: 'TOTAL RIGHT', val: String(totalRightAll), rgb: [4, 120, 87] as [number, number, number], fill: [236, 253, 245] as [number, number, number] },
      { label: 'TOTAL WRONG', val: String(totalWrongAll), rgb: [190, 18, 60] as [number, number, number], fill: [255, 241, 242] as [number, number, number] },
      { label: 'COMBINED ACCURACY', val: `${combinedAcc.toFixed(1)}%`, rgb: [29, 78, 216] as [number, number, number], fill: [239, 246, 255] as [number, number, number] },
    ];

    kpis.forEach((k, i) => {
      const kx = margin + i * (kpiW + 3);
      doc.setFillColor(...k.fill);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(kx, y, kpiW, 17, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(k.label, kx + 3.5, y + 5.5);
      doc.setFontSize(12.5);
      doc.setTextColor(...k.rgb);
      doc.text(k.val, kx + 3.5, y + 13);
    });
    y += 23;
  }

  // Section 1: Battery Summary Table
  ensureSpace(45);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Overall Assessment Summary (Right vs. Wrong)', margin, y);
  y += 4.5;

  const summaryCols = [
    { label: 'Assessment Test', x: margin + 2, align: 'left' as const },
    { label: 'Trials', x: margin + 96, align: 'right' as const },
    { label: 'Right', x: margin + 114, align: 'right' as const },
    { label: 'Wrong', x: margin + 134, align: 'right' as const },
    { label: 'Accuracy', x: margin + 154, align: 'right' as const },
    { label: 'Avg RT', x: pageWidth - margin - 2, align: 'right' as const },
  ];

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  summaryCols.forEach((c) => {
    doc.text(c.label, c.x, y + 5.1, { align: c.align });
  });
  y += 7.5;

  const summaryRows = [
    { name: '01. Visual Crowding Test (VC)', data: visualCrowding },
    { name: '02. Flanker Interference Test', data: flanker },
    { name: '03. Computerised VPS Assessment', data: visualPerceptual },
  ];

  summaryRows.forEach((row) => {
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 8.5, pageWidth - margin, y + 8.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(row.name, margin + 2, y + 5.7);

    doc.setFont('helvetica', 'normal');
    if (row.data) {
      doc.setTextColor(51, 65, 85);
      doc.text(String(row.data.totalTrials), summaryCols[1].x, y + 5.7, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(4, 120, 87);
      doc.text(String(row.data.correctCount), summaryCols[2].x, y + 5.7, { align: 'right' });
      doc.setTextColor(190, 18, 60);
      doc.text(String(row.data.incorrectCount), summaryCols[3].x, y + 5.7, { align: 'right' });
      doc.setTextColor(15, 23, 42);
      doc.text(`${row.data.accuracyPct.toFixed(1)}%`, summaryCols[4].x, y + 5.7, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(`${Math.round(row.data.avgResponseTimeMs)} ms`, summaryCols[5].x, y + 5.7, {
        align: 'right',
      });
    } else {
      doc.setTextColor(148, 163, 184);
      doc.text('Not completed', pageWidth - margin - 2, y + 5.7, { align: 'right' });
    }
    y += 8.5;
  });

  // Wrong Items Quick-Reference Box
  const wrongSummaryLines: string[] = [];
  if (visualCrowding) {
    const missed = visualCrowding.trials.filter((t) => !t.isCorrect);
    wrongSummaryLines.push(
      missed.length === 0
        ? 'Visual Crowding (VC): None (100% Right)'
        : `Visual Crowding (VC) Wrong (${missed.length}): ${missed
            .map((t) => `#${t.trialNumber} L${t.level} (Exp ${t.targetDirection}, Got ${t.selectedDirection})`)
            .join('; ')}`
    );
  }
  if (flanker) {
    const missed = flanker.trials.filter((t) => !t.isCorrect);
    wrongSummaryLines.push(
      missed.length === 0
        ? 'Flanker Interference: None (100% Right)'
        : `Flanker Wrong (${missed.length}): ${missed
            .map((t) => `#${t.trialNumber} ${(t.severity || 'mild').toUpperCase()} (Exp ${t.targetDirection}, Got ${t.selectedDirection})`)
            .join('; ')}`
    );
  }
  if (visualPerceptual) {
    const missed = visualPerceptual.trials.filter((t) => !t.isCorrect);
    wrongSummaryLines.push(
      missed.length === 0
        ? 'Computerised VPS: None (100% Right)'
        : `VPS Wrong (${missed.length}): ${missed
            .map((t) => `${t.itemId || `#${t.trialNumber}`} (Exp Opt ${t.correctOptionId}, Got ${t.selectedOptionId === '0' ? 'Timeout' : `Opt ${t.selectedOptionId}`})`)
            .join('; ')}`
    );
  }

  if (wrongSummaryLines.length > 0) {
    y += 7;
    const wrappedBlocks = wrongSummaryLines.map((line) =>
      doc.splitTextToSize(line, contentWidth - 8)
    );
    const totalLineCount = wrappedBlocks.reduce((acc, lines) => acc + lines.length, 0);
    const boxH = Math.max(14, 9 + totalLineCount * 4.3);
    ensureSpace(boxH + 4);

    doc.setFillColor(255, 241, 242);
    doc.setDrawColor(253, 164, 175);
    doc.roundedRect(margin, y, contentWidth, boxH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(159, 18, 57);
    doc.text('Wrong Responses Quick-Reference Summary', margin + 4, y + 5.5);

    let lineY = y + 10.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(51, 65, 85);
    wrappedBlocks.forEach((lines) => {
      lines.forEach((txt: string) => {
        doc.text(txt, margin + 4, lineY);
        lineY += 4.2;
      });
    });

    y += boxH + 8;
  } else {
    y += 10;
  }

  // Section 2: Visual Crowding Level-Wise Breakdown
  if (visualCrowding) {
    ensureSpace(58);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('2. Visual Crowding — Level-Wise Performance (Levels 1-5)', margin, y);
    y += 4.5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    doc.text('Difficulty Level', margin + 2, y + 5.1);
    doc.text('Letters', margin + 62, y + 5.1, { align: 'right' });
    doc.text('Right / Wrong', margin + 94, y + 5.1, { align: 'right' });
    doc.text('Accuracy', margin + 106, y + 5.1);
    doc.text('Avg RT', pageWidth - margin - 2, y + 5.1, { align: 'right' });
    y += 7.5;

    visualCrowding.levelSummaries.forEach((lvl) => {
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 8.5, pageWidth - margin, y + 8.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`Level ${lvl.level} — ${lvl.label}`, margin + 2, y + 5.6);
      doc.setTextColor(71, 85, 105);
      doc.text(String(lvl.totalLetters), margin + 62, y + 5.6, { align: 'right' });
      doc.text(`${lvl.correctCount}R / ${lvl.incorrectCount}W`, margin + 94, y + 5.6, { align: 'right' });

      const barX = margin + 106;
      const barW = 30;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(barX, y + 3.1, barW, 2.8, 1, 1, 'F');
      if (lvl.accuracyPct > 0) {
        doc.setFillColor(37, 99, 235);
        doc.roundedRect(barX, y + 3.1, (barW * lvl.accuracyPct) / 100, 2.8, 1, 1, 'F');
      }

      doc.setTextColor(15, 23, 42);
      doc.text(`${lvl.accuracyPct.toFixed(0)}%`, barX + barW + 11, y + 5.6, { align: 'right' });
      doc.setTextColor(71, 85, 105);
      doc.text(`${Math.round(lvl.avgResponseTimeMs)} ms`, pageWidth - margin - 2, y + 5.6, {
        align: 'right',
      });
      y += 8.5;
    });

    y += 9;
  }

  // Section 3: Flanker Interference Analysis
  if (flanker) {
    ensureSpace(38);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('3. Flanker Interference Analysis', margin, y);
    y += 5;

    const cards = [
      {
        title: 'Congruent Trials',
        main: `${flanker.congruentAccuracyPct.toFixed(1)}%`,
        sub: `Avg RT: ${Math.round(flanker.congruentAvgRtMs)} ms`,
      },
      {
        title: 'Incongruent Trials',
        main: `${flanker.incongruentAccuracyPct.toFixed(1)}%`,
        sub: `Avg RT: ${Math.round(flanker.incongruentAvgRtMs)} ms`,
      },
      {
        title: 'Interference Effect',
        main: `${flanker.interferenceEffectMs >= 0 ? '+' : ''}${Math.round(
          flanker.interferenceEffectMs
        )} ms`,
        sub: 'Incongruent RT - Congruent RT',
      },
    ];

    const cardW = (contentWidth - 8) / 3;
    cards.forEach((card, idx) => {
      const cx = margin + idx * (cardW + 4);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(cx, y, cardW, 20, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text(card.title, cx + 4, y + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(15, 23, 42);
      doc.text(card.main, cx + 4, y + 12.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(100, 116, 139);
      doc.text(card.sub, cx + 4, y + 17.8);
    });

    y += 25;

    if (flanker.severitySummaries && flanker.severitySummaries.length > 0) {
      ensureSpace(34);
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, contentWidth, 7.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text('Interference Tier', margin + 2, y + 5);
      doc.text('Arrows', margin + 62, y + 5, { align: 'right' });
      doc.text('Right / Wrong', margin + 96, y + 5, { align: 'right' });
      doc.text('Accuracy', margin + 128, y + 5, { align: 'right' });
      doc.text('Avg RT', pageWidth - margin - 2, y + 5, { align: 'right' });
      y += 7.5;

      flanker.severitySummaries.forEach((tier) => {
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y + 7.5, pageWidth - margin, y + 7.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`${tier.label} Interference`, margin + 2, y + 5.2);
        doc.setTextColor(71, 85, 105);
        doc.text(String(tier.totalArrows), margin + 62, y + 5.2, { align: 'right' });
        doc.text(`${tier.correctCount}R / ${tier.incorrectCount}W`, margin + 96, y + 5.2, {
          align: 'right',
        });
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(`${tier.accuracyPct.toFixed(0)}%`, margin + 128, y + 5.2, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(`${Math.round(tier.avgResponseTimeMs)} ms`, pageWidth - margin - 2, y + 5.2, {
          align: 'right',
        });
        y += 7.5;
      });
      y += 8;
    } else {
      y += 2;
    }
  }

  // Section 4: Computerised VPS Assessment — Domain-Wise Performance
  if (
    visualPerceptual &&
    visualPerceptual.domainSummaries &&
    visualPerceptual.domainSummaries.length > 0
  ) {
    ensureSpace(48);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('4. Computerised VPS Assessment — Domain-Wise Performance', margin, y);
    y += 4.5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('VPS Domain', margin + 2, y + 5.1);
    doc.text('Right / Wrong', margin + 78, y + 5.1, { align: 'right' });
    doc.text('Accuracy', margin + 98, y + 5.1, { align: 'right' });
    doc.text('Tier Split (E/M/H)', margin + 104, y + 5.1);
    doc.text('Med RT', margin + 154, y + 5.1, { align: 'right' });
    doc.text('Avg RT', pageWidth - margin - 2, y + 5.1, { align: 'right' });
    y += 7.5;

    visualPerceptual.domainSummaries.forEach((d) => {
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 8, pageWidth - margin, y + 8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(15, 23, 42);
      doc.text(d.label, margin + 2, y + 5.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`${d.correctCount}R / ${d.incorrectCount}W`, margin + 78, y + 5.5, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`${d.accuracyPct.toFixed(0)}%`, margin + 98, y + 5.5, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(d.tierSplit || '-', margin + 104, y + 5.5);
      doc.text(
        d.medianResponseTimeMs !== undefined ? `${Math.round(d.medianResponseTimeMs)} ms` : '-',
        margin + 154,
        y + 5.5,
        { align: 'right' }
      );
      doc.text(`${Math.round(d.avgResponseTimeMs)} ms`, pageWidth - margin - 2, y + 5.5, {
        align: 'right',
      });
      y += 8;
    });
    y += 9;
  }

  // Section 5: Color-Coded Item-by-Item Right / Wrong Records
  const renderRightWrongTable = (
    title: string,
    subtitle: string,
    headers: string[],
    colXs: number[],
    outcomeColIdx: number,
    rows: RightWrongRow[]
  ) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, pageWidth - margin, y, { align: 'right' });
    y += 4.5;

    const drawHeader = () => {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, contentWidth, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(71, 85, 105);
      headers.forEach((h, i) => {
        const align = i === headers.length - 1 ? 'right' : 'left';
        doc.text(h, colXs[i], y + 4.8, { align });
      });
      y += 7;
    };

    drawHeader();

    rows.forEach((row) => {
      if (y + 6.4 > pageHeight - 16) {
        doc.addPage();
        y = 17;
        drawHeader();
      }

      // Highlight WRONG rows with a soft rose tint so misses are immediately visible
      if (!row.isCorrect) {
        doc.setFillColor(255, 241, 242);
        doc.rect(margin, y, contentWidth, 6.2, 'F');
      }

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 6.2, pageWidth - margin, y + 6.2);

      row.cells.forEach((cell, i) => {
        const align = i === headers.length - 1 ? 'right' : 'left';
        if (i === outcomeColIdx) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          if (row.isCorrect) {
            doc.setTextColor(4, 120, 87);
          } else {
            doc.setTextColor(190, 18, 60);
          }
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(30, 41, 59);
        }
        doc.text(cell, colXs[i], y + 4.4, { align });
      });

      y += 6.2;
    });

    y += 8;
  };

  if (visualCrowding) {
    renderRightWrongTable(
      'Visual Crowding — Item-by-Item Right / Wrong Record',
      `${visualCrowding.correctCount} Right · ${visualCrowding.incorrectCount} Wrong (${visualCrowding.accuracyPct.toFixed(1)}%)`,
      ['Trial', 'Level', 'Expected (E)', 'Patient Answer', 'Result', 'RT'],
      [margin + 2, margin + 22, margin + 52, margin + 90, margin + 132, pageWidth - margin - 2],
      4,
      visualCrowding.trials.map((t) => ({
        isCorrect: t.isCorrect,
        cells: [
          `#${t.trialNumber}`,
          `Level ${t.level}`,
          t.targetDirection,
          t.selectedDirection,
          t.isCorrect ? 'RIGHT' : 'WRONG',
          `${Math.round(t.responseTimeMs)} ms`,
        ],
      }))
    );
  }

  if (flanker) {
    renderRightWrongTable(
      'Flanker Interference — Item-by-Item Right / Wrong Record',
      `${flanker.correctCount} Right · ${flanker.incorrectCount} Wrong (${flanker.accuracyPct.toFixed(1)}%)`,
      ['Trial', 'Severity', 'Condition', 'Expected', 'Flankers', 'Patient', 'Result', 'RT'],
      [
        margin + 2,
        margin + 15,
        margin + 36,
        margin + 62,
        margin + 84,
        margin + 108,
        margin + 134,
        pageWidth - margin - 2,
      ],
      6,
      flanker.trials.map((t) => ({
        isCorrect: t.isCorrect,
        cells: [
          `#${t.trialNumber}`,
          (t.severity || 'mild').toUpperCase(),
          t.condition,
          t.targetDirection,
          t.flankerDirection,
          t.selectedDirection,
          t.isCorrect ? 'RIGHT' : 'WRONG',
          `${Math.round(t.responseTimeMs)} ms`,
        ],
      }))
    );
  }

  if (visualPerceptual) {
    renderRightWrongTable(
      'Computerised VPS Assessment — Item-by-Item Right / Wrong Record',
      `${visualPerceptual.correctCount} Right · ${visualPerceptual.incorrectCount} Wrong (${visualPerceptual.accuracyPct.toFixed(1)}%)`,
      ['Item', 'Domain', 'Tier', 'Expected', 'Patient', 'Error Type', 'Result', 'RT'],
      [
        margin + 2,
        margin + 18,
        margin + 38,
        margin + 58,
        margin + 78,
        margin + 98,
        margin + 142,
        pageWidth - margin - 2,
      ],
      6,
      visualPerceptual.trials.map((t) => ({
        isCorrect: t.isCorrect,
        cells: [
          t.itemId || `#${t.trialNumber}`,
          t.domainCode || (t.domain ? getVpsDomainLabel(t.domain).slice(0, 10) : 'VD'),
          t.difficultyTier || '-',
          `Opt ${t.correctOptionId}`,
          t.selectedOptionId === '0' ? 'TIMEOUT' : `Opt ${t.selectedOptionId}`,
          (t.distractorErrorType || (t.isCorrect ? 'NONE' : 'INCORRECT')).slice(0, 20),
          t.isCorrect ? 'RIGHT' : 'WRONG',
          `${Math.round(t.responseTimeMs)} ms`,
        ],
      }))
    );
  }

  // Page footer numbering
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(148, 163, 184);
    const patientLabel = participant.participantName?.trim() || 'Not entered';
    doc.text(
      `OptoAssess Clinical Right/Wrong Report · Patient: ${patientLabel}`,
      margin,
      pageHeight - 9
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 9, {
      align: 'right',
    });
  }

  const safeName = (participant.participantName?.trim() || 'patient').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `optoassess_report_${safeName}_${participant.testDate || 'clinical'}.pdf`;

  const dataUri = doc.output('datauristring');
  const base64 = dataUri.split(',')[1] ?? '';
  if (base64 && trySaveBase64OnAndroid(base64, filename, 'application/pdf')) {
    return;
  }

  doc.save(filename);
}
