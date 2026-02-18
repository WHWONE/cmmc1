
import { ChordEvent, CompositionConfig, NoteEvent } from '../../types';
import { HARMONY_PATTERNS, MIDI_TO_NOTE_NAME } from '../../constants';
import { applyGroove } from './utils';
import { 
    C_MAJOR_PALETTE, 
    STYLE_WEIGHTS, 
    DegreeName, 
    StyleName, 
    ChordTemplate, 
    C_MAJOR_ROOTS 
} from './harmonyConstants';

// --- TYPES & HELPERS ---

interface ChordCandidate {
    degree: DegreeName;
    template: ChordTemplate;
    baseCategoryWeight: number;
    score?: number;
}

interface MelodyProfile {
    anchorNotes: number[]; // MIDI numbers
    allNotes: number[];
}

// Convert config style string to our internal style key
const mapConfigStyleToInternal = (configStyle: string): StyleName => {
    switch(configStyle) {
        case 'BASIC': return 'basic';
        case 'POP': return 'pop';
        case 'JAZZ': return 'jazz';
        case 'R_AND_B': return 'neoSoul';
        case 'ALL': return 'all';
        default: return 'pop';
    }
};

// Map roman numeral string (from UI) to internal DegreeName
// Ensures case-insensitive mapping to the strict keys in C_MAJOR_PALETTE
const mapProgressionToDegree = (prog: string): DegreeName => {
    const p = prog || 'I';
    if (p === 'AUTO') return 'I';
    
    // Normalize: remove accidentals, uppercase
    const clean = p.replace(/[b#]/g, '').toUpperCase();
    
    switch (clean) {
        case 'I': return 'I';
        case 'II': return 'ii';
        case 'III': return 'iii';
        case 'IV': return 'IV';
        case 'V': return 'V';
        case 'VI': return 'vi';
        case 'VII': return 'vii';
        default: return 'I';
    }
};

const getMidiFromTemplate = (rootMidi: number, template: ChordTemplate): number[] => {
    return template.intervals.map(iv => rootMidi + iv);
};

// Voice Leading Cost (lower is better)
const getVoiceLeadingCost = (prevMidis: number[], currMidis: number[]): number => {
    if (!prevMidis || prevMidis.length === 0) return 0;
    
    // Simple centroid distance
    const centerPrev = prevMidis.reduce((a,b)=>a+b,0) / prevMidis.length;
    const centerCurr = currMidis.reduce((a,b)=>a+b,0) / currMidis.length;
    return Math.abs(centerPrev - centerCurr);
};

// --- SCORING FUNCTIONS ---

const scoreChordToneSupport = (candidateMidis: number[], profile: MelodyProfile): number => {
    let score = 0;
    const chordPCs = candidateMidis.map(m => m % 12);
    
    // Strong Anchor Match
    for (const note of profile.anchorNotes) {
        if (chordPCs.includes(note % 12)) score += 1.0;
        else score -= 0.2; // Slight penalty if anchor is non-chord-tone
    }
    
    return score;
};

const scoreTensions = (candidate: ChordCandidate, candidateMidis: number[], profile: MelodyProfile, style: StyleName): number => {
    let score = 0;
    const rootPC = candidateMidis[0] % 12;
    
    // Check if melody hits 9, 11, 13
    for (const note of profile.allNotes) {
        const interval = (note - rootPC + 12) % 12;
        
        // 9th (2 semitones)
        if (interval === 2) {
            if (candidate.template.intervals.some(iv => iv % 12 === 2)) score += 0.5; // Chord supports it
            else if (style === 'jazz' || style === 'neoSoul') score += 0.2; // Style implies we should add it
        }
        
        // 11th (5 semitones) - usually avoid on Major unless #11
        if (interval === 5) {
             // If chord has major 3rd, natural 11 is clash.
             const hasMaj3 = candidate.template.intervals.some(iv => iv % 12 === 4);
             if (hasMaj3 && !candidate.template.intervals.includes(5)) score -= 0.5; 
        }
    }
    return score;
};

// --- MAIN ENGINE ---

export const generateMelodyAwareChords = (
    config: CompositionConfig, 
    melodyEvents: NoteEvent[], 
    beatDuration: number
): ChordEvent[] => {
    if (!config.harmony) return [];

    const chords: ChordEvent[] = [];
    const keyCenter = config.keyCenter; // 0=C, 1=C#, etc.
    const styleName = mapConfigStyleToInternal(config.chordStyle);
    const weights = STYLE_WEIGHTS[styleName];
    
    // Default Progression if AUTO
    const defaultProgression = ['I', 'V', 'vi', 'IV'];

    // Harmony Rhythm settings
    const pattern = HARMONY_PATTERNS.find(p => p.id === config.harmonyRhythm) || HARMONY_PATTERNS[0];
    const steps = pattern.steps;
    const gridSize = pattern.gridSize;
    const stepSizeBeats = 4.0 / gridSize;

    // State
    let prevVoicing: number[] = [];

    // Iterate 4 Bars
    for (let bar = 0; bar < 4; bar++) {
        const barStartBeat = bar * 4;
        const barEndBeat = barStartBeat + 4;

        // 1. Build Melody Profile
        const barNotes = melodyEvents.filter(e => {
            const b = e.startTime / beatDuration;
            return b >= barStartBeat && b < barEndBeat;
        });

        const anchorNotes: number[] = [];
        const allNotes: number[] = [];
        
        barNotes.forEach(e => {
            allNotes.push(e.midi);
            // Anchor if on strong beat (1 or 3) or long duration (> 1 beat)
            const localBeat = (e.startTime / beatDuration) % 4;
            const isStrongBeat = Math.abs(localBeat % 2) < 0.1; 
            if (isStrongBeat || e.duration >= beatDuration) {
                anchorNotes.push(e.midi);
            }
        });
        
        const profile: MelodyProfile = { anchorNotes, allNotes };

        // 2. Determine Degree
        let progSymbol = config.progression[bar] || 'AUTO';
        if (progSymbol === 'AUTO') progSymbol = defaultProgression[bar];
        const degree = mapProgressionToDegree(progSymbol);
        
        // Handle Accidentals (bVI, #IV) from the symbol string
        let accidentalOffset = 0;
        if (progSymbol.includes('b')) accidentalOffset = -1;
        if (progSymbol.includes('#')) accidentalOffset = 1;
        
        // 3. Generate Candidates
        const degreeData = C_MAJOR_PALETTE[degree];
        if (!degreeData) {
            console.warn(`Missing palette data for degree: ${degree} (derived from ${progSymbol})`);
            continue; 
        }
        
        const candidates: ChordCandidate[] = [];
        
        (['plainTriads', 'colorTriads', 'seventhChords', 'extensions', 'alteredBorrowed'] as const).forEach(cat => {
            const catWeight = weights[cat];
            if (catWeight <= 0) return;
            
            degreeData[cat].forEach(template => {
                candidates.push({
                    degree,
                    template,
                    baseCategoryWeight: catWeight
                });
            });
        });

        // 4. Calculate Root Pitch
        // Note: C_MAJOR_ROOTS is relative to C=0. We must add config.keyCenter.
        const degreeRootInterval = C_MAJOR_ROOTS[degree] || 0;
        // Include accidental offset in the root calculation
        const rootMidi = 48 + ((keyCenter + degreeRootInterval + accidentalOffset + 12) % 12); // Base C3 + offset

        // 5. Score Candidates
        let bestCandidate: ChordCandidate | null = null;
        let maxScore = -Infinity;

        candidates.forEach(cand => {
            const midis = getMidiFromTemplate(rootMidi, cand.template);
            
            const melodyScore = scoreChordToneSupport(midis, profile);
            const tensionScoreVal = scoreTensions(cand, midis, profile, styleName);
            const vlCost = getVoiceLeadingCost(prevVoicing, midis);
            
            // Formula
            // Score = (CategoryWeight * 2) + MelodyScore + TensionScore - (VoiceLeading * 0.1)
            const finalScore = (cand.baseCategoryWeight * 3) 
                             + (melodyScore * 1.5) 
                             + (tensionScoreVal * 1.0) 
                             - (vlCost * 0.05);

            cand.score = finalScore;

            if (finalScore > maxScore) {
                maxScore = finalScore;
                bestCandidate = cand;
            }
        });

        // 6. Select & Voice
        // Probabilistic selection could go here, for now using MAX
        const chosen = bestCandidate || candidates[0];
        
        if (!chosen) continue; // Safety

        // Realize Voicing (Basic Inversion Optimization)
        let rawMidis = getMidiFromTemplate(rootMidi, chosen.template);
        
        // Simple heuristic: keep voicing between 48 (C3) and 72 (C5) if possible
        // Or minimize movement from prevVoicing
        const optimizeOctave = (notes: number[], targetCenter: number = 60) => {
             const center = notes.reduce((a,b)=>a+b,0)/notes.length;
             if (center < targetCenter - 6) return notes.map(n => n + 12);
             if (center > targetCenter + 6) return notes.map(n => n - 12);
             return notes;
        };
        
        let finalMidis = optimizeOctave(rawMidis, prevVoicing.length > 0 ? (prevVoicing.reduce((a,b)=>a+b,0)/prevVoicing.length) : 60);
        
        // Apply Voicing Type from Config (Simple Open/Close/Inversions)
        if (config.voicingType === 'SPREAD' || config.voicingType === 'OPEN') {
             // Drop 2: take second highest note and drop octave
             if (finalMidis.length >= 4) {
                 const sorted = [...finalMidis].sort((a,b)=>a-b);
                 const dropNote = sorted[sorted.length - 2];
                 finalMidis = sorted.filter(n => n !== dropNote).concat([dropNote - 12]);
             }
        }
        
        finalMidis.sort((a,b) => a - b);
        prevVoicing = finalMidis;

        // 7. Apply to Rhythm Grid
        // We use the pattern logic from the old engine to chop this chord
        for (let s = 0; s < steps.length; s++) {
            if (steps[s] === 1) {
                const stepStartBeat = barStartBeat + (s * stepSizeBeats);
                
                // Calculate Duration (same logic as old engine)
                let durationBeats = config.harmonyNoteLength > 0 ? config.harmonyNoteLength : 0;
                if (durationBeats === 0) {
                     // Sustain logic
                     let stepsUntilNext = 1;
                     for (let nextS = s + 1; nextS < steps.length; nextS++) {
                         if (steps[nextS] === 1) break;
                         stepsUntilNext++;
                     }
                     if (s + stepsUntilNext >= steps.length) stepsUntilNext = steps.length - s;
                     durationBeats = stepsUntilNext * stepSizeBeats;
                     durationBeats *= 0.95; // articulation gap
                }

                // Groove
                const localSubdivision = gridSize === 12 ? 'TRIPLET_GRID' : config.subdivisionMode;
                const groovedStartBeat = applyGroove(stepStartBeat, localSubdivision, config.microTimingRatio);
                const offsetSec = (config.grooveOffsets.harmony || 0) / 1000;
                
                chords.push({
                    midis: finalMidis,
                    noteNames: finalMidis.map(m => MIDI_TO_NOTE_NAME[m] || 'C'),
                    startTime: (groovedStartBeat * beatDuration) + offsetSec,
                    duration: durationBeats * beatDuration,
                    velocity: 0.7 * (s === 0 ? 1.0 : 0.9), // Accent on 1
                    type: chosen.template.absolute
                });
            }
        }
    }

    return chords;
};
