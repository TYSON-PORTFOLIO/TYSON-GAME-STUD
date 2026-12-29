import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { ADMIN_MODULE_DOCS } from '../data/adminModuleDocs';

export function AdminHelpDrawer({ moduleKey }: { moduleKey: string }) {
  const [open, setOpen] = useState(false);
  const doc = ADMIN_MODULE_DOCS[moduleKey];
  if (!doc) return null;

  return (
    <div className="rounded-2xl border border-sky-500/30 bg-sky-500/5 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-sky-500/10 transition"
      >
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <span className="text-xs font-bold text-white">How This System Works: {doc.title}</span>
            <span className="text-[11px] text-slate-400 block sm:inline sm:ml-2">
              16-point operational guide, permissions, security warnings & verification steps
            </span>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-sky-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-sky-400 shrink-0" />
        )}
      </button>

      {open && (
        <div className="p-5 border-t border-sky-500/20 bg-slate-950/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
          <div className="space-y-2.5">
            <div><strong className="text-sky-300">1. What it is:</strong> <span className="text-slate-300">{doc.whatItIs}</span></div>
            <div><strong className="text-sky-300">2. Why it exists:</strong> <span className="text-slate-300">{doc.whyItExists}</span></div>
            <div><strong className="text-sky-300">3. What it manages:</strong> <span className="text-slate-300">{doc.whatItManages}</span></div>
            <div><strong className="text-sky-300">4. What owner can manage:</strong> <span className="text-slate-300">{doc.whatOwnerCanManage}</span></div>
            <div><strong className="text-sky-300">5. What owner should manage:</strong> <span className="text-slate-300">{doc.whatOwnerShouldManage}</span></div>
            <div><strong className="text-rose-300">6. Do not change without auth:</strong> <span className="text-slate-300">{doc.mustNotChangeWithoutAuth}</span></div>
            <div><strong className="text-sky-300">7. How to use it:</strong> <span className="text-slate-300">{doc.howToUse}</span></div>
            <div>
              <strong className="text-sky-300">8. Step-by-step instructions:</strong>
              <ol className="list-decimal list-inside text-slate-300 mt-1 space-y-0.5">
                {doc.steps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            </div>
          </div>

          <div className="space-y-2.5">
            <div><strong className="text-emerald-300">9. Available actions:</strong> <span className="text-slate-300">{doc.availableActions.join(', ')}</span></div>
            <div><strong className="text-emerald-300">10. Required permissions:</strong> <span className="font-mono text-amber-300">{doc.requiredPermissions.join(', ')}</span></div>
            <div><strong className="text-emerald-300">11. Related systems:</strong> <span className="text-slate-300">{doc.relatedSystems.join(', ')}</span></div>
            <div><strong className="text-amber-300">12. Possible errors:</strong> <span className="text-slate-300">{doc.possibleErrors}</span></div>
            <div><strong className="text-amber-300">13. Error resolution:</strong> <span className="text-slate-300">{doc.errorResolution}</span></div>
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <div><strong>14. Security warning:</strong> {doc.securityWarnings}</div>
            </div>
            <div><strong className="text-sky-300">15. Effect on website:</strong> <span className="text-slate-300">{doc.effectOnWebsite}</span></div>
            <div><strong className="text-emerald-300">16. How to verify a change:</strong> <span className="text-slate-300">{doc.howToVerify}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
