
import { RhythmDefinition, ContourType, HarmonyPattern, ArpeggiatorConfig } from './types';

// Frequencies for C2 to C7 (Chromatic)
export const NOTE_FREQUENCIES: Record<string, number> = {
  // Octave 2 (Bass)
  "C2": 65.41, "C#2": 69.30, "D2": 73.42, "D#2": 77.78, "E2": 82.41, "F2": 87.31, "F#2": 92.50, "G2": 98.00, "G#2": 103.83, "A2": 110.00, "A#2": 116.54, "B2": 123.47,
  
  // Octave 3
  "C3": 130.81, "C#3": 138.59, "D3": 146.83, "D#3": 155.56, "E3": 164.81, "F3": 174.61, "F#3": 185.00, "G3": 196.00, "G#3": 207.65, "A3": 220.00, "A#3": 233.08, "B3": 246.94,
  
  // Octave 4
  "C4": 261.63, "C#4": 277.18, "D4": 293.66, "D#4": 311.13, "E4": 329.63, "F4": 349.23, "F#4": 369.99, "G4": 392.00, "G#4": 415.30, "A4": 440.00, "A#4": 466.16, "B4": 493.88,
  
  // Octave 5
  "C5": 523.25, "C#5": 554.37, "D5": 587.33, "D#5": 622.25, "E5": 659.25, "F5": 698.46, "F#5": 739.99, "G5": 783.99, "G#5": 830.61, "A5": 880.00, "A#5": 932.33, "B5": 987.77,

  // Octave 6
  "C6": 1046.50, "C#6": 1108.73, "D6": 1174.66, "D#6": 1244.51, "E6": 1318.51, "F6": 1396.91, "F#6": 1479.98, "G6": 1567.98, "G#6": 1661.22, "A6": 1760.00, "A#6": 1864.66, "B6": 1975.53,

  // Octave 7 (Partial for high range)
  "C7": 2093.00
};

export const NOTE_NAMES_IN_ORDER = [
  "C2", "C#2", "D2", "D#2", "E2", "F2", "F#2", "G2", "G#2", "A2", "A#2", "B2",
  "C3", "C#3", "D3", "D#3", "E3", "F3", "F#3", "G3", "G#3", "A3", "A#3", "B3",
  "C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4", "A4", "A#4", "B4",
  "C5", "C#5", "D5", "D#5", "E5", "F5", "F#5", "G5", "G#5", "A5", "A#5", "B5",
  "C6", "C#6", "D6", "D#6", "E6", "F6", "F#6", "G6", "G#6", "A6", "A#6", "B6",
  "C7"
];

// MIDI Mapping
export const MIDI_TO_NOTE_NAME: Record<number, string> = {};
export const NOTE_NAME_TO_MIDI: Record<string, number> = {};

let currentMidi = 36; // C2
NOTE_NAMES_IN_ORDER.forEach(note => {
  MIDI_TO_NOTE_NAME[currentMidi] = note;
  NOTE_NAME_TO_MIDI[note] = currentMidi;
  currentMidi++;
});

export const ARPEGGIATOR_PRESETS: Record<string, ArpeggiatorConfig> = {
    STRAIGHT: {
        style: 'STRAIGHT',
        baseStepFraction: 0.25, // 16ths
        accel: 0,
        rubatoStrength: 0,
        structuralGapMs: 0,
        intervalFactorMs: 0,
        directionBiasStrength: 0,
        grooveId: 'STRAIGHT',
        groovePattern: [1],
        twoHandOffsetMs: 0,
        velocityTimingStrength: 0
    },
    CINEMATIC_HARP: {
        style: 'CINEMATIC_HARP',
        baseStepFraction: 0.25,
        accel: 0.3,
        rubatoStrength: 0.5,
        structuralGapMs: 10,
        intervalFactorMs: 1.5,
        directionBiasStrength: 0.15,
        grooveId: 'SWING_LIGHT',
        groovePattern: [1.1, 0.9],
        twoHandOffsetMs: -10, // LH leads
        velocityTimingStrength: 5
    },
    GOSPEL_RUN: {
        style: 'GOSPEL_RUN',
        baseStepFraction: 0.166, // Triplets approx
        accel: 0.6, // Fast sweep
        rubatoStrength: 0.2,
        structuralGapMs: 15, // Clear gaps on hand shifts
        intervalFactorMs: 0.5, // Tight intervals are fast
        directionBiasStrength: 0.3,
        grooveId: 'STRAIGHT',
        groovePattern: [1],
        twoHandOffsetMs: -5,
        velocityTimingStrength: 10
    },
    GUITAR_PICKING: {
        style: 'GUITAR_PICKING',
        baseStepFraction: 0.25,
        accel: 0,
        rubatoStrength: 0.1,
        structuralGapMs: 5,
        intervalFactorMs: 2.0, // Big jumps take time
        directionBiasStrength: 0,
        grooveId: 'TRESILLO_VAR',
        groovePattern: [1.2, 0.8, 1.1, 0.9], // Complex pick pattern
        twoHandOffsetMs: 0,
        velocityTimingStrength: 2
    },
    SYNTH_SEQ: {
        style: 'SYNTH_SEQ',
        baseStepFraction: 0.25,
        accel: 0,
        rubatoStrength: 0,
        structuralGapMs: 0,
        intervalFactorMs: 0,
        directionBiasStrength: 0,
        grooveId: 'STRAIGHT',
        groovePattern: [1],
        twoHandOffsetMs: 0,
        velocityTimingStrength: 0
    }
};

export const ARP_GROOVE_PATTERNS = [
    { id: 'STRAIGHT', label: 'Straight (Even)', pattern: [1] },
    { id: 'SWING_LIGHT', label: 'Swing (Light)', pattern: [1.1, 0.9] },
    { id: 'SWING_HEAVY', label: 'Swing (Heavy)', pattern: [1.3, 0.7] },
    { id: 'SHORT_LONG', label: 'Short-Long (Skip)', pattern: [0.7, 1.3] },
    { id: 'LONG_SHORT_SHORT', label: 'Long-Short-Short', pattern: [1.5, 0.75, 0.75] },
    { id: 'SHORT_SHORT_LONG', label: 'Short-Short-Long', pattern: [0.75, 0.75, 1.5] },
    { id: 'TRESILLO', label: 'Tresillo (3-3-2)', pattern: [1.5, 1.5, 1.0] },
    { id: 'GALLOP', label: 'Gallop', pattern: [0.75, 0.25, 1.0] },
    { id: 'RUSH_DRAG', label: 'Rush & Drag', pattern: [0.9, 0.9, 1.1, 1.1] },
    { id: 'CUSTOM', label: 'Custom...', pattern: [1] } // Placeholder for manual input
];

export const AVAILABLE_RHYTHMS: RhythmDefinition[] = [
  { id: 'whole', label: 'Whole', duration: 4.0, weight: 5 },
  { id: 'half', label: 'Half', duration: 2.0, weight: 15 },
  { id: 'quarter', label: 'Quarter', duration: 1.0, weight: 40 },
  { id: 'dotted_quarter', label: 'Dotted 1/4', duration: 1.5, weight: 15 },
  { id: 'eighth', label: 'Eighth', duration: 0.5, weight: 30 },
  { id: 'dotted_eighth', label: 'Dotted 1/8', duration: 0.75, weight: 10 },
  { id: 'triplet_eighth', label: 'Triplet 1/8', duration: 1/3, weight: 10, isTriplet: true },
  { id: 'sixteenth', label: 'Sixteenth', duration: 0.25, weight: 10 },
  { id: 'rest', label: 'Rest', duration: 0.0, weight: 0 } // Weight handled dynamically
];

export const SCALE_INTERVALS: Record<string, number[]> = {
  'MAJOR': [0, 2, 4, 5, 7, 9, 11],
  'NATURAL_MINOR': [0, 2, 3, 5, 7, 8, 10],
  'HARMONIC_MINOR': [0, 2, 3, 5, 7, 8, 11],
  'DORIAN': [0, 2, 3, 5, 7, 9, 10],
  'MIXOLYDIAN': [0, 2, 4, 5, 7, 9, 10],
  'BLUES': [0, 3, 5, 6, 7, 10], // Hexatonic
  'PENTATONIC_MAJOR': [0, 2, 4, 7, 9],
  'PENTATONIC_MINOR': [0, 3, 5, 7, 10],
  'CHROMATIC': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
};

export const SCALE_OPTIONS = [
  { id: 'MAJOR', label: 'Major' },
  { id: 'NATURAL_MINOR', label: 'Natural Minor' },
  { id: 'HARMONIC_MINOR', label: 'Harmonic Minor' },
  { id: 'DORIAN', label: 'Dorian' },
  { id: 'MIXOLYDIAN', label: 'Mixolydian' },
  { id: 'BLUES', label: 'Blues' },
  { id: 'PENTATONIC_MAJOR', label: 'Pentatonic Major' },
  { id: 'PENTATONIC_MINOR', label: 'Pentatonic Minor' },
  { id: 'CHROMATIC', label: 'Chromatic' }
];

export const KEYS = [
  { value: 0, label: 'C' },
  { value: 1, label: 'C# / Db' },
  { value: 2, label: 'D' },
  { value: 3, label: 'D# / Eb' },
  { value: 4, label: 'E' },
  { value: 5, label: 'F' },
  { value: 6, label: 'F# / Gb' },
  { value: 7, label: 'G' },
  { value: 8, label: 'G# / Ab' },
  { value: 9, label: 'A' },
  { value: 10, label: 'A# / Bb' },
  { value: 11, label: 'B' }
];

export const CHORD_STYLE_OPTIONS = [
    { id: 'BASIC', label: 'Basic (Triads)' },
    { id: 'POP', label: 'Pop (Add9/Sus)' },
    { id: 'JAZZ', label: 'Jazz (7ths/9ths)' },
    { id: 'R_AND_B', label: 'R&B / Neo-Soul' },
    { id: 'ALL', label: 'All (Full Palette)' }
];

export const VOICING_OPTIONS = [
    { id: 'AUTO', label: 'Auto (Smooth)' },
    { id: 'CLOSE', label: 'Close Position' },
    { id: 'SPREAD', label: 'Spread / Open' },
    { id: 'ROOT', label: 'Root Position' },
    { id: 'INV_1', label: '1st Inversion' },
    { id: 'INV_2', label: '2nd Inversion' }
];

// --- PATTERN TABLE (Pop + Legacy + Hybrid) ---
export const HARMONY_PATTERNS: HarmonyPattern[] = [
    // --- Legacy / Basic ---
    {
        id: 'SUSTAINED',
        label: 'Sustained (Whole)',
        description: 'One chord per bar, fully sustained.',
        gridSize: 16,
        steps: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]
    },
    // --- Pop Patterns (16-step Grid) ---
    {
        id: 'P1_STRAIGHT',
        label: 'P1: Straight Quarters',
        description: 'Chords on every beat (1, 2, 3, 4).',
        gridSize: 16,
        steps: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0]
    },
    {
        id: 'P11_DRIVING_8THS',
        label: 'P11: Driving 8ths (Rock)',
        description: 'Continuous 8th note pulse.',
        gridSize: 16,
        steps: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0]
    },
    {
        id: 'P2_HALF_NOTES',
        label: 'P2: 1 & 3 (Half Notes)',
        description: 'Big open chords on 1 & 3 (Ballad style).',
        gridSize: 16,
        steps: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0]
    },
    {
        id: 'P3_BACKBEAT',
        label: 'P3: Backbeat (2 & 4)',
        description: 'Chords on 2 & 4 (Rock/Pop).',
        gridSize: 16,
        steps: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
    },
    {
        id: 'P9_ONE_FOUR',
        label: 'P9: 1 & 4 (Bookends)',
        description: 'Hits on beat 1 and beat 4.',
        gridSize: 16,
        steps: [1,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0]
    },
    {
        id: 'P4_ANTICIPATION',
        label: 'P4: Anticipation',
        description: 'Hit on 1 and a push into the next bar (4-&).',
        gridSize: 16,
        steps: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0]
    },
    {
        id: 'P10_BURSTS',
        label: 'P10: Spontaneous Bursts',
        description: 'Irregular doubling/tripling bursts.',
        gridSize: 16,
        steps: [1,1,0,0, 0,0,1,0, 1,1,0,0, 0,0,1,0]
    },
    {
        id: 'P12_TRESILLO',
        label: 'P12: Tresillo (3-3-2)',
        description: 'Latin/Dancehall syncopated rhythm.',
        gridSize: 16,
        steps: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0]
    },
    {
        id: 'P5_OFFBEAT',
        label: 'P5: Off-Beats',
        description: 'Chords on the "&" of every beat (Reggae/Ska).',
        gridSize: 16,
        steps: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0]
    },
    {
        id: 'P6_SYNCOPATED',
        label: 'P6: Syncopated Pop',
        description: 'Common pop piano/guitar syncopation.',
        gridSize: 16,
        steps: [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,1,0,0]
    },
    {
        id: 'P13_FUNK_SYNC',
        label: 'P13: Funk Pockets',
        description: 'Heavy 16th note syncopation (1, 2e, 3&, 4a).',
        gridSize: 16,
        steps: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
    },
    {
        id: 'P7_CHARLESTON',
        label: 'P7: Charleston',
        description: 'Classic swing feel (1, 2-&).',
        gridSize: 16,
        steps: [1,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0]
    },
    {
        id: 'P8_STABS',
        label: 'P8: Stabs on 2',
        description: 'Double hit accent on beat 2.',
        gridSize: 16,
        steps: [0,0,0,0, 1,1,0,0, 0,0,0,0, 0,0,0,0]
    },
    // --- Legacy Named Patterns Re-implemented as Steps ---
    {
        id: 'SPONTANEOUS',
        label: 'Randomized Comping',
        description: 'Randomized sparse hits.',
        gridSize: 16,
        steps: [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0] // Base pattern, generator adds randomness
    },
    // --- Hybrid / Triplet Grid (12-step Grid) ---
    {
        id: 'TRIPLET_PULSE',
        label: 'Hybrid: Triplet Pulse',
        description: 'Quarter note triplets (6 over 4).',
        gridSize: 12,
        steps: [1,0, 1,0, 1,0, 1,0, 1,0, 1,0] 
    },
    {
        id: 'TRIPLET_SHUFFLE',
        label: 'Hybrid: Triplet Shuffle',
        description: 'Blues shuffle (1-let, 2-let).',
        gridSize: 12,
        steps: [1,0,1, 1,0,1, 1,0,1, 1,0,1]
    },
    {
        id: 'COMPOUND_6_8',
        label: 'Hybrid: Slow 12/8 (4 Pulse)',
        description: 'Dotted quarter pulses (12/8 feel).',
        gridSize: 12,
        steps: [1,0,0, 1,0,0, 1,0,0, 1,0,0]
    },
    {
        id: 'POLYRHYTHM_3_2',
        label: 'Hybrid: 3-over-2',
        description: '3 chords over 2 beats (Half Note Triplets).',
        gridSize: 12,
        steps: [1,0,0,0, 1,0,0,0, 1,0,0,0]
    }
];

// Re-export options for Dropdown
export const HARMONY_RHYTHM_OPTIONS = HARMONY_PATTERNS.map(p => ({ id: p.id, label: p.label }));

export const BLENDABLE_CONTOURS: { id: ContourType; label: string; desc: string }[] = [
    { id: 'ARCH', label: 'Arch', desc: 'Rises to a peak then descends.' },
    { id: 'WAVE', label: 'Wave', desc: 'Strict sine/cosine oscillation.' },
    { id: 'UNDULATING', label: 'Undulating', desc: 'Organic, drifting smooth curve.' },
    { id: 'PULSATING', label: 'Pulsating', desc: 'Rhythmic expansion/contraction around center.' },
    { id: 'LINEAR_DRIFT', label: 'Linear Drift', desc: 'Steady directional movement over time.' },
    { id: 'STEP', label: 'Stepwise', desc: 'Restricts to small steps.' },
    { id: 'PIVOT', label: 'Pivot', desc: 'Gravitates around a center pitch.' },
    { id: 'SEQUENTIAL', label: 'Sequential', desc: 'Repeats interval motifs.' },
    { id: 'RANDOM_WALK', label: 'Random', desc: 'Unpredictable Brownian motion.' },
];

export const MELODY2_BEHAVIORS = [
    { id: 'PARALLEL_3RD', label: 'Harmonize (3rds)', desc: 'Follows in parallel 3rds' },
    { id: 'PARALLEL_6TH', label: 'Harmonize (6ths)', desc: 'Follows in parallel 6ths' },
    { id: 'COUNTERPOINT', label: 'Counterpoint', desc: 'Moves in opposite direction' },
    { id: 'BASS_ROOTS', label: 'Bass Line', desc: 'Roots in lower octave' },
    { id: 'CALL_AND_RESPONSE', label: 'Call & Response', desc: 'Fills rhythmic gaps' },
    { id: 'OCTAVE_DOWN', label: 'Octave Down', desc: 'Doubles melody one octave lower' },
    { id: 'OSTINATO_ONLY', label: 'Polyrhythmic Ostinato', desc: 'Independent repeating loop' },
    { id: 'OBLIGATO', label: 'Obligato', desc: 'Ornamental decorative line' },
];

export const GROOVE_SUBDIVISION_OPTIONS = [
    { id: 'STRAIGHT', label: 'Straight (8ths)' },
    { id: 'STRAIGHT_SIXTEENTHS', label: 'Straight (16ths)' },
    { id: 'SWING_EIGHTHS', label: 'Swing 8ths' },
    { id: 'SWING_SIXTEENTHS', label: 'Swing 16ths' },
    { id: 'TRIPLET_GRID', label: 'Triplet Grid (12/8)' },
    { id: 'QUINTUPLET_GRID', label: 'Quintuplet Grid' }
];

export const RHYTHMIC_ARC_OPTIONS = [
    { id: 'EVEN', label: 'Even Density' },
    { id: 'RAMP_UP', label: 'Ramp Up (Sparse -> Dense)' },
    { id: 'RAMP_DOWN', label: 'Ramp Down (Dense -> Sparse)' },
    { id: 'PEAK_MIDDLE', label: 'Peak Middle (Sparse -> Dense -> Sparse)' },
    { id: 'VALLEY_MIDDLE', label: 'Valley Middle (Dense -> Sparse -> Dense)' }
];

export const PIVOT_CENTER_OPTIONS = [
    { id: 'V', label: 'Dominant (V)' },
    { id: 'III', label: 'Mediant (III / bIII)' }
];

export interface InstrumentDef {
    id: string;
    label: string;
    gmProgram: number; // General MIDI Program Change # (0-127)
    oscType: 'sine' | 'square' | 'sawtooth' | 'triangle';
    attack: number;
    decay: number;
    sustain: number;
    release: number;
    soundfont?: string; // Name in the gleitz soundfont repo
}

export const INSTRUMENT_DEFINITIONS: InstrumentDef[] = [
    { id: 'acoustic_grand', label: 'Acoustic Piano', gmProgram: 0, oscType: 'triangle', attack: 0.02, decay: 0.3, sustain: 0.4, release: 0.5, soundfont: 'acoustic_grand_piano' },
    { id: 'electric_piano', label: 'Electric Piano', gmProgram: 4, oscType: 'sine', attack: 0.02, decay: 0.2, sustain: 0.6, release: 0.4, soundfont: 'electric_piano_1' },
    { id: 'violin', label: 'Violin', gmProgram: 40, oscType: 'sawtooth', attack: 0.1, decay: 0.1, sustain: 0.8, release: 0.3, soundfont: 'violin' },
    { id: 'cello', label: 'Cello', gmProgram: 42, oscType: 'sawtooth', attack: 0.1, decay: 0.2, sustain: 0.7, release: 0.4, soundfont: 'cello' },
    { id: 'flute', label: 'Flute', gmProgram: 73, oscType: 'sine', attack: 0.05, decay: 0.1, sustain: 0.9, release: 0.2, soundfont: 'flute' },
    { id: 'acoustic_guitar', label: 'Acoustic Guitar', gmProgram: 24, oscType: 'triangle', attack: 0.02, decay: 0.3, sustain: 0.3, release: 0.2, soundfont: 'acoustic_guitar_nylon' },
    { id: 'overdrive_guitar', label: 'Distorted Guitar', gmProgram: 29, oscType: 'sawtooth', attack: 0.01, decay: 0.4, sustain: 0.5, release: 0.1, soundfont: 'overdriven_guitar' },
    { id: 'string_ensemble', label: 'String Ensemble', gmProgram: 48, oscType: 'sawtooth', attack: 0.3, decay: 0.5, sustain: 0.9, release: 0.5, soundfont: 'string_ensemble_1' },
    { id: 'harp', label: 'Orchestral Harp', gmProgram: 46, oscType: 'triangle', attack: 0.02, decay: 0.6, sustain: 0.1, release: 0.8, soundfont: 'orchestral_harp' },
    { id: 'trumpet', label: 'Trumpet', gmProgram: 56, oscType: 'sawtooth', attack: 0.05, decay: 0.1, sustain: 0.9, release: 0.1, soundfont: 'trumpet' },
    { id: 'sax', label: 'Alto Sax', gmProgram: 65, oscType: 'square', attack: 0.05, decay: 0.2, sustain: 0.8, release: 0.2, soundfont: 'alto_sax' },
    { id: 'clarinet', label: 'Clarinet', gmProgram: 71, oscType: 'square', attack: 0.05, decay: 0.1, sustain: 0.8, release: 0.1, soundfont: 'clarinet' },
    { id: 'choir', label: 'Choir Aahs', gmProgram: 52, oscType: 'sine', attack: 0.5, decay: 0.5, sustain: 1.0, release: 0.8, soundfont: 'choir_aahs' },
    { id: 'synth_lead', label: 'Synth Lead', gmProgram: 80, oscType: 'square', attack: 0.01, decay: 0.2, sustain: 0.8, release: 0.3, soundfont: 'lead_1_square' },
    { id: 'pad_new_age', label: 'New Age Pad', gmProgram: 88, oscType: 'sine', attack: 0.5, decay: 0.5, sustain: 0.8, release: 1.0, soundfont: 'pad_1_new_age' },
    { id: 'steel_drums', label: 'Steel Drums', gmProgram: 114, oscType: 'triangle', attack: 0.01, decay: 0.2, sustain: 0.3, release: 0.1, soundfont: 'steel_drums' },
    { id: 'acoustic_bass', label: 'Acoustic Bass', gmProgram: 32, oscType: 'triangle', attack: 0.05, decay: 0.3, sustain: 0.4, release: 0.4, soundfont: 'acoustic_bass' },
    { id: 'electric_bass', label: 'Electric Bass', gmProgram: 33, oscType: 'square', attack: 0.03, decay: 0.2, sustain: 0.6, release: 0.3, soundfont: 'electric_bass_finger' },
];

export const ROMAN_NUMERALS = [
    'I', 'II', 'III', 'IV', 'V', 'VI', 'VII',
    'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii',
    'bII', 'bIII', 'bVI', 'bVII',
    '#IV', '#V'
];

export const PROGRESSION_PRESETS = [
    { id: 'classic_major', label: 'Classic Major', sequence: ['I', 'IV', 'V', 'I'] },
    { id: 'classic_minor', label: 'Classic Minor', sequence: ['i', 'iv', 'V', 'i'] },
    { id: 'pop_axis', label: 'Pop Axis (I-V-vi-IV)', sequence: ['I', 'V', 'vi', 'IV'] },
    { id: 'doo_wop', label: 'Doo Wop (I-vi-IV-V)', sequence: ['I', 'vi', 'IV', 'V'] },
    { id: 'jazz_turnaround', label: 'Jazz Turnaround (ii-V-I)', sequence: ['ii', 'V', 'I', 'vi'] },
    { id: 'andalusian', label: 'Andalusian (i-bVII-bVI-V)', sequence: ['i', 'bVII', 'bVI', 'V'] },
    { id: 'royal_road', label: 'Royal Road (IV-V-iii-vi)', sequence: ['IV', 'V', 'iii', 'vi'] },
    { id: 'neo_soul', label: 'Neo Soul (IV-III-vi-I)', sequence: ['IV', 'III', 'vi', 'I'] },
    { id: 'modal_interchange', label: 'Modal Mix (I-bVI-bVII-I)', sequence: ['I', 'bVI', 'bVII', 'I'] },
    { id: 'secondary_dom', label: 'Secondary Dom (I-VI-II-V)', sequence: ['I', 'VI', 'II', 'V'] }
];

export const INTERVAL_STEPS = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
export const QA_BAR2_END_INDICES = [0, 2, 4, 6]; 

export const GENERIC_INTERVAL_WEIGHTS = [
    { val: 1, weight: 30 }, { val: -1, weight: 30 },
    { val: 2, weight: 15 }, { val: -2, weight: 15 },
    { val: 3, weight: 5 }, { val: -3, weight: 5 },
    { val: 4, weight: 2 }, { val: -4, weight: 2 },
    { val: 0, weight: 5 }
];
