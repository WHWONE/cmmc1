import { ChordEvent, NoteEvent, CompositionConfig } from '../../types';
import { HARMONY_PATTERNS, MIDI_TO_NOTE_NAME } from '../../constants';
import { parseChordSymbol, applyGroove } from './utils';

// INTERNAL HELPERS
const getVoiceLeadingCost = (prev: number[], current: number[]): number => {
  const p = [...prev].sort((a,b) => a-b);
  const c = [...current].sort((a,b) => a-b);
  const len = Math.min(p.length, c.length);
  let movement = 0;
  for(let i=0; i<len; i++) {
     movement += Math.abs(p[i] - c[i]);
  }
  if (Math.abs(p[0] - c[0]) > 12) movement += 5;
  return movement;
};

export const generateChords = (
  config: CompositionConfig, 
  melodyEvents: NoteEvent[], 
  scalePool: number[],
  beatDuration: number
): ChordEvent[] => {
  if (!config.harmony) return [];

  // Note: scalePool here is specific to chord range (e.g., 36-84) passed from composer
  const chordBasePool = scalePool;
  const chords: ChordEvent[] = [];
  const bars = 4;
  const beatsPerBar = 4;
  
  let previousVoicing: number[] | null = null;
  
  // LOOKUP THE PATTERN (defaults to SUSTAINED if missing)
  const pattern = HARMONY_PATTERNS.find(p => p.id === config.harmonyRhythm) || HARMONY_PATTERNS[0];
  const gridSize = pattern.gridSize;
  const patternSteps = pattern.steps;

  for (let bar = 0; bar < bars; bar++) {
    const barStartBeat = bar * beatsPerBar;
    const barEndBeat = (bar + 1) * beatsPerBar;
    
    // Calculate Melody Centroid for Voice Leading Awareness
    const notesInBar = melodyEvents.filter(e => {
        const noteBeat = e.startTime / beatDuration;
        return noteBeat >= barStartBeat && noteBeat < barEndBeat;
    });

    const melodyAvgPitch = notesInBar.length > 0 
        ? notesInBar.reduce((sum, n) => sum + n.midi, 0) / notesInBar.length 
        : 60; // Default C4 if no notes

    // Determine general melody direction (simple trend)
    let melodyDirection = 0; // 0 = static, 1 = up, -1 = down
    if (notesInBar.length >= 2) {
        const first = notesInBar[0].midi;
        const last = notesInBar[notesInBar.length - 1].midi;
        melodyDirection = last > first ? 1 : last < first ? -1 : 0;
    }

    let fixedChordSymbol = config.progression && config.progression[bar] !== 'AUTO' 
        ? config.progression[bar] 
        : null;

    let bestChordNotes: number[] = [];
    
    // --- OVERRIDE FOR PIVOT RESOLUTION (V -> I) in Bar 4 (Index 3) ---
    const isPivotResolution = (config.contour === 'PIVOT' && bar === 3 && config.progression[bar] === 'AUTO');
    
    const resolveSymbol = (beatInBar: number): string | null => {
        if (!isPivotResolution) return fixedChordSymbol;
        // Minor/Major logic
        const isMinor = config.scale.includes('MINOR') || config.scale === 'DORIAN';
        if (beatInBar < 2) return 'V';
        return isMinor ? 'i' : 'I';
    };

    const getVoicingForSymbol = (symbol: string | null): number[] => {
        if (symbol) {
            const { rootInterval, quality } = parseChordSymbol(symbol);
            const absRootPitchClass = (config.keyCenter + rootInterval) % 12;
            let rootMidi = 48 + absRootPitchClass;
            if (rootMidi < 48) rootMidi += 12; 

            let intervals = [0, 4, 7]; 
            if (quality === 'min') intervals = [0, 3, 7];
            if (quality === 'dim') intervals = [0, 3, 6];
            if (quality === 'aug') intervals = [0, 4, 8];
            if (quality === 'sus2') intervals = [0, 2, 7];
            if (quality === 'sus4') intervals = [0, 5, 7];

            let notes = intervals.map(iv => rootMidi + iv);

            if (config.chordStyle === 'JAZZ' || config.chordStyle === 'R_AND_B') {
                let seventhIv = 10; 
                if (quality === 'maj') seventhIv = 11;
                if (quality === 'dim') seventhIv = 9;
                if (quality === 'maj' && symbol === 'V') seventhIv = 10; 
                if (!['sus2', 'sus4'].includes(quality)) {
                    notes.push(rootMidi + seventhIv);
                }
            }
            return notes;
        } 
        
        // AUTO GENERATION
        const prominentMidis = notesInBar
            .filter(e => {
                const noteBeat = (e.startTime / beatDuration) % 4; 
                return Math.abs(noteBeat % 1) < 0.1 || Math.abs(noteBeat - 2) < 0.1 || e.duration > beatDuration;
            })
            .map(e => e.midi);
        
        const targetMidis = prominentMidis.length > 0 ? prominentMidis : notesInBar.map(e => e.midi);

        let bestScore = -1;
        let notes = [chordBasePool[0], chordBasePool[2], chordBasePool[4]]; 

        const potentialRoots = chordBasePool.filter(n => n >= 48 && n <= 60);

        for (const root of potentialRoots) {
            const rootIdx = chordBasePool.indexOf(root);
            if (rootIdx === -1 || rootIdx + 6 >= chordBasePool.length) continue;
            
            const second = chordBasePool[rootIdx + 1];
            const third = chordBasePool[rootIdx + 2];
            const fourth = chordBasePool[rootIdx + 3];
            const fifth = chordBasePool[rootIdx + 4];
            const sixth = chordBasePool[rootIdx + 5];
            const seventh = chordBasePool[rootIdx + 6];

            const hasSecond = targetMidis.some(m => (m % 12) === (second % 12));
            const hasThird = targetMidis.some(m => (m % 12) === (third % 12));
            const hasFourth = targetMidis.some(m => (m % 12) === (fourth % 12));
            const hasSixth = targetMidis.some(m => (m % 12) === (sixth % 12));
            const hasSeventh = targetMidis.some(m => (m % 12) === (seventh % 12));

            let chordNotes: number[] = [root, third, fifth];
            let isSus = false;

            // Suspended Logic
            if (hasFourth && !hasThird) {
                chordNotes = [root, fourth, fifth]; // Sus4
                isSus = true;
            } else if (hasSecond && !hasThird && !hasFourth) {
                chordNotes = [root, second, fifth]; // Sus2
                isSus = true;
            }

            // Extensions based on Style and Context
            if (config.chordStyle === 'JAZZ' || config.chordStyle === 'R_AND_B') {
                chordNotes.push(seventh); // Always add 7th for Jazz
                if ((hasSecond || config.chordStyle === 'JAZZ') && !isSus) {
                    if (!chordNotes.includes(second)) chordNotes.push(second);
                }
            } else if (config.chordStyle === 'POP') {
                if (hasSecond && hasThird) chordNotes.push(second);
                if (hasSixth && !hasSeventh) chordNotes.push(sixth);
                if (hasSeventh && !hasSixth) chordNotes.push(seventh);
            } else {
                 if (hasSeventh && !hasSixth && !isSus) chordNotes.push(seventh);
            }

            let score = 0;
            for (const tMidi of targetMidis) {
                for (const cMidi of chordNotes) {
                    if ((tMidi % 12) === (cMidi % 12)) score += 2; 
                }
                if (!isSus && chordNotes.includes(third)) {
                    if ((tMidi % 12) === (fourth % 12)) score -= 1; 
                }
            }
            const isTonic = (root % 12) === (config.keyCenter % 12);
            if (isTonic && (bar === 0 || bar === 3)) score += 2;

            if (score > bestScore) {
                bestScore = score;
                notes = chordNotes;
            }
        }
        return notes;
    };
    
    // Optimize Voicing Wrapper
    const optimizeVoicing = (baseNotes: number[]): number[] => {
        const chordPCs = baseNotes.map(n => n % 12).sort((a,b) => a-b);
        let candidates: number[][] = [];
        
        // SPREAD / OPEN LOGIC (Specific Wide Voicing)
        if (config.voicingType === 'OPEN' || config.voicingType === 'SPREAD') {
            for (let octave = 3; octave <= 4; octave++) {
                const r = chordPCs[0] + (octave * 12);
                const fifth = chordPCs[2] + (octave * 12); 
                const thirdUp = chordPCs[1] + ((octave + 1) * 12);
                if (r >= 40 && thirdUp <= 75) {
                    candidates.push([r, fifth, thirdUp]);
                }
            }
        } else {
            // CLOSE / AUTO / ROOT / INVERSIONS (Standard Closed Candidates)
            for (let i = 0; i < chordPCs.length; i++) {
                const rotatedPCs = [...chordPCs.slice(i), ...chordPCs.slice(0, i)];
                for (let octave = 3; octave <= 4; octave++) {
                    let baseVal = (octave * 12) + rotatedPCs[0];
                    if (baseVal < 45) baseVal += 12;
                    if (baseVal > 64) continue;

                    const candidate: number[] = [baseVal];
                    let lastNote = baseVal;
                    let valid = true;

                    for (let j = 1; j < rotatedPCs.length; j++) {
                        const pc = rotatedPCs[j];
                        let nextNote = lastNote + 1;
                        while (nextNote % 12 !== pc) nextNote++;
                        if (nextNote > 74) { valid = false; break; }
                        candidate.push(nextNote);
                        lastNote = nextNote;
                    }
                    if (valid) candidates.push(candidate);
                }
            }
        }

        // Filtering for Specific Closed Voicings
        if (config.voicingType !== 'AUTO' && config.voicingType !== 'OPEN' && config.voicingType !== 'SPREAD' && config.voicingType !== 'CLOSE') {
            const rootPC = baseNotes[0] % 12;
            const thirdPC = baseNotes[1] % 12;
            const fifthPC = baseNotes[2] % 12;
            let targetBassPC = -1;
            if (config.voicingType === 'ROOT') targetBassPC = rootPC;
            if (config.voicingType === 'INV_1') targetBassPC = thirdPC;
            if (config.voicingType === 'INV_2') targetBassPC = fifthPC;
            if (targetBassPC !== -1) {
                const filtered = candidates.filter(c => (c[0] % 12) === targetBassPC);
                if (filtered.length > 0) candidates = filtered;
            }
        }

        let chosen = candidates[0] || baseNotes; 
        
        if (previousVoicing && candidates.length > 0) {
            let minCost = Infinity;
            for (const cand of candidates) {
                let cost = getVoiceLeadingCost(previousVoicing, cand);
                const candAvg = cand.reduce((a,b)=>a+b,0)/cand.length;
                const candTop = Math.max(...cand);
                if (Math.abs(candAvg - melodyAvgPitch) < 5) cost += 5; 
                if (candTop > melodyAvgPitch - 2) cost += 10; 
                const prevAvg = previousVoicing.reduce((a,b)=>a+b,0)/previousVoicing.length;
                const chordDirection = candAvg > prevAvg ? 1 : candAvg < prevAvg ? -1 : 0;
                if (melodyDirection !== 0 && chordDirection !== 0) {
                     if (melodyDirection !== chordDirection) cost -= 3; 
                     else cost += 2; 
                }
                if (cost < minCost) {
                    minCost = cost;
                    chosen = cand;
                }
            }
        }
        return chosen;
    };

    // Calculate Primary Voicing for the bar (Beat 0)
    let currentSymbol = resolveSymbol(0);
    bestChordNotes = getVoicingForSymbol(currentSymbol);
    let currentVoicing = optimizeVoicing(bestChordNotes);
    previousVoicing = currentVoicing;

    // If Spontaneous, we randomly mutate the steps for this bar
    let activeSteps = [...patternSteps];
    if (config.harmonyRhythm === 'SPONTANEOUS') {
         // Reset
         activeSteps = new Array(16).fill(0);
         activeSteps[0] = 1; // Always hit 1
         // Add 1-3 random hits
         const hits = 1 + Math.floor(Math.random() * 3);
         for(let h=0; h<hits; h++) {
             const randStep = Math.floor(Math.random() * 16);
             activeSteps[randStep] = 1;
         }
    }

    const stepSizeBeats = 4.0 / gridSize; 

    for (let s = 0; s < activeSteps.length; s++) {
        if (activeSteps[s] === 1) {
            const stepStartBeat = s * stepSizeBeats;
            
            // Check if symbol changed mid-bar (Pivot Logic)
            const newSymbol = resolveSymbol(stepStartBeat);
            if (newSymbol !== currentSymbol) {
                 currentSymbol = newSymbol;
                 const newNotes = getVoicingForSymbol(newSymbol);
                 currentVoicing = optimizeVoicing(newNotes);
                 previousVoicing = currentVoicing;
            }

            // Calculate Duration
            let durationBeats = config.harmonyNoteLength > 0 ? config.harmonyNoteLength : 0;
            
            if (durationBeats === 0) {
                // Auto Duration: Sustain until next hit or end of bar
                let stepsUntilNext = 1;
                for (let nextS = s + 1; nextS < activeSteps.length; nextS++) {
                    if (activeSteps[nextS] === 1) break;
                    stepsUntilNext++;
                }
                // If it's the last hit, sustain to end of bar
                if (s + stepsUntilNext >= activeSteps.length) {
                    stepsUntilNext = activeSteps.length - s;
                }
                durationBeats = stepsUntilNext * stepSizeBeats;
                
                // Slight gap for articulation unless legate is desired
                durationBeats *= 0.95;
            }

            // Apply Groove
            // Hybrid Grid Logic: If pattern is ternary (12), force TRIPLET_GRID mode locally
            const localSubdivision = gridSize === 12 ? 'TRIPLET_GRID' : config.subdivisionMode;
            
            const groovedStartBeat = applyGroove(barStartBeat + stepStartBeat, localSubdivision, config.microTimingRatio);
            const groovedStartTime = groovedStartBeat * beatDuration;
            const offsetSec = (config.grooveOffsets.harmony || 0) / 1000;

            chords.push({
                midis: currentVoicing,
                noteNames: currentVoicing.map(m => MIDI_TO_NOTE_NAME[m] || 'C3'),
                startTime: groovedStartTime + offsetSec,
                duration: durationBeats * beatDuration,
                velocity: 0.7 * (stepStartBeat === 0 ? 1 : 0.9) // Accent on 1
            });
        }
    }
  }

  return chords;
};