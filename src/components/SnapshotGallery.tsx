import { Download, Trash2 } from 'lucide-react';
import { ELEMENT_DEFINITIONS, ElementType, SnapshotItem } from '../types/elements';

interface SnapshotGalleryProps {
  snapshots: SnapshotItem[];
  onDeleteSnapshot: (id: string) => void;
  onBackToStudio: () => void;
}

export function SnapshotGallery({
  snapshots,
  onDeleteSnapshot,
  onBackToStudio,
}: SnapshotGalleryProps) {
  return (
    <section aria-label="Captured Frames" className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl [text-wrap:balance]">
            Captured Frames
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Frames captured during your current session are stored locally in memory for instant PNG download.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToStudio}
          className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Back to Live Studio
        </button>
      </div>

      {snapshots.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0E1424] px-6 py-16 text-center">
          <p className="font-display text-lg font-medium text-slate-200">
            No frames captured yet
          </p>
          <p className="mt-1.5 text-sm text-slate-400">
            Click Capture Frame inside the studio stage while summoning Fire, Water, or Lightning to save a still.
          </p>
          <button
            type="button"
            onClick={onBackToStudio}
            className="mt-5 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
          >
            Go to Studio
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {snapshots.map((snap) => {
            const label =
              snap.element !== ElementType.NONE
                ? ELEMENT_DEFINITIONS[snap.element].label
                : 'Elemental Frame';
            return (
              <article
                key={snap.id}
                className="overflow-hidden rounded-xl border border-slate-800 bg-[#0E1424]"
              >
                <div className="aspect-[16/10] w-full bg-[#070B14]">
                  <img
                    src={snap.dataUrl}
                    alt={`${label} captured frame`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-slate-100">
                      {label}
                    </p>
                    <p className="text-xs font-mono text-slate-400">
                      {snap.capturedAt}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={snap.dataUrl}
                      download={`kinesis-${snap.element}-${snap.id}.png`}
                      aria-label={`Download ${label} snapshot`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label={`Delete ${label} snapshot`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
