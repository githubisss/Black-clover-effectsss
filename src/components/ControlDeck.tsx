import {
  DetectedHand,
  ELEMENT_DEFINITIONS,
  ELEMENT_ORDER,
  ElementType,
  PhysicsConfig,
} from '../types/elements';
import { HandSignIcon } from './HandSignIcon';

interface ControlDeckProps {
  cameraActive: boolean;
  activeHands: DetectedHand[];
  sandboxElement: Exclude<ElementType, ElementType.NONE>;
  overrideElement: ElementType | null;
  config: PhysicsConfig;
  fps: number;
  modelReady: boolean;
  onSelectElement: (element: Exclude<ElementType, ElementType.NONE>) => void;
  onClearOverride: () => void;
  onUpdateConfig: (partial: Partial<PhysicsConfig>) => void;
}

export function ControlDeck({
  cameraActive,
  activeHands,
  sandboxElement,
  overrideElement,
  config,
  fps,
  modelReady,
  onSelectElement,
  onClearOverride,
  onUpdateConfig,
}: ControlDeckProps) {
  const detectedElements = new Set(activeHands.map((h) => h.element));

  return (
    <aside
      aria-label="Element Controls and Physics Deck"
      className="flex flex-col gap-6 rounded-xl border border-slate-800 bg-[#0E1424] p-5"
    >
      {/* Section 1: Hand Sign Lexicon */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Hand Sign Lexicon
          </h2>
          {cameraActive && overrideElement ? (
            <button
              type="button"
              onClick={onClearOverride}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Resume Auto-Detect
            </button>
          ) : (
            <span className="text-xs text-slate-400">
              {cameraActive ? 'Auto CV Detection' : 'Click to Preview'}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {ELEMENT_ORDER.map((el) => {
            const def = ELEMENT_DEFINITIONS[el];
            const isDetected = cameraActive && detectedElements.has(el);
            const isSelected = cameraActive
              ? overrideElement === el || isDetected
              : sandboxElement === el;

            return (
              <button
                key={el}
                type="button"
                onClick={() => onSelectElement(el)}
                className={`group flex w-full items-center gap-3.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer ${
                  isSelected
                    ? 'border-slate-600 bg-slate-800/75'
                    : 'border-slate-800/90 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-800/40'
                }`}
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#090D16]"
                  style={{
                    color: isSelected ? def.glowHex : '#94A3B8',
                    borderColor: isSelected ? `${def.accentHex}66` : undefined,
                  }}
                >
                  <HandSignIcon element={el} size={26} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-display text-sm font-semibold"
                      style={{ color: isSelected ? def.glowHex : '#F1F5F9' }}
                    >
                      {def.label}
                    </span>
                    <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                      {isDetected
                        ? 'Detected'
                        : overrideElement === el
                          ? 'Locked'
                          : def.signName}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {def.signSummary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-slate-800/90" />

      {/* Section 2: Particle Physics Sliders */}
      <div className="flex flex-col gap-4">
        <h2 className="font-display text-base font-semibold text-slate-100">
          Elemental Physics
        </h2>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Emission Intensity</span>
            <span className="font-mono tabular-nums text-slate-400">
              {Math.round(config.intensity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.05}
            value={config.intensity}
            onChange={(e) =>
              onUpdateConfig({ intensity: parseFloat(e.target.value) })
            }
            className="studio-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Turbulence & Spread</span>
            <span className="font-mono tabular-nums text-slate-400">
              {Math.round(config.turbulence * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.2}
            max={1.8}
            step={0.05}
            value={config.turbulence}
            onChange={(e) =>
              onUpdateConfig({ turbulence: parseFloat(e.target.value) })
            }
            className="studio-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Trail Persistence</span>
            <span className="font-mono tabular-nums text-slate-400">
              {Math.round(config.trailPersistence * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.25}
            max={0.95}
            step={0.05}
            value={config.trailPersistence}
            onChange={(e) =>
              onUpdateConfig({ trailPersistence: parseFloat(e.target.value) })
            }
            className="studio-slider w-full"
          />
        </label>

        {/* Toggles */}
        <div className="mt-1 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={config.showSkeleton}
            onClick={() =>
              onUpdateConfig({ showSkeleton: !config.showSkeleton })
            }
            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer ${
              config.showSkeleton
                ? 'border-sky-500/50 bg-sky-500/10 text-sky-200'
                : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Hand Skeleton</span>
            <span className="font-mono text-[11px]">
              {config.showSkeleton ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={config.mirrorVideo}
            onClick={() =>
              onUpdateConfig({ mirrorVideo: !config.mirrorVideo })
            }
            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer ${
              config.mirrorVideo
                ? 'border-sky-500/50 bg-sky-500/10 text-sky-200'
                : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Mirror View</span>
            <span className="font-mono text-[11px]">
              {config.mirrorVideo ? 'On' : 'Off'}
            </span>
          </button>
        </div>
      </div>

      <hr className="border-slate-800/90" />

      {/* Section 3: Real-time Vision Readout */}
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div>
          <span className="block text-slate-400">Vision Model</span>
          <span className="mt-0.5 block font-mono font-medium text-slate-200">
            {modelReady ? 'Loaded' : 'Loading'}
          </span>
        </div>
        <div>
          <span className="block text-slate-400">Hands Tracked</span>
          <span className="mt-0.5 block font-mono font-medium tabular-nums text-slate-200">
            {cameraActive ? activeHands.length : 0} / 2
          </span>
        </div>
        <div>
          <span className="block text-slate-400">Render Rate</span>
          <span className="mt-0.5 block font-mono font-medium tabular-nums text-slate-200">
            {fps} FPS
          </span>
        </div>
      </div>
    </aside>
  );
}
