import {
  ELEMENT_DEFINITIONS,
  ELEMENT_ORDER,
  ElementType,
} from '../types/elements';
import { HandSignIcon } from './HandSignIcon';

interface GestureGuideSectionProps {
  onTryElement: (element: Exclude<ElementType, ElementType.NONE>) => void;
}

export function GestureGuideSection({ onTryElement }: GestureGuideSectionProps) {
  return (
    <section aria-label="Hand Sign Gesture Reference" className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl [text-wrap:balance]">
            Elemental Hand Sign Reference
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
            Position one or both hands clearly in frame. The vision classifier measures finger extension ratios relative to your palm so gestures trigger reliably at any distance.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ELEMENT_ORDER.map((el) => {
          const def = ELEMENT_DEFINITIONS[el];
          return (
            <article
              key={el}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0E1424] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-800 bg-[#090D16]"
                    style={{
                      color: def.glowHex,
                      borderColor: `${def.accentHex}55`,
                    }}
                  >
                    <HandSignIcon element={el} size={32} />
                  </div>
                  <span className="text-xs font-medium text-slate-400">
                    {def.signName}
                  </span>
                </div>

                <h2
                  className="mt-4 font-display text-xl font-semibold"
                  style={{ color: def.glowHex }}
                >
                  {def.label}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {def.poseInstructions}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                <span className="text-xs text-slate-400">{def.signSummary}</span>
                <button
                  type="button"
                  onClick={() => onTryElement(el)}
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Preview in Studio
                </button>
              </div>
            </article>
          );
        })}

        {/* Dual-Hand Synergy Card */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0E1424] p-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-indigo-500/40 bg-[#090D16] text-indigo-300">
                <span className="font-mono text-sm font-semibold">2x</span>
              </div>
              <span className="text-xs font-medium text-slate-400">
                Both Hands
              </span>
            </div>

            <h2 className="mt-4 font-display text-xl font-semibold text-indigo-300">
              Dual-Hand Plasma Bridge
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Hold up both hands simultaneously to combine any two elements on screen. Pairing Lightning on one hand with any sign on the other arcs high-voltage plasma between your palms.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between">
            <span className="text-xs text-slate-400">Up to 2 hands tracked</span>
            <button
              type="button"
              onClick={() => onTryElement(ElementType.LIGHTNING)}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Studio
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
