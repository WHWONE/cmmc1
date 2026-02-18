
import { ChordEvent, NoteEvent, CompositionConfig } from '../../types';
import { MIDI_TO_NOTE_NAME } from '../../constants';
import { FingerOffset } from './humanizerConstants';

// --- 8-MODULE ARPEGGIATOR ENGINE ---

/**
 * 1. Accel/Decel Curve
 *    Computes a factor based on position in the arpeggio.
 *    accel > 0: Speed up (later steps shorter)
 *    accel < 0: Slow down (later steps longer)
 */
const getAccelFactor = (index: number, totalNotes: number, accel: number): number => {
    if (totalNotes <= 1 || accel === 0) return 1.0;
    const progress = index / (totalNotes - 1); // 0 to 1
    // If accel is +0.3:
    // progress 0 (start) -> 1 + 0.3*(-0.5) = 0.85 (shorter step?) NO, we want slow->fast
    // Actually, 'speed up' means duration decreases.
    // Factor > 1 means Slower. Factor < 1 means Faster.
    // So if accel > 0 (speed up), we want start factor > 1, end factor < 1.
    // Let's model: 1 - accel * (progress - 0.5)
    // If accel=0.4:
    // p=0 -> 1 - 0.4(-0.5) = 1.2 (Slower)
    // p=1 -> 1 - 0.4(0.5) = 0.8 (Faster)
    return 1 - (accel * (progress - 0.5));
};

/**
 * 2. Rubato Curve (S-Shape)
 *    Standard "expressive" curve: slow start, fast middle, slow end.
 *    Uses Sine 0..PI
 */
const getRubatoFactor = (index: number, totalNotes: number, strength: number): number => {
    if (totalNotes <= 1 || strength === 0) return 1.0;
    const x = index / (totalNotes - 1);
    const s = Math.sin(Math.PI * x); // 0 -> 1 -> 0
    // Middle (s=1) should be fastest (factor < 1 OR factor=1 depending on baseline)
    // Ends (s=0) should be slowest (factor > 1)
    // Formula: 1 + strength * (1 - s)
    // If strength=0.5:
    // Ends (s=0) -> 1.5 (Slow)
    // Middle (s=1) -> 1.0 (Normal)
    return 1 + strength * (1 - s);
};

/**
 * 3. Interval Awareness
 *    Wider intervals add time.
 */
const getIntervalDelay = (prevMidi: number, currMidi: number, msPerSemitone: number): number => {
    if (msPerSemitone === 0) return 0;
    const semitones = Math.abs(currMidi - prevMidi);
    return semitones * msPerSemitone;
};

/**
 * 4. Structural Gap (Hand Shifts)
 *    Adds delay if interval is large (>= 9 semitones)
 */
const getStructuralGap = (prevMidi: number, currMidi: number, gapMs: number): number => {
    if (gapMs === 0) return 0;
    const semitones = Math.abs(currMidi - prevMidi);
    return semitones >= 9 ? gapMs : 0;
};

/**
 * 5. Directional Bias
 *    Upward runs might slow down at the top.
 */
const getDirectionFactor = (index: number, totalNotes: number, direction: number, strength: number): number => {
    if (strength === 0 || totalNotes <= 1) return 1.0;
    const x = index / (totalNotes - 1);
    
    // If going UP (dir=1), slow down at end (x=1) -> Factor > 1
    if (direction > 0) {
        return 1 + (strength * x);
    } 
    // If going DOWN (dir=-1), maybe slow at start? Or uniform?
    // Let's mirror: slow start (gravity) then accelerate? 
    // Or just slow at bottom?
    // Standard approach: Slowing into the landing is common.
    else {
        return 1 + (strength * (1 - x));
    }
};

/**
 * 6. Groove Pattern
 *    Cyclic multipliers.
 */
const getGrooveFactor = (index: number, pattern: number[]): number => {
    if (!pattern || pattern.length === 0) return 1.0;
    return pattern[index % pattern.length];
};

/**
 * 7. Hand Split & Finger Offsets
 *    Simple Logic: Split at Middle C (60) usually, or use TwoHandProfile if available.
 *    Here we use a simple heuristic if no profile provided.
 */
const getHandAndFingerOffset = (
    midi: number, 
    notesSorted: number[], 
    lhOffsetMs: number
): { hand: 'LH' | 'RH', offset: number } => {
    
    const isLH = midi < 60; // Simple split
    const handOffset = isLH ? lhOffsetMs : 0;
    
    // Finger simulation (Simple)
    // RH: Thumb(1) early (-10), Pinky(5) late (+7)
    // LH: Pinky(5) early (-10), Thumb(1) late (+7)
    
    // Determine relative position in hand group to guess finger
    // This is a rough heuristic since we don't have real fingering algo
    let fingerOffset = 0;
    // Just apply small random variance to simulate fingers if not rigorous
    // Or use the simplified table from previous Humanizer logic
    
    // Simplified:
    if (isLH) {
        // Lower notes in LH are likely pinky (early)
        if (midi < 48) fingerOffset = -5;
        else if (midi > 55) fingerOffset = 5; // Thumb
    } else {
        // RH
        if (midi < 64) fingerOffset = -5; // Thumb
        else if (midi > 80) fingerOffset = 5; // Pinky
    }

    return { hand: isLH ? 'LH' : 'RH', offset: handOffset + fingerOffset };
};

/**
 * 8. Velocity Timing
 *    Louder notes come earlier.
 */
const getVelocityTimingShift = (velocity: number, strength: number): number => {
    // velocity 0..1
    // 1.0 -> early (-0.5 * str)
    // 0.0 -> late (+0.5 * str)
    return (0.5 - velocity) * strength;
};


export const generateArpeggioNotes = (
    chord: ChordEvent, 
    config: CompositionConfig
): NoteEvent[] => {
    const arpConfig = config.arpConfig;
    const baseStepFraction = arpConfig.baseStepFraction || 0.25;
    const beatDur = 60 / config.bpm;
    const baseStepMs = (baseStepFraction * beatDur) * 1000;
    
    // 1. Sort Notes (Assume Upward for now, can be complex later)
    let notes = [...chord.midis].sort((a,b) => a-b);
    
    // Repeat for duration?
    // Calculate how many steps fit in the chord duration
    const chordDurMs = chord.duration * 1000;
    const totalSteps = Math.floor(chordDurMs / baseStepMs);
    
    // Fill pattern (Up, Down, UpDown, etc.) - Defaulting to UP looping for now
    let expandedMidis: number[] = [];
    for(let i=0; i<totalSteps; i++) {
        expandedMidis.push(notes[i % notes.length]);
    }
    
    // If just one note, return simple
    if (expandedMidis.length === 0) return [];

    const direction = 1; // Up
    const resultEvents: NoteEvent[] = [];
    let currentTimeMs = chord.startTime * 1000;

    for (let i = 0; i < expandedMidis.length; i++) {
        const midi = expandedMidis[i];
        const prevMidi = i > 0 ? expandedMidis[i-1] : midi;
        
        // --- CALCULATE DELAY FOR *NEXT* STEP (Not this one, this one sits at currentTimeMs) ---
        // But we apply offsets to *this* note's start time.
        
        // A. Apply Time Offsets to the Note Onset (Hand, Finger, Velocity)
        const { offset: handFingerOffset } = getHandAndFingerOffset(midi, expandedMidis, arpConfig.twoHandOffsetMs);
        const velOffset = getVelocityTimingShift(chord.velocity, arpConfig.velocityTimingStrength);
        
        const actualStartMs = currentTimeMs + handFingerOffset + velOffset;
        
        // Create Event
        resultEvents.push({
            noteName: MIDI_TO_NOTE_NAME[midi] || "C3",
            midi: midi,
            duration: (baseStepMs * 0.9) / 1000, // Slightly detached by default
            startTime: actualStartMs / 1000,
            velocity: chord.velocity,
            trackId: 3 // Harmony Track
        });

        // B. Calculate Step Duration to Next Note
        const accel = getAccelFactor(i, expandedMidis.length, arpConfig.accel);
        const rubato = getRubatoFactor(i, expandedMidis.length, arpConfig.rubatoStrength);
        const groove = getGrooveFactor(i, arpConfig.groovePattern);
        const dir = getDirectionFactor(i, expandedMidis.length, direction, arpConfig.directionBiasStrength);
        
        // Multiplicative factors on the base grid
        let stepSize = baseStepMs * accel * rubato * groove * dir;
        
        // Additive factors
        const intervalDelay = getIntervalDelay(prevMidi, midi, arpConfig.intervalFactorMs);
        const structGap = getStructuralGap(prevMidi, midi, arpConfig.structuralGapMs);
        
        stepSize += (intervalDelay + structGap);
        
        // Advance time
        currentTimeMs += stepSize;
    }

    return resultEvents;
};
