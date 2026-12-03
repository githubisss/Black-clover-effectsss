export enum ElementType {
  NONE = 'none',
  FIRE = 'fire',
  WATER = 'water',
  LIGHTNING = 'lightning',
  WIND = 'wind',
  EARTH = 'earth',
  CLONE = 'clone',
  CHARACTER = 'character',
}

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface FingerStates {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}

export interface DetectedHand {
  handIndex: number;
  handedness: 'Left' | 'Right';
  element: ElementType;
  gestureName: string;
  confidence: number;
  palmCenter: { x: number; y: number };
  fingertips: { x: number; y: number }[];
  landmarks: LandmarkPoint[];
  fingerStates: FingerStates;
  velocity: { x: number; y: number };
}

export interface PhysicsConfig {
  intensity: number; // 0.4 to 2.0
  turbulence: number; // 0.2 to 1.8
  trailPersistence: number; // 0.25 to 0.95
  showSkeleton: boolean;
  mirrorVideo: boolean;
}

export interface ElementDefinition {
  id: ElementType;
  label: string;
  signName: string;
  signSummary: string;
  poseInstructions: string;
  accentHex: string;
  glowHex: string;
  secondaryHex: string;
}

export interface SnapshotItem {
  id: string;
  dataUrl: string;
  element: ElementType;
  capturedAt: string;
}

export const ELEMENT_DEFINITIONS: Record<
  Exclude<ElementType, ElementType.NONE>,
  ElementDefinition
> = {
  [ElementType.FIRE]: {
    id: ElementType.FIRE,
    label: 'Fire',
    signName: 'Open Palm',
    signSummary: 'All 5 fingers spread open',
    poseInstructions: 'Raise your hand and spread all five fingers wide toward the camera to ignite thermal flame plumes.',
    accentHex: '#F97316',
    glowHex: '#FB923C',
    secondaryHex: '#FEF08A',
  },
  [ElementType.WATER]: {
    id: ElementType.WATER,
    label: 'Water',
    signName: 'Peace Sign',
    signSummary: 'Index & middle fingers raised',
    poseInstructions: 'Extend your index and middle fingers in a V-shape while curling ring and pinky to summon flowing hydro currents.',
    accentHex: '#0EA5E9',
    glowHex: '#38BDF8',
    secondaryHex: '#BAE6FD',
  },
  [ElementType.LIGHTNING]: {
    id: ElementType.LIGHTNING,
    label: 'Lightning',
    signName: 'Horns or Point',
    signSummary: 'Index & pinky up, or single index point',
    poseInstructions: 'Hold up your index and pinky fingers (horns) or point with your index finger alone to discharge high-voltage plasma arcs.',
    accentHex: '#818CF8',
    glowHex: '#A5B4FC',
    secondaryHex: '#E0E7FF',
  },
  [ElementType.WIND]: {
    id: ElementType.WIND,
    label: 'Wind',
    signName: 'Three Fingers',
    signSummary: 'Index, middle & ring raised',
    poseInstructions: 'Extend your index, middle, and ring fingers together while tucking your pinky to spin aerodynamic vortex streams.',
    accentHex: '#10B981',
    glowHex: '#34D399',
    secondaryHex: '#D1FAE5',
  },
  [ElementType.EARTH]: {
    id: ElementType.EARTH,
    label: 'Earth',
    signName: 'Closed Fist',
    signSummary: 'All fingers curled inward',
    poseInstructions: 'Curl all fingers into a steady fist to levitate crystalline mineral shards and seismic shockwaves.',
    accentHex: '#F59E0B',
    glowHex: '#FBBF24',
    secondaryHex: '#FEF3C7',
  },
  [ElementType.CLONE]: {
    id: ElementType.CLONE,
    label: 'Shadow Clone',
    signName: 'Cross Seal (☝️+☝️)',
    signSummary: '1 vertical + 1 horizontal index close',
    poseInstructions: 'Hold one hand pointing vertically (☝️) and the other hand pointing horizontally close together in a cross seal to summon three live clones of yourself.',
    accentHex: '#94A3B8',
    glowHex: '#F1F5F9',
    secondaryHex: '#E2E8F0',
  },
  [ElementType.CHARACTER]: {
    id: ElementType.CHARACTER,
    label: 'Gojo Transform',
    signName: 'Shaka Sign (🤙)',
    signSummary: 'Thumb & pinky out, middle 3 curled',
    poseInstructions: 'Extend your thumb and pinky outward while curling your index, middle, and ring fingers (🤙) to unleash Infinite Void and transform into Gojo Satoru.',
    accentHex: '#8B5CF6',
    glowHex: '#C084FC',
    secondaryHex: '#38BDF8',
  },
};

export const ELEMENT_ORDER: Exclude<ElementType, ElementType.NONE>[] = [
  ElementType.FIRE,
  ElementType.WATER,
  ElementType.LIGHTNING,
  ElementType.WIND,
  ElementType.EARTH,
  ElementType.CLONE,
  ElementType.CHARACTER,
];
