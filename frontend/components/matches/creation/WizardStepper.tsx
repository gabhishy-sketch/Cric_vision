import { Check } from 'lucide-react';

export const STEPS = [
  { n: 1, label: 'Team A',     short: 'Team A' },
  { n: 2, label: 'Team A XI', short: 'A Squad' },
  { n: 3, label: 'Team B',     short: 'Team B' },
  { n: 4, label: 'Team B XI', short: 'B Squad' },
  { n: 5, label: 'Match Setup', short: 'Setup' },
  { n: 6, label: 'Confirm',    short: 'Confirm' },
  { n: 7, label: 'Done!',      short: 'Done' },
];

export function WizardStepper({ step }: { step: number }) {
  return (
    <div className="flex items-center justify-between mb-8 overflow-x-auto pb-2">
      {STEPS.map((s, i) => (
        <div key={s.n} className="flex items-center">
          <div className="flex flex-col items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
              step > s.n  ? 'bg-brand-500 text-white' :
              step === s.n ? 'bg-brand-500 text-white ring-4 ring-brand-500/30' :
              'bg-dark-muted border border-dark-border text-gray-500'
            }`}>
              {step > s.n ? <Check className="w-4 h-4" /> : s.n}
            </div>
            <span className={`hidden sm:block text-xs mt-1 font-medium ${step === s.n ? 'text-brand-400' : 'text-gray-600'}`}>
              {s.short}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`h-0.5 w-8 sm:w-12 mx-1 transition-all duration-300 ${step > s.n ? 'bg-brand-500' : 'bg-dark-border'}`} />
          )}
        </div>
      ))}
    </div>
  );
}
