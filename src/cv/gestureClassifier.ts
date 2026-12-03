import { DetectedHand, ElementType, FingerStates, LandmarkPoint } from '../types/elements';

interface RawClassification {
  element: ElementType;
  gestureName: string;
  confidence: number;
  fingerStates: FingerStates;
}

function dist2D(a: LandmarkPoint, b: LandmarkPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function dist3D(a: LandmarkPoint, b: LandmarkPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z - b.z) * 0.5;
  return Math.hypot(dx, dy, dz);
}

/**
 * Evaluates whether each finger is extended using scale-invariant
 * landmark ratios relative to wrist (0) and middle-MCP (9) palm scale.
 */
export function evaluateFingerStates(landmarks: LandmarkPoint[]): FingerStates {
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const palmScale = Math.max(dist3D(wrist, middleMcp), 0.02);

  // Index: 5(MCP), 6(PIP), 8(TIP)
  const indexExtended =
    dist2D(wrist, landmarks[8]) > dist2D(wrist, landmarks[6]) * 1.1 &&
    dist2D(landmarks[5], landmarks[8]) > palmScale * 0.58;

  // Middle: 9(MCP), 10(PIP), 12(TIP)
  const middleExtended =
    dist2D(wrist, landmarks[12]) > dist2D(wrist, landmarks[10]) * 1.1 &&
    dist2D(landmarks[9], landmarks[12]) > palmScale * 0.62;

  // Ring: 13(MCP), 14(PIP), 16(TIP)
  const ringExtended =
    dist2D(wrist, landmarks[16]) > dist2D(wrist, landmarks[14]) * 1.08 &&
    dist2D(landmarks[13], landmarks[16]) > palmScale * 0.58;

  // Pinky: 17(MCP), 18(PIP), 20(TIP)
  const pinkyExtended =
    dist2D(wrist, landmarks[20]) > dist2D(wrist, landmarks[18]) * 1.08 &&
    dist2D(landmarks[17], landmarks[20]) > palmScale * 0.48;

  // Thumb: 2(MCP), 3(IP), 4(TIP) compared against pinky MCP (17) and index MCP (5)
  const thumbExtended =
    dist2D(landmarks[4], landmarks[17]) > dist2D(landmarks[3], landmarks[17]) * 1.06 &&
    dist2D(landmarks[4], landmarks[5]) > palmScale * 0.42;

  return {
    thumb: thumbExtended,
    index: indexExtended,
    middle: middleExtended,
    ring: ringExtended,
    pinky: pinkyExtended,
  };
}

export function classifyRawHandSign(landmarks: LandmarkPoint[]): RawClassification {
  const f = evaluateFingerStates(landmarks);
  const extendedFourCount = [f.index, f.middle, f.ring, f.pinky].filter(Boolean).length;

  // 1. Fire: Open Palm (all 4 main fingers extended, or 3+ with thumb out)
  if (f.index && f.middle && f.ring && f.pinky) {
    return {
      element: ElementType.FIRE,
      gestureName: 'Open Palm',
      confidence: f.thumb ? 0.98 : 0.92,
      fingerStates: f,
    };
  }

  // 2. Water: Peace / Victory Sign (Index + Middle up, Ring + Pinky down)
  if (f.index && f.middle && !f.ring && !f.pinky) {
    return {
      element: ElementType.WATER,
      gestureName: 'Peace Sign',
      confidence: 0.96,
      fingerStates: f,
    };
  }

  // 3. Lightning: Horns (Index + Pinky up, Middle + Ring down) OR Single Index Point
  if (f.index && !f.middle && !f.ring && f.pinky) {
    return {
      element: ElementType.LIGHTNING,
      gestureName: 'Lightning Horns',
      confidence: 0.97,
      fingerStates: f,
    };
  }

  if (f.index && !f.middle && !f.ring && !f.pinky) {
    return {
      element: ElementType.LIGHTNING,
      gestureName: 'Spark Point',
      confidence: 0.9,
      fingerStates: f,
    };
  }

  // 4. Wind: Three Fingers Up (Index + Middle + Ring up, Pinky down)
  if (f.index && f.middle && f.ring && !f.pinky) {
    return {
      element: ElementType.WIND,
      gestureName: 'Three-Finger Gale',
      confidence: 0.94,
      fingerStates: f,
    };
  }

  // 5. Gojo Transform: Shaka Sign (Thumb + Pinky extended, Index + Middle + Ring curled)
  if (!f.index && !f.middle && !f.ring && f.pinky) {
    return {
      element: ElementType.CHARACTER,
      gestureName: f.thumb ? 'Shaka Sign' : 'Pinky Seal',
      confidence: f.thumb ? 0.98 : 0.91,
      fingerStates: f,
    };
  }

  // 6. Earth: Closed Fist (all 4 main fingers curled)
  if (extendedFourCount === 0 && !f.thumb) {
    return {
      element: ElementType.EARTH,
      gestureName: 'Closed Fist',
      confidence: 0.95,
      fingerStates: f,
    };
  }

  // Thumb-out fist or relaxed partial pose fallback -> Earth if all 4 curled
  if (extendedFourCount === 0) {
    return {
      element: ElementType.EARTH,
      gestureName: 'Closed Fist',
      confidence: 0.85,
      fingerStates: f,
    };
  }

  // Subtle fallback for pinky-only or ring+pinky -> keep responsive rather than dropping
  if (extendedFourCount >= 3) {
    return {
      element: ElementType.FIRE,
      gestureName: 'Open Palm',
      confidence: 0.78,
      fingerStates: f,
    };
  }

  return {
    element: ElementType.NONE,
    gestureName: 'Neutral Pose',
    confidence: 0.5,
    fingerStates: f,
  };
}

interface HandMemory {
  history: ElementType[];
  stableElement: ElementType;
  prevPalm: { x: number; y: number } | null;
}

function getIndexDirection(landmarks: LandmarkPoint[]): {
  dx: number;
  dy: number;
  isVertical: boolean;
  isHorizontal: boolean;
} {
  const dx = landmarks[8].x - landmarks[5].x;
  const dy = landmarks[8].y - landmarks[5].y;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  return {
    dx,
    dy,
    isVertical: absY > absX * 1.15,
    isHorizontal: absX > absY * 1.15,
  };
}

function isSealFingerPose(hand: DetectedHand): boolean {
  const f = hand.fingerStates;
  if (!f.index || f.ring || f.pinky) return false;
  if (!f.middle) return true;
  // Also allow tight two-finger seal if middle is close to index
  const palmScale = Math.max(dist2D(hand.landmarks[0], hand.landmarks[9]), 0.02);
  return dist2D(hand.landmarks[8], hand.landmarks[12]) < palmScale * 0.65;
}

function areHandsClose(a: DetectedHand, b: DetectedHand): boolean {
  const ptsA = [a.palmCenter, a.landmarks[6], a.landmarks[8]];
  const ptsB = [b.palmCenter, b.landmarks[6], b.landmarks[8]];
  for (const pa of ptsA) {
    for (const pb of ptsB) {
      const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
      if (d < 0.28) return true;
    }
  }
  return false;
}

/**
 * Stateful temporal smoother that removes single-frame classification jitter
 * and computes per-hand 2D screen velocity for reactive fluid/ember trails.
 */
export class GestureTracker {
  private memories = new Map<number, HandMemory>();
  private readonly windowSize = 6;
  private cloneSealStreak = 0;

  public reset(): void {
    this.memories.clear();
    this.cloneSealStreak = 0;
  }

  public processHands(
    landmarksList: LandmarkPoint[][],
    handednessList: { categoryName?: string }[][],
    mirrorVideo: boolean,
    overrideElement: ElementType | null = null
  ): DetectedHand[] {
    const activeIndices = new Set<number>();

    const results: DetectedHand[] = landmarksList.map((rawLandmarks, idx) => {
      activeIndices.add(idx);

      // Normalize coordinates to display space (mirrored horizontally if selfie mirror is enabled)
      const landmarks = rawLandmarks.map((pt) => ({
        x: mirrorVideo ? 1 - pt.x : pt.x,
        y: pt.y,
        z: pt.z,
      }));

      const rawClass = classifyRawHandSign(landmarks);

      let memory = this.memories.get(idx);
      if (!memory) {
        memory = {
          history: [],
          stableElement: rawClass.element,
          prevPalm: null,
        };
        this.memories.set(idx, memory);
      }

      memory.history.push(rawClass.element);
      if (memory.history.length > this.windowSize) {
        memory.history.shift();
      }

      // Majority vote in sliding window for zero-flicker transitions
      const counts = new Map<ElementType, number>();
      for (const el of memory.history) {
        counts.set(el, (counts.get(el) ?? 0) + 1);
      }
      let winner = memory.stableElement;
      let maxCount = 0;
      for (const [el, count] of counts.entries()) {
        if (count > maxCount) {
          maxCount = count;
          winner = el;
        }
      }
      if (maxCount >= Math.ceil(this.windowSize / 2)) {
        memory.stableElement = winner;
      }

      const finalElement =
        overrideElement && overrideElement !== ElementType.NONE
          ? overrideElement
          : memory.stableElement;

      // Compute palm center from wrist + 4 MCP knuckles
      const palmIndices = [0, 5, 9, 13, 17];
      let px = 0;
      let py = 0;
      for (const pIdx of palmIndices) {
        px += landmarks[pIdx].x;
        py += landmarks[pIdx].y;
      }
      const palmCenter = { x: px / palmIndices.length, y: py / palmIndices.length };

      const velocity = memory.prevPalm
        ? {
            x: palmCenter.x - memory.prevPalm.x,
            y: palmCenter.y - memory.prevPalm.y,
          }
        : { x: 0, y: 0 };

      memory.prevPalm = palmCenter;

      const fingertips = [4, 8, 12, 16, 20].map((tIdx) => ({
        x: landmarks[tIdx].x,
        y: landmarks[tIdx].y,
      }));

      const rawLabel = handednessList[idx]?.[0]?.categoryName;
      const handedness: 'Left' | 'Right' =
        rawLabel === 'Left' ? 'Left' : 'Right';

      return {
        handIndex: idx,
        handedness,
        element: finalElement,
        gestureName:
          overrideElement && overrideElement !== ElementType.NONE
            ? `Manual Lock · ${rawClass.gestureName}`
            : rawClass.gestureName,
        confidence: rawClass.confidence,
        palmCenter,
        fingertips,
        landmarks,
        fingerStates: rawClass.fingerStates,
        velocity,
      };
    });

    // Clean up departed hands
    for (const key of this.memories.keys()) {
      if (!activeIndices.has(key)) {
        this.memories.delete(key);
      }
    }

    // Detect Two-Hand Cross Seal (1 vertical ☝️ + 1 horizontal ☝️ close together)
    if (!overrideElement && results.length === 2) {
      const h0 = results[0];
      const h1 = results[1];
      const bothSealPose = isSealFingerPose(h0) && isSealFingerPose(h1);

      if (bothSealPose && areHandsClose(h0, h1)) {
        const d0 = getIndexDirection(h0.landmarks);
        const d1 = getIndexDirection(h1.landmarks);
        const crossAligned =
          (d0.isVertical && d1.isHorizontal) ||
          (d0.isHorizontal && d1.isVertical);

        if (crossAligned) {
          this.cloneSealStreak++;
        } else {
          this.cloneSealStreak = Math.max(0, this.cloneSealStreak - 1);
        }
      } else {
        this.cloneSealStreak = Math.max(0, this.cloneSealStreak - 1);
      }

      if (this.cloneSealStreak >= 2) {
        for (const h of results) {
          h.element = ElementType.CLONE;
          h.gestureName = 'Shadow Clone Seal';
          h.confidence = 0.98;
        }
      }
    } else {
      this.cloneSealStreak = 0;
    }

    return results;
  }
}
