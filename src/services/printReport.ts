import { SUPPORTED_LANGUAGES } from '../data/seedData';
import { ReadingAssessment, WordMatchStatus } from '../types';

export interface PrintableReportPayload {
  kind: 'assessment' | 'history';
  title: string;
  subtitle: string;
  printedAtLabel: string;
  assessment?: ReadingAssessment;
  studentName?: string;
  className?: string;
  tips?: string[];
  historyRows?: {
    studentName: string;
    className: string;
    languageName: string;
    dateLabel: string;
    passageTitle: string;
    accuracy: number;
    cwpm: number;
    errorsLabel: string;
    statusLabel: string;
  }[];
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Attempts native window.print(). In embedded/sandboxed iframes where Chromium
 * silently blocks window.print() (without throwing or firing beforeprint),
 * triggers onBlocked within ~220ms so the UI opens an interactive Printable Report modal.
 */
export function attemptPrintWithFallback(onBlocked: () => void): void {
  if (typeof window === 'undefined') {
    onBlocked();
    return;
  }

  let nativeTriggered = false;
  const markTriggered = () => {
    nativeTriggered = true;
  };

  window.addEventListener('beforeprint', markTriggered, { once: true });
  const t0 = performance.now();

  try {
    window.print();
  } catch {
    window.removeEventListener('beforeprint', markTriggered);
    onBlocked();
    return;
  }

  if (performance.now() - t0 > 120) {
    nativeTriggered = true;
  }

  window.setTimeout(() => {
    window.removeEventListener('beforeprint', markTriggered);
    if (!nativeTriggered) {
      onBlocked();
    }
  }, 220);
}

function tokenColorsForHtml(status: WordMatchStatus): string {
  switch (status) {
    case 'correct':
      return 'background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;';
    case 'skipped':
      return 'background:#fff1f2;color:#9f1239;border:1px solid #fecdd3;text-decoration:line-through;';
    case 'substituted':
      return 'background:#fff7ed;color:#9a3412;border:1px solid #fed7aa;';
    case 'additional':
      return 'background:#f0f9ff;color:#075985;border:1px solid #bae6fd;';
    case 'uncertain':
      return 'background:#fffbeb;color:#92400e;border:1px solid #fde68a;';
  }
}

export function buildPrintableHtmlDocument(payload: PrintableReportPayload): string {
  const titleSafe = escapeHtml(payload.title);
  const subtitleSafe = escapeHtml(payload.subtitle);
  const printedSafe = escapeHtml(payload.printedAtLabel);

  let bodyHtml = '';

  if (payload.kind === 'assessment' && payload.assessment) {
    const a = payload.assessment;
    const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === a.language);
    const dirAttr = langInfo?.rtl ? 'rtl' : 'ltr';
    const hasValidCwpm =
      a.durationSeconds >= 5 &&
      (a.correctWords > 0 || a.recognizedTranscript.trim().length > 0);

    const tokensHtml = a.wordTokens
      .map((tok) => {
        const word = escapeHtml(tok.expectedWord || tok.spokenWord || '');
        const spokenExtra =
          tok.status === 'substituted' && tok.spokenWord
            ? ` <small>(${escapeHtml(tok.spokenWord)})</small>`
            : '';
        return `<span style="display:inline-block;padding:4px 8px;margin:3px;border-radius:6px;font-size:15px;${tokenColorsForHtml(
          tok.status
        )}">${word}${spokenExtra}</span>`;
      })
      .join('');

    const difficultHtml =
      a.difficultWords.length > 0
        ? a.difficultWords
            .map(
              (w) =>
                `<span style="display:inline-block;padding:3px 9px;margin:3px;border-radius:6px;background:#fff7ed;color:#9a3412;border:1px solid #fed7aa;font-size:13px;">${escapeHtml(
                  w
                )}</span>`
            )
            .join('')
        : '<p style="color:#6b7280;font-size:12px;">No difficult words flagged in this reading.</p>';

    const tipsHtml =
      payload.tips && payload.tips.length > 0
        ? `<div style="margin-top:16px;padding:12px 14px;border:1px solid #e5e7eb;border-radius:10px;">
            <div style="font-size:13px;font-weight:700;margin-bottom:6px;">Practice Tips</div>
            <ul style="margin:0;padding-left:18px;font-size:12px;color:#374151;line-height:1.55;">
              ${payload.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}
            </ul>
          </div>`
        : '';

    bodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px;">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
          <div style="font-size:11px;color:#64748b;">Reading Accuracy</div>
          <div style="font-size:22px;font-weight:700;color:#0f766e;">${a.accuracy}%</div>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
          <div style="font-size:11px;color:#64748b;">Reading Speed</div>
          <div style="font-size:22px;font-weight:700;">${hasValidCwpm ? `${a.cwpm} CWPM` : '—'}</div>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
          <div style="font-size:11px;color:#64748b;">Correct Words</div>
          <div style="font-size:22px;font-weight:700;color:#047755;">${a.correctWords}/${a.totalPassageWords}</div>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
          <div style="font-size:11px;color:#64748b;">Skip / Sub / Add</div>
          <div style="font-size:18px;font-weight:700;">${a.skippedWords} / ${a.substitutedWords} / ${a.additionalWords}</div>
        </div>
      </div>

      <div style="margin-top:16px;padding:14px;border:1px solid #E8EDF2;border-radius:12px;background:#F8FAFC;" dir="${dirAttr}">
        <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">
          Word-Level Passage Analysis (Green: Correct · Red: Skipped · Orange: Substituted · Blue: Additional)
        </div>
        <div>${tokensHtml}</div>
      </div>

      <div style="margin-top:14px;padding:12px 14px;border:1px solid #e5e7eb;border-radius:10px;" dir="${dirAttr}">
        <div style="font-size:13px;font-weight:700;margin-bottom:6px;">Words to Practise</div>
        <div>${difficultHtml}</div>
      </div>

      ${tipsHtml}
    `;
  } else if (payload.kind === 'history' && payload.historyRows) {
    const rowsHtml = payload.historyRows
      .map(
        (r) => `
      <tr>
        <td>${escapeHtml(r.studentName)}</td>
        <td>${escapeHtml(r.className)}</td>
        <td>${escapeHtml(r.languageName)}</td>
        <td>${escapeHtml(r.dateLabel)}</td>
        <td>${escapeHtml(r.passageTitle)}</td>
        <td style="text-align:right;font-weight:700;">${r.accuracy}%</td>
        <td style="text-align:right;">${r.cwpm}</td>
        <td style="text-align:right;">${escapeHtml(r.errorsLabel)}</td>
        <td>${escapeHtml(r.statusLabel)}</td>
      </tr>`
      )
      .join('');

    bodyHtml = `
      <table style="width:100%;border-collapse:collapse;margin-top:14px;font-size:12px;">
        <thead>
          <tr style="background:#f1f5f9;text-align:left;border-bottom:2px solid #cbd5e1;">
            <th style="padding:8px;">Student</th>
            <th style="padding:8px;">Class</th>
            <th style="padding:8px;">Language</th>
            <th style="padding:8px;">Date</th>
            <th style="padding:8px;">Passage</th>
            <th style="padding:8px;text-align:right;">Accuracy</th>
            <th style="padding:8px;text-align:right;">CWPM</th>
            <th style="padding:8px;text-align:right;">Skip/Sub/Add</th>
            <th style="padding:8px;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${titleSafe}</title>
  <style>
    body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color:#111827; background:#ffffff; margin:0; padding:24px; }
    .container { max-width:900px; margin:0 auto; }
    .toolbar { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; padding:10px 14px; background:#F8FAFC; border:1px solid #E8EDF2; border-radius:12px; }
    .print-btn { background:#0D9488; color:#fff; border:none; border-radius:8px; padding:8px 16px; font-weight:700; cursor:pointer; font-size:13px; }
    table td, table th { border-bottom:1px solid #E8EDF2; padding:7px 8px; }
    @media print {
      body { padding:0; }
      .toolbar { display:none !important; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="toolbar">
      <span style="font-size:13px;font-weight:600;color:#172033;">Read Saathi Printable Report — Ready for Print or Save as PDF</span>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    </div>
    <div style="border-bottom:2px solid #cbd5e1;padding-bottom:10px;display:flex;justify-content:space-between;align-items:flex-end;">
      <div>
        <div style="font-size:11px;font-weight:700;color:#0f766e;text-transform:uppercase;letter-spacing:.04em;">Read Saathi</div>
        <h1 style="margin:3px 0 0 0;font-size:20px;">${titleSafe}</h1>
        <div style="font-size:12px;color:#475569;margin-top:2px;">${subtitleSafe}</div>
      </div>
      <div style="font-size:11px;color:#64748b;">${printedSafe}</div>
    </div>
    ${bodyHtml}
    <p style="margin-top:20px;font-size:11px;color:#64748b;">
      Note: Read Saathi metrics provide classroom formative guidance and are not standardized clinical or diagnostic reading scores.
    </p>
  </div>
</body>
</html>`;
}

export function downloadPrintableHtml(filename: string, payload: PrintableReportPayload): void {
  const html = buildPrintableHtmlDocument(payload);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
