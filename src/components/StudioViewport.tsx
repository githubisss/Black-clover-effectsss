import React, { useRef } from 'react';
import { Camera, CameraOff, Download, RotateCcw } from 'lucide-react';
import {
  DetectedHand,
  ELEMENT_DEFINITIONS,
  ElementType,
  PhysicsConfig,
} from '../types/elements';

interface StudioViewportProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  cameraActive: boolean;
  cameraLoading: boolean;
  cameraError: string | null;
  modelReady: boolean;
  modelError: string | null;
  activeHands: DetectedHand[];
  clonesActive: boolean;
  characterActive: boolean;
  sandboxElement: Exclude<ElementType, ElementType.NONE>;
  config: PhysicsConfig;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onCaptureSnapshot: () => void;
  onResetParticles: () => void;
  onPointerMoveSandbox: (normX: number, normY: number, isActive: boolean) => void;
}

export function StudioViewport({
  videoRef,
  canvasRef,
  cameraActive,
  cameraLoading,
  cameraError,
  modelReady,
  modelError,
  activeHands,
  clonesActive,
  characterActive,
  sandboxElement,
  config,
  onStartCamera,
  onStopCamera,
  onCaptureSnapshot,
  onResetParticles,
  onPointerMoveSandbox,
}: StudioViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cameraActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const normY = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);
    onPointerMoveSandbox(normX, normY, true);
  };

  const handlePointerLeave = () => {
    if (cameraActive) return;
    onPointerMoveSandbox(0.5, 0.5, false);
  };

  const primaryHand = activeHands[0];
  const primaryDef =
    primaryHand && primaryHand.element !== ElementType.NONE
      ? ELEMENT_DEFINITIONS[primaryHand.element]
      : !cameraActive
        ? ELEMENT_DEFINITIONS[sandboxElement]
        : null;

  return (
    <section
      aria-label="Live Computer Vision Stage"
      className="flex flex-col gap-3"
    >
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative w-full aspect-[16/10] min-h-[420px] max-h-[720px] overflow-hidden rounded-xl border border-slate-800 bg-[#070B14] select-none touch-none"
      >
        {/* Subtle calibration grid visible in standby/sandbox mode */}
        {!cameraActive && (
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
        )}

        {/* Webcam Video Stream */}
        <video
          ref={videoRef}
          playsInline
          muted
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${config.mirrorVideo ? '-scale-x-100' : ''}`}
        />

        {/* Real-time Elemental VFX + Hand Skeleton Canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none"
        />

        {/* Standby / Camera Activation Overlay */}
        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
            <div className="pointer-events-auto max-w-md rounded-xl border border-slate-800/90 bg-[#0D1322]/90 px-7 py-6 backdrop-blur-md">
              <p className="text-xs font-medium tracking-wide text-sky-400">
                Computer Vision Ready · Cursor Sandbox Active
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-50 [text-wrap:balance]">
                Summon Elements with Hand Signs
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Start your camera to track up to two hands in real time, or move your cursor across this canvas to preview{' '}
                <span className="font-medium text-slate-100">
                  {ELEMENT_DEFINITIONS[sandboxElement].label}
                </span>{' '}
                physics.
              </p>

              {cameraError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/50 px-3.5 py-2.5 text-left text-xs text-rose-200"
                >
                  {cameraError}
                </div>
              )}

              {modelError && (
                <div
                  role="alert"
                  className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/50 px-3.5 py-2.5 text-left text-xs text-amber-200"
                >
                  {modelError}
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onStartCamera}
                  disabled={cameraLoading}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  {cameraLoading
                    ? 'Starting Camera...'
                    : modelReady
                      ? 'Start Camera'
                      : 'Loading Vision Model...'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Measured Contrast Scrim for Active Gesture Readout & Viewport Actions */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-5 pb-4 pt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            {/* Active Element Readout (Zero-Pill Unboxed Metadata) */}
            <div>
              {cameraActive ? (
                characterActive ? (
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 text-xs text-purple-300 font-mono tabular-nums">
                      <span>Infinite Void · Face Tracked</span>
                      <span aria-hidden="true">·</span>
                      <span>Character Mode</span>
                    </div>
                    <span className="font-display text-2xl font-semibold tracking-tight text-purple-300">
                      Gojo Satoru
                    </span>
                  </div>
                ) : clonesActive ? (
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 text-xs text-slate-300 font-mono tabular-nums">
                      <span>Cross Seal Jutsu</span>
                      <span aria-hidden="true">·</span>
                      <span>3 Clones Active</span>
                    </div>
                    <span className="font-display text-2xl font-semibold tracking-tight text-slate-50">
                      Shadow Clone Jutsu
                    </span>
                  </div>
                ) : activeHands.length > 0 && primaryDef ? (
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 text-xs text-slate-300 font-mono tabular-nums">
                      <span>{activeHands.length === 2 ? 'Dual-Hand Tracking' : `${primaryHand.handedness} Hand`}</span>
                      <span aria-hidden="true">·</span>
                      <span>{primaryHand.gestureName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{Math.round(primaryHand.confidence * 100)}%</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="font-display text-2xl font-semibold tracking-tight"
                        style={{ color: primaryDef.glowHex }}
                      >
                        {primaryDef.label}
                      </span>
                      {activeHands[1] && activeHands[1].element !== ElementType.NONE && (
                        <>
                          <span className="text-slate-500" aria-hidden="true">+</span>
                          <span
                            className="font-display text-xl font-semibold tracking-tight"
                            style={{
                              color: ELEMENT_DEFINITIONS[activeHands[1].element].glowHex,
                            }}
                          >
                            {ELEMENT_DEFINITIONS[activeHands[1].element].label}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-slate-400">
                      Show an open palm, peace sign, horns, or cross seal
                    </span>
                    <span className="font-display text-lg font-medium text-slate-200">
                      Waiting for hand sign
                    </span>
                  </div>
                )
              ) : (
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-slate-400">
                    Cursor Sandbox · Move pointer inside stage
                  </span>
                  <span
                    className="font-display text-lg font-semibold"
                    style={{ color: ELEMENT_DEFINITIONS[sandboxElement].glowHex }}
                  >
                    {ELEMENT_DEFINITIONS[sandboxElement].label} Preview
                  </span>
                </div>
              )}
            </div>

            {/* Viewport Action Buttons */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={onResetParticles}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/85 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-sm transition-colors hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
              <button
                type="button"
                onClick={onCaptureSnapshot}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/85 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-sm transition-colors hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Capture Frame
              </button>
              {cameraActive && (
                <button
                  type="button"
                  onClick={onStopCamera}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/80 px-3 py-2 text-xs font-medium text-rose-200 backdrop-blur-sm transition-colors hover:bg-rose-900/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Stop Camera
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
