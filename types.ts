
export enum NoteDuration {
  Quarter = 1.0,
  Half = 2.0,
  Eighth = 0.5,
  Sixteenth = 0.25,
  ThirtySecond = 0.125,
  Rest = 0.0
}

export type ContourType = 'QA' | 'ARCH' | 'SEQUENTIAL' | 'PIVOT' | 'STEP' | 'WAVE' | 'UNDULATING' | 'RANDOM_WALK' | 'SCALE' | 'CUSTOM_SHAPE' | 'BLEND' | 'PULSATING' | 'LINEAR_DRIFT';

export type ChordStyle = 'BASIC' | 'POP' | 'JAZZ' | 'R_AND_B' | 'ALL';

// Changed from strict union to string to allow dynamic pattern table expansion
export type HarmonyRhythm = string; 

export type VoicingType = 'AUTO' | 'ROOT' | 'INV_1' | 'INV_2' | 'OPEN' | 'CLOSE' | 'SPREAD';

export type Melody2Behavior = 'PARALLEL_3RD' | 'PARALLEL_6TH' | 'COUNTERPOINT' | 'BASS_ROOTS' | 'CALL_AND_RESPONSE' | 'OCTAVE_DOWN' | 'OSTINATO_ONLY' | 'OBLIGATO';

export type GrooveSubdivision = 'STRAIGHT' | 'STRAIGHT_SIXTEENTHS' | 'SWING_EIGHTHS' | 'SWING_SIXTEENTHS' | 'TRIPLET_GRID' | 'QUINTUPLET_GRID';
export type RhythmicDensityArc = 'EVEN' | 'RAMP_UP' | 'RAMP_DOWN' | 'PEAK_MIDDLE' | 'VALLEY_MIDDLE';

export interface RhythmDefinition {
  id: string;
  label: string;
  duration: number; // in beats
  weight: number;
  isTriplet?: boolean; // If true, adds a group of 3 to fill a beat
}

export interface HarmonyPattern {
  id: string;
  label: string;
  description: string;
  gridSize: 16 | 12; // 16 for binary (16ths), 12 for ternary (triplets)
  steps: number[]; // Array of 1s (hit) and 0s (rest)
}

export type HumanizeProfileName = 'soloBallad' | 'bandWithBass' | 'gospelCluster' | 'modernJazzComp';

export interface HPLConfig {
  enabled: boolean;
  profile: HumanizeProfileName;
  timing?: {
    swingAmount?: number;
    pushPullMs?: number;
    humanizeTimingMs?: number;
  };
  dynamics?: {
    globalLoudness?: number;
    accentBoost?: number;
    ghostNoteChance?: number;
    ghostNoteScale?: number;
    humanizeVelocity?: number;
  };
  articulation?: {
    baseline?: string;
    staccatoFactor?: number;
    normalFactor?: number;
    legatoFactor?: number;
    humanizeLength?: number;
  };
  fingerOffsets?: {
    enabled?: boolean;
    intensity?: number;
  };
}

export interface TwoHandProfile {
  name: string;
  splitStrategy: 'fixedSplit' | 'gapBased';
  defaultSplitPitch?: number;
  gapThreshold?: number;
  
  twoHandOffsetMs?: number;
  latencyProfile?: string;
  baseRollSpanMs?: number;
  spreadSensitivityMsPerSemitone?: number;
  maxRollSpanMs?: number;
  LHRollRatio?: number;
  RHRollRatio?: number;
  
  velocityProfile?: 'bassAndTopLead' | 'innerSoft' | 'everythingHotTopLeads';
  LHRange?: { min: number, max: number };
  RHRange?: { min: number, max: number };
}

export type ArpStyleName = 'STRAIGHT' | 'CINEMATIC_HARP' | 'GOSPEL_RUN' | 'GUITAR_PICKING' | 'SYNTH_SEQ';

export interface ArpeggiatorConfig {
  style: ArpStyleName;
  baseStepFraction: number; // e.g. 0.25 for 16ths
  
  // 1. Accel/Decel
  accel: number; // -1 to 1 (0 = none)
  
  // 2. Rubato
  rubatoStrength: number; // 0 to 1
  
  // 3. Structural/Hand Shift
  structuralGapMs: number;
  
  // 4. Interval Aware
  intervalFactorMs: number; // ms per semitone
  
  // 5. Directional Bias
  directionBiasStrength: number; // 0 to 1 (influence on up vs down)
  
  // 6. Pattern/Groove
  grooveId: string; // ID of the pattern
  groovePattern: number[]; // Multipliers [1.0, 0.9, ...]
  
  // 7. Two Hand
  twoHandOffsetMs: number; // Offset for LH
  
  // 8. Velocity
  velocityTimingStrength: number; // ms influence
}

export interface CompositionConfig {
  bpm: number;
  minNote: string;
  maxNote: string;
  
  useFirstNote: boolean;
  firstNote: string;
  
  useLastNote: boolean;
  lastNote: string;
  
  contour: ContourType;
  contourContrast: number; // 0.1 to 2.0, default 1.0. Controls intensity of shape.
  pivotCenter: 'V' | 'III'; // Specific setting for PIVOT contour
  
  // For BLEND mode
  activeBlendContours: ContourType[];
  blendWeights: Record<string, number>; // 0 to 100 for each ContourType
  
  keyCenter: number; // 0-11 (C=0, C#=1, etc.)
  scale: string; // Scale ID
  
  enabledRhythmIds: string[];
  tripletChance: number; // 0.0 to 1.0
  dottedChance: number; // 0.0 to 1.0
  
  // Custom Shape Waypoints (0-100 representing % of range)
  // [Bar1End, Bar2End, Bar3End]
  customShape: [number, number, number];

  // Rhythm Feel
  swing: boolean;
  polyrhythm: boolean;
  syncopation: boolean;
  ostinato: boolean;
  backbeat: boolean;
  staccato: boolean;
  legato: boolean;
  
  // New Polyrhythmic Ostinato
  polyrhythmicOstinato: boolean;
  polyrhythmSteps: number; // Number of notes in the repeating pattern
  polyrhythmNoteDuration: number; // Duration of each step (0.25, 0.5, etc.)

  // Groove Engine & Microtiming
  subdivisionMode: GrooveSubdivision;
  microTimingRatio: number; // 0.5 (Straight) to 0.75 (Hard Swing)
  grooveOffsets: {
      melody1: number; // ms (+ is drag, - is push)
      melody2: number;
      harmony: number;
  };
  rhythmicDensityArc: RhythmicDensityArc;
  
  // Dynamics & Expression
  restProbability: number; // 0.0 to 1.0
  velocityVariance: number; // 0.0 to 1.0
  velocityPitchInfluence: number; // 0.0 to 1.0
  velocityAccentInfluence: number; // 0.0 to 1.0

  // Articulation & Synth
  portamento: number; // Glide time in seconds (0.0 to 0.5)
  vibratoRate: number; // Hz (0 to 10)
  vibratoDepth: number; // Intensity (0 to 1.0)

  // Instruments
  instrumentMelody1: string;
  instrumentMelody2: string;
  instrumentHarmony: string;

  // Accompaniment
  harmony: boolean; // Enable chord generation
  arpeggiation: boolean; // Arpeggiate chords
  
  // --- NEW ARPEGGIATOR CONFIG ---
  arpConfig: ArpeggiatorConfig; 

  chordStyle: ChordStyle;
  harmonyRhythm: HarmonyRhythm;
  harmonyNoteLength: number; // 0 for Auto/Sustain, otherwise beat duration (e.g. 0.5 for eighth)
  voicingType: VoicingType;
  
  // Array of 4 strings, e.g. ['I', 'IV', 'V', 'I'] or ['AUTO', 'AUTO', 'AUTO', 'AUTO']
  progression: string[]; 

  // Melody 2 (Dual Channel)
  enableMelody2: boolean;
  melody2Behavior: Melody2Behavior;
  minNote2: string;
  maxNote2: string;
  constrainRange2: boolean;

  // Mixer Volumes (0.0 to 1.0)
  volMelody1: number;
  volMelody2: number;
  volHarmony: number;
  
  // Metronome
  metronome: boolean;
  volMetronome: number;

  // Humanize
  humanizeEnabled?: boolean;
  humanizeProfile?: HumanizeProfileName;
  humanizeConfig?: HPLConfig;
}

export interface NoteEvent {
  noteName: string; // e.g., "C4"
  midi: number;
  duration: number; // in seconds
  startTime: number; // relative start time in the sequence
  velocity: number; // 0.0 to 1.0
  trackId: 1 | 2 | 3; // 1 = Main, 2 = Secondary, 3 = Harmony (Arpeggiated)
}

export interface ChordEvent {
  noteNames: string[];
  midis: number[];
  duration: number;
  startTime: number;
  velocity: number;
  type?: string; // e.g., 'Maj7', 'Sus4'
}

export interface PerformedNote {
  midi: number;
  noteName: string;
  startMs: number;
  durationMs: number;
  velocity: number;
  trackId: number;
}

export interface Melody {
  events: NoteEvent[];
  chordEvents: ChordEvent[];
  performedChords?: PerformedNote[];
  totalDuration: number;
  config: CompositionConfig;
}

export enum PlaybackState {
  Idle = 'IDLE',
  Playing = 'PLAYING',
  Recording = 'RECORDING'
}

export interface FileNode {
  name: string;
  path: string;
  kind: 'file' | 'directory';
  children?: FileNode[];
}
