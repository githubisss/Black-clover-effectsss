import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FaceDetector,
  FilesetResolver,
  HandLandmarker,
  ImageSegmenter,
} from '@mediapipe/tasks-vision';
import { ControlDeck } from './components/ControlDeck';
import { GestureGuideSection } from './components/GestureGuideModal';
import { SnapshotGallery } from './components/SnapshotGallery';
import { StudioViewport } from './components/StudioViewport';
import { GestureTracker } from './cv/gestureClassifier';
import {
  DetectedHand,
  ElementType,
  LandmarkPoint,
  PhysicsConfig,
  SnapshotItem,
} from './types/elements';
import { CharacterRenderer, FaceAnchor } from './vfx/characterRenderer';
import { CloneRenderer } from './vfx/cloneRenderer';
import { ElementalEngine } from './vfx/elementalEngine';

type ActiveTab = 'studio' | 'guide' | 'captures';

function mapCoverCoordinates(
  nx: number,
  ny: number,
  videoW: number,
  videoH: number,
  canvasW: number,
  canvasH: number
): { x: number; y: number } {
  if (!videoW || !videoH || !canvasW || !canvasH) {
    return { x: nx, y: ny };
  }
  const videoAspect = videoW / videoH;
  const canvasAspect = canvasW / canvasH;

  if (videoAspect > canvasAspect) {
    const drawW = canvasH * videoAspect;
    const offsetX = (canvasW - drawW) / 2;
    return {
      x: (nx * drawW + offsetX) / canvasW,
      y: ny,
    };
  }
  const drawH = canvasW / videoAspect;
  const offsetY = (canvasH - drawH) / 2;
  return {
    x: nx,
    y: (ny * drawH + offsetY) / canvasH,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelReady, setModelReady] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const [sandboxElement, setSandboxElement] = useState<
    Exclude<ElementType, ElementType.NONE>
  >(ElementType.FIRE);
  const [overrideElement, setOverrideElement] = useState<ElementType | null>(null);
  const [activeHands, setActiveHands] = useState<DetectedHand[]>([]);
  const [clonesActive, setClonesActive] = useState(false);
  const [characterActive, setCharacterActive] = useState(false);
  const [fps, setFps] = useState(60);
  const [snapshots, setSnapshots] = useState<SnapshotItem[]>([]);

  const [config, setConfig] = useState<PhysicsConfig>({
    intensity: 1.25,
    turbulence: 0.95,
    trailPersistence: 0.8,
    showSkeleton: true,
    mirrorVideo: true,
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const segmenterRef = useRef<ImageSegmenter | null>(null);
  const faceDetectorRef = useRef<FaceDetector | null>(null);
  const personMaskIndexRef = useRef(0);
  const trackerRef = useRef(new GestureTracker());
  const engineRef = useRef(new ElementalEngine());
  const cloneRendererRef = useRef(new CloneRenderer());
  const characterRendererRef = useRef(new CharacterRenderer());
  const cloneUntilRef = useRef(0);
  const characterUntilRef = useRef(0);
  const dispelStreakRef = useRef(0);
  const charDispelStreakRef = useRef(0);
  const faceAnchorRef = useRef<FaceAnchor | null>(null);

  // Mutable refs for animation loop without re-binding RAF
  const configRef = useRef(config);
  configRef.current = config;
  const cameraActiveRef = useRef(cameraActive);
  cameraActiveRef.current = cameraActive;
  const sandboxElementRef = useRef(sandboxElement);
  sandboxElementRef.current = sandboxElement;
  const overrideElementRef = useRef(overrideElement);
  overrideElementRef.current = overrideElement;

  const pointerSandboxRef = useRef({
    active: false,
    x: 0.5,
    y: 0.55,
    prevX: 0.5,
    prevY: 0.55,
  });

  // Load MediaPipe HandLandmarker model locally from /public/mediapipe/
  useEffect(() => {
    let cancelled = false;

    async function initVisionModel() {
      try {
        const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        let landmarker: HandLandmarker;
        try {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: '/mediapipe/hand_landmarker.task',
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.55,
            minTrackingConfidence: 0.5,
          });
        } catch {
          // Graceful fallback to CPU delegate if WebGL delegate fails
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: '/mediapipe/hand_landmarker.task',
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.55,
            minTrackingConfidence: 0.5,
          });
        }

        if (!cancelled) {
          landmarkerRef.current = landmarker;
          setModelReady(true);
        } else {
          landmarker.close();
        }

        // Load Selfie Segmenter asynchronously for real-person Shadow Clone Jutsu
        try {
          const segmenter = await ImageSegmenter.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: '/mediapipe/selfie_segmenter.tflite',
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            outputConfidenceMasks: true,
            outputCategoryMask: false,
          });
          if (!cancelled) {
            const labels = segmenter.getLabels();
            const personIdx = labels.findIndex((l) =>
              l.toLowerCase().includes('person')
            );
            personMaskIndexRef.current =
              personIdx >= 0 ? personIdx : Math.max(0, labels.length - 1);
            segmenterRef.current = segmenter;
          } else {
            segmenter.close();
          }
        } catch {
          // Vignette fallback remains active if segmenter fails to initialize
        }

        // Load BlazeFace FaceDetector for live Character Transform head/eye tracking
        try {
          const faceDetector = await FaceDetector.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: '/mediapipe/blaze_face_short_range.tflite',
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            minDetectionConfidence: 0.5,
          });
          if (!cancelled) {
            faceDetectorRef.current = faceDetector;
          } else {
            faceDetector.close();
          }
        } catch {
          // Graceful center fallback if face detector fails
        }
      } catch (err) {
        if (!cancelled) {
          setModelError(
            err instanceof Error
              ? `Vision model error: ${err.message}`
              : 'Unable to initialize hand landmark model.'
          );
        }
      }
    }

    initVisionModel();

    return () => {
      cancelled = true;
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
      if (segmenterRef.current) {
        segmenterRef.current.close();
        segmenterRef.current = null;
      }
      if (faceDetectorRef.current) {
        faceDetectorRef.current.close();
        faceDetectorRef.current = null;
      }
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    trackerRef.current.reset();
    cloneRendererRef.current.clear();
    characterRendererRef.current.clear();
    cloneUntilRef.current = 0;
    characterUntilRef.current = 0;
    faceAnchorRef.current = null;
    setClonesActive(false);
    setCharacterActive(false);
    setCameraActive(false);
    setActiveHands([]);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setCameraLoading(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Webcam access is not available in this browser context.'
        );
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      trackerRef.current.reset();
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings, or continue testing elements in Cursor Sandbox mode.'
            : err.message
          : 'Could not start camera stream.';
      setCameraError(msg);
      stopCamera();
    } finally {
      setCameraLoading(false);
    }
  }, [stopCamera]);

  // Cleanup stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  // Main real-time CV + Particle Physics Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastVideoTime = -1;
    let frameCounter = 0;
    let fpsTimer = performance.now();
    let lastUiSync = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);

      const dt = (now - lastTime) / 1000;
      lastTime = now;

      frameCounter++;
      if (now - fpsTimer >= 500) {
        setFps(Math.round((frameCounter * 1000) / (now - fpsTimer)));
        frameCounter = 0;
        fpsTimer = now;
      }

      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas) return;

      // Sync canvas backing size to layout box
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width));
      const targetH = Math.max(1, Math.round(rect.height));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let handsForFrame: DetectedHand[] = [];
      const curConfig = configRef.current;
      let isNewVideoFrame = false;

      if (cameraActiveRef.current && video && video.readyState >= 2) {
        if (landmarkerRef.current && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          isNewVideoFrame = true;
          const result = landmarkerRef.current.detectForVideo(video, now);

          const rawHands = (result.landmarks ?? []) as LandmarkPoint[][];
          const rawHandedness = (result.handednesses ?? []) as {
            categoryName?: string;
          }[][];

          const processed = trackerRef.current.processHands(
            rawHands,
            rawHandedness,
            curConfig.mirrorVideo,
            overrideElementRef.current
          );

          // Align normalized coordinates with CSS object-cover video projection
          handsForFrame = processed.map((h) => {
            const palm = mapCoverCoordinates(
              h.palmCenter.x,
              h.palmCenter.y,
              video.videoWidth,
              video.videoHeight,
              canvas.width,
              canvas.height
            );
            const fingertips = h.fingertips.map((ft) =>
              mapCoverCoordinates(
                ft.x,
                ft.y,
                video.videoWidth,
                video.videoHeight,
                canvas.width,
                canvas.height
              )
            );
            const landmarks = h.landmarks.map((lm) => {
              const mapped = mapCoverCoordinates(
                lm.x,
                lm.y,
                video.videoWidth,
                video.videoHeight,
                canvas.width,
                canvas.height
              );
              return { x: mapped.x, y: mapped.y, z: lm.z };
            });

            return {
              ...h,
              palmCenter: palm,
              fingertips,
              landmarks,
            };
          });

          // Activate 6.5s Shadow Clone duration when Cross Seal is detected
          const hasCloneSeal = handsForFrame.some(
            (h) => h.element === ElementType.CLONE
          );
          if (hasCloneSeal || overrideElementRef.current === ElementType.CLONE) {
            cloneUntilRef.current = now + 6500;
            dispelStreakRef.current = 0;
          } else if (now < cloneUntilRef.current && handsForFrame.length > 0) {
            // Allow deliberate other element signs (Fire/Water/Lightning/Wind/Earth) to dispel clones
            const deliberateOther = handsForFrame.some(
              (h) =>
                h.element !== ElementType.NONE &&
                h.element !== ElementType.CLONE &&
                h.confidence >= 0.88
            );
            if (deliberateOther) {
              dispelStreakRef.current++;
              if (dispelStreakRef.current >= 5) {
                cloneUntilRef.current = 0;
                cloneRendererRef.current.triggerSmokeBurst(
                  canvas.width,
                  canvas.height
                );
                dispelStreakRef.current = 0;
              }
            } else {
              dispelStreakRef.current = 0;
            }
          }

          // Activate 15s Character Transform when Palms-to-Expand is detected
          const hasCharTransform = handsForFrame.some(
            (h) => h.element === ElementType.CHARACTER
          );
          if (
            hasCharTransform ||
            overrideElementRef.current === ElementType.CHARACTER
          ) {
            characterUntilRef.current = now + 15000;
            cloneUntilRef.current = 0;
            charDispelStreakRef.current = 0;
            if (hasCharTransform) {
              characterRendererRef.current.triggerExpansionBurst(
                canvas.width,
                canvas.height
              );
            }
          } else if (now < characterUntilRef.current && handsForFrame.length > 0) {
            const deliberateOther = handsForFrame.some(
              (h) =>
                h.element !== ElementType.NONE &&
                h.element !== ElementType.CHARACTER &&
                h.confidence >= 0.9
            );
            if (deliberateOther) {
              charDispelStreakRef.current++;
              if (charDispelStreakRef.current >= 6) {
                characterUntilRef.current = 0;
                charDispelStreakRef.current = 0;
              }
            } else {
              charDispelStreakRef.current = 0;
            }
          }

          if (now - lastUiSync > 90) {
            lastUiSync = now;
            setActiveHands(handsForFrame);
          }
        } else {
          // Keep existing hand positions between duplicate video frames
          handsForFrame = activeHandsRef.current;
        }
      } else if (!cameraActiveRef.current && pointerSandboxRef.current.active) {
        // Cursor Sandbox Emitter when camera is off
        const p = pointerSandboxRef.current;
        const vx = p.x - p.prevX;
        const vy = p.y - p.prevY;
        p.prevX = p.x;
        p.prevY = p.y;

        const el = sandboxElementRef.current;
        handsForFrame = [
          {
            handIndex: 0,
            handedness: 'Right',
            element: el,
            gestureName: 'Cursor Preview',
            confidence: 1,
            palmCenter: { x: p.x, y: p.y },
            fingertips: [
              { x: p.x - 0.04, y: p.y - 0.04 },
              { x: p.x - 0.02, y: p.y - 0.08 },
              { x: p.x, y: p.y - 0.09 },
              { x: p.x + 0.025, y: p.y - 0.08 },
              { x: p.x + 0.045, y: p.y - 0.05 },
            ],
            landmarks: [],
            fingerStates: {
              thumb: true,
              index: true,
              middle: el === ElementType.WATER || el === ElementType.FIRE || el === ElementType.WIND,
              ring: el === ElementType.FIRE || el === ElementType.WIND,
              pinky: el === ElementType.FIRE || el === ElementType.LIGHTNING,
            },
            velocity: { x: vx, y: vy },
          },
        ];
      }

      const isCharActiveNow = cameraActiveRef.current
        ? now < characterUntilRef.current ||
          overrideElementRef.current === ElementType.CHARACTER
        : sandboxElementRef.current === ElementType.CHARACTER;

      const isCloneActiveNow =
        !isCharActiveNow &&
        (cameraActiveRef.current
          ? now < cloneUntilRef.current ||
            overrideElementRef.current === ElementType.CLONE
          : sandboxElementRef.current === ElementType.CLONE);

      if (
        now - lastUiSync > 90 ||
        isCloneActiveNow !== clonesActiveRef.current ||
        isCharActiveNow !== characterActiveRef.current
      ) {
        clonesActiveRef.current = isCloneActiveNow;
        characterActiveRef.current = isCharActiveNow;
        setClonesActive(isCloneActiveNow);
        setCharacterActive(isCharActiveNow);
      }

      if (
        isCloneActiveNow &&
        cameraActiveRef.current &&
        isNewVideoFrame &&
        video
      ) {
        cloneRendererRef.current.updateMaskFromVideo(
          segmenterRef.current,
          video,
          now,
          canvas.width,
          canvas.height,
          curConfig.mirrorVideo,
          personMaskIndexRef.current
        );
      }

      // Track live face position & roll tilt when transformed into Gojo
      if (
        isCharActiveNow &&
        cameraActiveRef.current &&
        isNewVideoFrame &&
        video &&
        faceDetectorRef.current
      ) {
        const faceRes = faceDetectorRef.current.detectForVideo(video, now);
        const det = faceRes.detections?.[0];
        if (det && det.keypoints && det.keypoints.length >= 2) {
          const kp0 = det.keypoints[0];
          const kp1 = det.keypoints[1];
          const rawX0 = curConfig.mirrorVideo ? 1 - kp0.x : kp0.x;
          const rawX1 = curConfig.mirrorVideo ? 1 - kp1.x : kp1.x;
          const mapped0 = mapCoverCoordinates(
            rawX0,
            kp0.y,
            video.videoWidth,
            video.videoHeight,
            canvas.width,
            canvas.height
          );
          const mapped1 = mapCoverCoordinates(
            rawX1,
            kp1.y,
            video.videoWidth,
            video.videoHeight,
            canvas.width,
            canvas.height
          );
          const leftEye = mapped0.x < mapped1.x ? mapped0 : mapped1;
          const rightEye = mapped0.x < mapped1.x ? mapped1 : mapped0;
          const eyeMidX = (leftEye.x + rightEye.x) * 0.5;
          const eyeMidY = (leftEye.y + rightEye.y) * 0.5;
          const rollAngle = Math.atan2(
            rightEye.y - leftEye.y,
            rightEye.x - leftEye.x
          );
          const boxW = det.boundingBox
            ? det.boundingBox.width / Math.max(video.videoWidth, 1)
            : Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y) * 2.4;

          faceAnchorRef.current = {
            eyeMidX,
            eyeMidY,
            faceWidthNorm: Math.max(0.14, Math.min(boxW, 0.6)),
            rollAngle,
          };
        }
      } else if (!cameraActiveRef.current && isCharActiveNow) {
        faceAnchorRef.current = {
          eyeMidX: 0.5,
          eyeMidY: 0.45,
          faceWidthNorm: 0.24,
          rollAngle: 0,
        };
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const sealCenter =
        handsForFrame.length >= 2
          ? {
              x:
                (handsForFrame[0].palmCenter.x +
                  handsForFrame[1].palmCenter.x) *
                0.5,
              y:
                (handsForFrame[0].palmCenter.y +
                  handsForFrame[1].palmCenter.y) *
                0.5,
            }
          : handsForFrame[0]?.palmCenter;

      cloneRendererRef.current.renderClonesAndSmoke(
        ctx,
        canvas.width,
        canvas.height,
        dt,
        isCloneActiveNow,
        cameraActiveRef.current,
        video,
        curConfig.mirrorVideo,
        sealCenter
      );

      characterRendererRef.current.renderCharacter(
        ctx,
        canvas.width,
        canvas.height,
        dt,
        isCharActiveNow,
        faceAnchorRef.current
      );

      activeHandsRef.current = handsForFrame;
      engineRef.current.updateAndRender(
        ctx,
        canvas.width,
        canvas.height,
        handsForFrame,
        curConfig,
        dt,
        true
      );
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const activeHandsRef = useRef<DetectedHand[]>([]);
  const clonesActiveRef = useRef(false);
  const characterActiveRef = useRef(false);

  const handleSelectElement = (el: Exclude<ElementType, ElementType.NONE>) => {
    setSandboxElement(el);
    if (cameraActive) {
      setOverrideElement((prev) => {
        const next = prev === el ? null : el;
        if (next === ElementType.CLONE) {
          cloneUntilRef.current = performance.now() + 6500;
          characterUntilRef.current = 0;
        } else if (next === ElementType.CHARACTER) {
          characterUntilRef.current = performance.now() + 15000;
          cloneUntilRef.current = 0;
        } else {
          if (prev === ElementType.CLONE) cloneUntilRef.current = 0;
          if (prev === ElementType.CHARACTER) characterUntilRef.current = 0;
        }
        return next;
      });
    }
  };

  const handlePointerMoveSandbox = (
    normX: number,
    normY: number,
    isActive: boolean
  ) => {
    pointerSandboxRef.current.active = isActive;
    pointerSandboxRef.current.x = normX;
    pointerSandboxRef.current.y = normY;
  };

  const handleCaptureSnapshot = () => {
    const vfxCanvas = canvasRef.current;
    const video = videoRef.current;
    if (!vfxCanvas) return;

    const out = document.createElement('canvas');
    out.width = vfxCanvas.width;
    out.height = vfxCanvas.height;
    const octx = out.getContext('2d');
    if (!octx) return;

    octx.fillStyle = '#070B14';
    octx.fillRect(0, 0, out.width, out.height);

    if (cameraActive && video && video.readyState >= 2) {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const cw = out.width;
      const ch = out.height;
      const videoAspect = vw / vh;
      const canvasAspect = cw / ch;

      let dw = cw;
      let dh = ch;
      let dx = 0;
      let dy = 0;
      if (videoAspect > canvasAspect) {
        dw = ch * videoAspect;
        dx = (cw - dw) / 2;
      } else {
        dh = cw / videoAspect;
        dy = (ch - dh) / 2;
      }

      octx.save();
      if (config.mirrorVideo) {
        octx.translate(cw, 0);
        octx.scale(-1, 1);
      }
      octx.drawImage(video, dx, dy, dw, dh);
      octx.restore();
    }

    octx.drawImage(vfxCanvas, 0, 0);

    const detectedEl =
      activeHands[0]?.element && activeHands[0].element !== ElementType.NONE
        ? activeHands[0].element
        : sandboxElement;

    const dataUrl = out.toDataURL('image/png');
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    setSnapshots((prev) => [
      {
        id: String(Date.now()),
        dataUrl,
        element: detectedEl,
        capturedAt: nowLabel,
      },
      ...prev,
    ]);
    setActiveTab('captures');
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col">
      {/* Three-Zone Top Navigation Contract */}
      <header className="border-b border-slate-800/90 bg-[#090D16]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
          >
            Kinesis Studio
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                activeTab === 'studio'
                  ? 'text-slate-50 border-b-2 border-sky-400'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Live Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                activeTab === 'guide'
                  ? 'text-slate-50 border-b-2 border-sky-400'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Gesture Guide
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('captures')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                activeTab === 'captures'
                  ? 'text-slate-50 border-b-2 border-sky-400'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Captures ({snapshots.length})
            </button>
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              disabled={cameraLoading}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                cameraActive
                  ? 'border border-rose-500/40 bg-rose-950/60 text-rose-200 hover:bg-rose-900/70'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
              }`}
            >
              {cameraLoading
                ? 'Connecting...'
                : cameraActive
                  ? 'Stop Camera'
                  : 'Start Camera'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-6">
        {activeTab === 'studio' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-8">
              <StudioViewport
                videoRef={videoRef}
                canvasRef={canvasRef}
                cameraActive={cameraActive}
                cameraLoading={cameraLoading}
                cameraError={cameraError}
                modelReady={modelReady}
                modelError={modelError}
                activeHands={activeHands}
                clonesActive={clonesActive}
                characterActive={characterActive}
                sandboxElement={sandboxElement}
                config={config}
                onStartCamera={startCamera}
                onStopCamera={stopCamera}
                onCaptureSnapshot={handleCaptureSnapshot}
                onResetParticles={() => {
                  engineRef.current.clear();
                  cloneRendererRef.current.clear();
                  characterRendererRef.current.clear();
                  cloneUntilRef.current = 0;
                  characterUntilRef.current = 0;
                  setClonesActive(false);
                  setCharacterActive(false);
                }}
                onPointerMoveSandbox={handlePointerMoveSandbox}
              />
            </div>

            <div className="lg:col-span-4">
              <ControlDeck
                cameraActive={cameraActive}
                activeHands={activeHands}
                sandboxElement={sandboxElement}
                overrideElement={overrideElement}
                config={config}
                fps={fps}
                modelReady={modelReady}
                onSelectElement={handleSelectElement}
                onClearOverride={() => {
                  setOverrideElement(null);
                  cloneUntilRef.current = 0;
                  characterUntilRef.current = 0;
                }}
                onUpdateConfig={(partial) =>
                  setConfig((prev) => ({ ...prev, ...partial }))
                }
              />
            </div>
          </div>
        )}

        {activeTab === 'guide' && (
          <GestureGuideSection
            onTryElement={(el) => {
              setSandboxElement(el);
              setActiveTab('studio');
            }}
          />
        )}

        {activeTab === 'captures' && (
          <SnapshotGallery
            snapshots={snapshots}
            onDeleteSnapshot={(id) =>
              setSnapshots((prev) => prev.filter((item) => item.id !== id))
            }
            onBackToStudio={() => setActiveTab('studio')}
          />
        )}
      </main>
    </div>
  );
}
