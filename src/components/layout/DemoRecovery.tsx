'use client';

import { useState } from 'react';
import { getDemoBackup, restartDemo } from '@/lib/demo-persistence';

export function DemoRecovery({ message }: { message: string }) {
  const [feedback, setFeedback] = useState('');
  function downloadBackup() {
    try {
      const raw = getDemoBackup();
      if (raw === null) { setFeedback('No saved demo file is available. Allow browser storage, then try again.'); return; }
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'organice-demo-recovery.json'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback('Your saved demo was downloaded without changing it.');
    } catch { setFeedback('The saved demo could not be accessed. Check your browser storage settings.'); }
  }
  function restart() {
    const result = restartDemo();
    if (result.success) window.location.reload(); else setFeedback(result.message);
  }
  return <section aria-labelledby="demo-recovery-heading" className="mx-auto max-w-xl px-6 py-12 space-y-4">
    <h1 id="demo-recovery-heading" className="text-2xl font-bold text-slate-900">Restore your demo workspace</h1>
    <p className="text-sm text-slate-700">{message}</p>
    <div className="flex flex-wrap gap-3"><button type="button" onClick={downloadBackup} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">Download saved demo</button><button type="button" onClick={restart} className="min-h-11 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white">Start a fresh demo</button></div>
    <p className="text-sm text-slate-500">Restarting also keeps a recovery copy in this browser when storage is available.</p>
    <p role="status" className="text-sm text-slate-700">{feedback}</p>
  </section>;
}
