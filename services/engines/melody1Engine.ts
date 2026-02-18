import { NoteEvent, CompositionConfig } from '../../types';
import { 
  MIDI_TO_NOTE_NAME, 
  NOTE_NAME_TO_MIDI,
  INTERVAL_STEPS
} from '../../constants';
import { randomItem, lerp, applyGroove, parseChordSymbol } from './utils';

export const generateMelody1 = (
    config: CompositionConfig, 
    rhythmSequence: number[],
    scalePool: number[]
): NoteEvent[] => {
  const beatDuration = 60 / config.bpm;
  const minMidi = NOTE_NAME_TO_MIDI[config.minNote];
  const maxMidi = NOTE_NAME_TO_MIDI[config.maxNote];
  const getPoolIndex = (midi: number) => scalePool.indexOf(midi);

  // 1. Calculate Pivot Center
  const rangeSpan = maxMidi - minMidi;
  let pivotCenterMidi = minMidi + (rangeSpan / 2); // default
  
  if (config.contour === 'PIVOT') {
      const rootPitch = config.keyCenter;
      let interval = 7; // Default V
      if (config.pivotCenter === 'III') {
          const scaleName = config.scale || 'MAJOR';
          const isMinorish = scaleName.includes('MINOR') || scaleName === 'DORIAN' || scaleName === 'BLUES';
          interval = isMinorish ? 3 : 4;
      }
      
      const targetPC = (rootPitch + interval) % 12;
      const middleRange = minMidi + (rangeSpan / 2);
      let bestDiff = Infinity;
      let bestCand = middleRange;
      
      const candidates = scalePool.filter(n => (n % 12) === targetPC);
      if (candidates.length > 0) {
          candidates.forEach(c => {
             const diff = Math.abs(c - middleRange);
             if (diff < bestDiff) { bestDiff = diff; bestCand = c; }
          });
          pivotCenterMidi = bestCand;
      } else {
        pivotCenterMidi = middleRange;
      }
  }

  // Helper for Start/End selection
  const pickRandomChordTone = (barIndex: number, filterFn?: (m: number) => boolean) => {
      let symbol = config.progression[barIndex];
      if (!symbol || symbol === 'AUTO') {
          const isMinor = config.scale.includes('MINOR') || config.scale === 'DORIAN';
          symbol = isMinor ? 'i' : 'I';
      }

      const { rootInterval, quality } = parseChordSymbol(symbol);
      const rootPC = (config.keyCenter + rootInterval) % 12;
      let intervals = [0, 4, 7]; 
      if (quality === 'min') intervals = [0, 3, 7];
      if (quality === 'dim') intervals = [0, 3, 6];
      if (quality === 'aug') intervals = [0, 4, 8];

      const allowedPCs = intervals.map(iv => (rootPC + iv) % 12);
      let validNotes = scalePool.filter(midi => allowedPCs.includes(midi % 12));

      if (filterFn) {
          validNotes = validNotes.filter(filterFn);
      }

      if (validNotes.length > 0) return randomItem(validNotes);
      if (filterFn) {
           const fallback = scalePool.filter(filterFn);
           if (fallback.length > 0) return randomItem(fallback);
      }
      return scalePool[Math.floor(scalePool.length/2)];
  };

  let firstMidi = NOTE_NAME_TO_MIDI[config.firstNote];
  if (!config.useFirstNote) {
      if (config.contour === 'PIVOT') {
           firstMidi = pickRandomChordTone(0, (m) => Math.abs(m - pivotCenterMidi) <= 4);
      } else {
           firstMidi = pickRandomChordTone(0);
      }
  }

  let lastMidi = NOTE_NAME_TO_MIDI[config.lastNote];
  if (!config.useLastNote) {
       if (config.contour === 'PIVOT') {
           lastMidi = pickRandomChordTone(3, (m) => Math.abs(m - pivotCenterMidi) <= 4);
       } else {
           lastMidi = pickRandomChordTone(3);
       }
  }

  const events: NoteEvent[] = [];
  let currentMidi = firstMidi;
  const intervalHistory: number[] = []; 
  let previousInterval = 0;
  let scaleDirection = 1;

  if (!scalePool.includes(currentMidi)) {
    currentMidi = scalePool.reduce((prev, curr) => Math.abs(curr - firstMidi) < Math.abs(prev - firstMidi) ? curr : prev);
  }

  let cumulativeBeats = 0;
  const contrast = config.contourContrast ?? 1.0;

  for (let i = 0; i < rhythmSequence.length; i++) {
    const rawDuration = rhythmSequence[i];
    const isRest = rawDuration < 0 || rawDuration === 0.0;
    const durationBeats = Math.abs(isRest && rawDuration === 0.0 ? 0.5 : rawDuration);
    
    const groovedStartBeat = applyGroove(cumulativeBeats, config.subdivisionMode, config.microTimingRatio);
    const trackOffset = (config.grooveOffsets.melody1 || 0) / 1000;
    const startTimeSeconds = (groovedStartBeat * beatDuration) + trackOffset;

    let durationMultiplier = 0.95;
    if (config.staccato) durationMultiplier = 0.4;
    else if (config.legato) durationMultiplier = 1.05;

    const durationSeconds = durationBeats * beatDuration * durationMultiplier;
    
    if (isRest) {
      cumulativeBeats += durationBeats;
      continue;
    }
    
    const noteStartBeat = cumulativeBeats;
    const noteEndBeat = cumulativeBeats + durationBeats;
    const isBar2End = (noteEndBeat >= 7.5 && noteEndBeat <= 8.5); 
    const isVeryLast = (i === rhythmSequence.length - 1 || noteEndBeat >= 15.5);

    let nextMidi = currentMidi;
    const prevMidi = currentMidi;

    if (i === 0) {
      nextMidi = currentMidi; 
    } else {
      if (isVeryLast) {
        nextMidi = lastMidi;
        if (!scalePool.includes(nextMidi)) {
           nextMidi = scalePool.reduce((prev, curr) => Math.abs(curr - lastMidi) < Math.abs(prev - lastMidi) ? curr : prev);
        }
      } else if (config.contour === 'QA' && isBar2End) {
         const travelCandidates = scalePool.filter(n => {
            const index = scalePool.indexOf(n);
            return index % 2 !== 0; 
         });
         if (travelCandidates.length > 0) {
            nextMidi = travelCandidates.reduce((prev, curr) => Math.abs(curr - prevMidi) < Math.abs(prev - prevMidi) ? curr : prev);
         }
      } else {
        let availableIntervals: number[] = [];

        if (config.contour === 'BLEND') {
           const weights: Record<number, number> = {};
           for (let k = -7; k <= 7; k++) weights[k] = 1.0;
           weights[0] = 0.2;

           const active = config.activeBlendContours;
           const getIntensity = (id: string) => (config.blendWeights[id] ?? 100) / 100;

           const progress = noteStartBeat / 16.0; // 0 to 1

           if (active.includes('STEP')) {
              const intensity = getIntensity('STEP');
              for(const k in weights) {
                 if (Math.abs(Number(k)) > 2) weights[k] *= (1 - intensity);
              }
           }
           
           if (active.includes('PIVOT')) {
               const intensity = getIntensity('PIVOT');
               const dir = prevMidi < pivotCenterMidi ? 1 : -1;
               for (const kStr in weights) {
                   const k = Number(kStr);
                   if (k * dir > 0) weights[k] *= (1 + intensity);
                   else weights[k] *= (1 - (intensity * 0.5));
               }
           }
           
           if (active.includes('ARCH')) {
               const intensity = getIntensity('ARCH');
               const posMod = 1.0 + (Math.cos(progress * Math.PI * 2 - Math.PI) * 0.5); 
               const targetDir = noteStartBeat < 8 ? 1 : -1;
               
               for (const kStr in weights) {
                   const k = Number(kStr);
                   if (k * targetDir > 0) weights[k] *= (1 + (intensity * posMod * contrast));
               }
           }
           
           if (active.includes('SEQUENTIAL')) {
               const intensity = getIntensity('SEQUENTIAL');
               if (intervalHistory.length >= 2) {
                   const prevSeq = intervalHistory[intervalHistory.length - 2];
                   if (weights[prevSeq]) weights[prevSeq] *= (1 + intensity * 2);
               }
           }

           if (active.includes('WAVE')) {
               const intensity = getIntensity('WAVE');
               const posMod = 1.0 + (Math.sin(progress * Math.PI) * 0.5); 

               const t = (noteStartBeat / 16.0) * Math.PI * 2; 
               const waveVal = (Math.sin(t) + (0.5 * Math.cos(2 * t))) / 1.5; 
               const range = maxMidi - minMidi;
               const target = minMidi + (range / 2) + (waveVal * (range / 2) * contrast);
               
               const dir = prevMidi < target ? 1 : -1;
               for (const kStr in weights) {
                   const k = Number(kStr);
                   if (k * dir > 0) weights[k] *= (1 + (intensity * posMod * 0.5));
               }
           }

           if (active.includes('UNDULATING')) {
               const intensity = getIntensity('UNDULATING');
               const t = noteStartBeat / 4.0;
               const drift = Math.sin(t * 1.5) + (Math.sin(t * 0.7) * 0.8);
               const range = maxMidi - minMidi;
               const targetPitch = minMidi + (range / 2) + (drift * (range * 0.25) * contrast);
               const dir = prevMidi < targetPitch ? 1 : -1;
                for (const kStr in weights) {
                   const k = Number(kStr);
                   if (k * dir > 0) weights[k] *= (1 + intensity * 0.5);
               }
           }
           
           // --- PULSATING ---
           if (active.includes('PULSATING')) {
               const intensity = getIntensity('PULSATING');
               // Rhythmic expansion/contraction
               const pulseT = noteStartBeat * Math.PI; // Pulse every 2 beats
               const pulseAmount = Math.abs(Math.sin(pulseT)); // 0 to 1
               const center = (minMidi + maxMidi) / 2;
               
               // If pulse is low, pull strongly to center
               // If pulse is high, push away from center
               const dist = prevMidi - center;
               
               for (const kStr in weights) {
                   const k = Number(kStr);
                   if (pulseAmount < 0.3) {
                       // Contract phase: move towards center
                       const dir = dist > 0 ? -1 : 1;
                       if (k * dir > 0) weights[k] *= (1 + intensity);
                       else weights[k] *= (1 - intensity * 0.8);
                   } else {
                       // Expand phase: allow outward movement, maybe bias large intervals
                       const dir = dist > 0 ? 1 : -1;
                       if (k * dir > 0) weights[k] *= (1 + intensity * pulseAmount);
                   }
               }
           }
           
           // --- LINEAR DRIFT ---
           if (active.includes('LINEAR_DRIFT')) {
               const intensity = getIntensity('LINEAR_DRIFT');
               // Drift from First to Last (or just directional based on range)
               // Let's drift from First Note towards Last Note (if set), otherwise Up
               let targetEnd = lastMidi;
               let targetStart = firstMidi;
               if (!config.useLastNote) targetEnd = maxMidi;
               if (!config.useFirstNote) targetStart = minMidi;
               
               const idealPitch = lerp(targetStart, targetEnd, progress);
               const dir = prevMidi < idealPitch ? 1 : -1;
               
               for (const kStr in weights) {
                   const k = Number(kStr);
                   if (k * dir > 0) weights[k] *= (1 + intensity);
                   else weights[k] *= (1 - intensity * 0.5);
               }
           }

           for(const kStr in weights) {
               const k = Number(kStr);
               const w = weights[k];
               if (w > 0) {
                   const count = Math.ceil(w * 5); 
                   for(let c=0; c<count; c++) availableIntervals.push(k);
               }
           }

        } else {
            availableIntervals = [...INTERVAL_STEPS];
            let preferredDirection = 0; 
            
            if (config.contour === 'STEP') {
                availableIntervals = [-1, -1, -1, 1, 1, 1, -2, 2];
            }
            else if (config.contour === 'ARCH') {
                const t = noteStartBeat / 16.0;
                const normHeight = t < 0.5 ? (2 * t) : (2 * (1 - t));
                const range = maxMidi - minMidi;
                const targetPitch = minMidi + (range * normHeight * contrast);
                
                if (prevMidi < targetPitch - 1) preferredDirection = 1;
                else if (prevMidi > targetPitch + 1) preferredDirection = -1;
                
                if (preferredDirection === 1) availableIntervals = [1, 1, 2, 3, -1];
                else if (preferredDirection === -1) availableIntervals = [-1, -1, -2, -3, 1];
            }
            else if (config.contour === 'PIVOT') {
                const minPivot = pivotCenterMidi - 4;
                const maxPivot = pivotCenterMidi + 4;
                const pivotCandidates = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
                availableIntervals = pivotCandidates.filter(iv => {
                    const idx = getPoolIndex(prevMidi);
                    if (idx === -1) return false;
                    const nextIdx = idx + iv;
                    if (nextIdx < 0 || nextIdx >= scalePool.length) return false;
                    const nextNote = scalePool[nextIdx];
                    return nextNote >= minPivot && nextNote <= maxPivot;
                });
                if (availableIntervals.length === 0) {
                     const dist = pivotCenterMidi - prevMidi;
                     if (dist > 0) availableIntervals = [1];
                     else if (dist < 0) availableIntervals = [-1];
                     else availableIntervals = [0];
                }
            }
            else if (config.contour === 'WAVE') {
                const t = (noteStartBeat / 16.0) * Math.PI * 2; 
                const waveVal = (Math.sin(t) + (0.5 * Math.cos(2 * t))) / 1.5; 
                const range = maxMidi - minMidi;
                const targetPitch = minMidi + (range / 2) + (waveVal * (range / 2) * contrast);
                if (prevMidi < targetPitch - 1) preferredDirection = 1;
                else if (prevMidi > targetPitch + 1) preferredDirection = -1;
                if (preferredDirection === 1) availableIntervals = [1, 1, 2, 3, -1];
                if (preferredDirection === -1) availableIntervals = [-1, -1, -2, -3, 1];
            }
            else if (config.contour === 'UNDULATING') {
              const t = noteStartBeat / 4.0;
              const drift = Math.sin(t * 1.5) + (Math.sin(t * 0.7) * 0.8);
              const range = maxMidi - minMidi;
              const targetPitch = minMidi + (range / 2) + (drift * (range * 0.25) * contrast);
              if (prevMidi < targetPitch) preferredDirection = 1;
              else if (prevMidi > targetPitch) preferredDirection = -1;
              if (preferredDirection === 1) availableIntervals = [1, 1, 1, 2, -1, 0];
              if (preferredDirection === -1) availableIntervals = [-1, -1, -1, -2, 1, 0];
            }
            else if (config.contour === 'SEQUENTIAL') {
                if (intervalHistory.length >= 2) {
                    const prevSeq = intervalHistory[intervalHistory.length - 2];
                    if (Math.random() > 0.4) availableIntervals = [prevSeq];
                }
            }
            else if (config.contour === 'RANDOM_WALK') {
                availableIntervals = [-2, -1, -1, 0, 1, 1, 2];
                if (prevMidi > maxMidi - 5) availableIntervals = [-1, -2, -3];
                if (prevMidi < minMidi + 5) availableIntervals = [1, 2, 3];
            }
            else if (config.contour === 'SCALE') {
                if (scaleDirection === 1 && prevMidi >= maxMidi - 2) scaleDirection = -1;
                if (scaleDirection === -1 && prevMidi <= minMidi + 2) scaleDirection = 1;
                availableIntervals = [scaleDirection, scaleDirection, scaleDirection * 2];
            }
            else if (config.contour === 'CUSTOM_SHAPE') {
                const p1Midi = minMidi + (rangeSpan * (config.customShape[0] / 100));
                const p2Midi = minMidi + (rangeSpan * (config.customShape[1] / 100));
                const p3Midi = minMidi + (rangeSpan * (config.customShape[2] / 100));
                let targetMidi = firstMidi;
                if (noteStartBeat < 4) {
                    const t = noteStartBeat / 4.0;
                    targetMidi = lerp(firstMidi, p1Midi, t);
                } else if (noteStartBeat < 8) {
                    const t = (noteStartBeat - 4) / 4.0;
                    targetMidi = lerp(p1Midi, p2Midi, t);
                } else if (noteStartBeat < 12) {
                    const t = (noteStartBeat - 8) / 4.0;
                    targetMidi = lerp(p2Midi, p3Midi, t);
                } else {
                    const t = (noteStartBeat - 12) / 4.0;
                    targetMidi = lerp(p3Midi, lastMidi, t);
                }
                if (prevMidi < targetMidi - 1) preferredDirection = 1;
                else if (prevMidi > targetMidi + 1) preferredDirection = -1;
                if (preferredDirection === 1) availableIntervals = [1, 1, 2, 3, -1];
                if (preferredDirection === -1) availableIntervals = [-1, -1, -2, -3, 1];
            }
        }

        if (Math.abs(previousInterval) >= 4 && config.contour !== 'PIVOT') {
          availableIntervals = availableIntervals.filter(iv => previousInterval > 0 ? iv < 0 : iv > 0);
        }
        
        if (availableIntervals.length === 0) {
            if (config.contour === 'PIVOT') {
                 const dist = pivotCenterMidi - prevMidi;
                 availableIntervals = dist > 0 ? [1] : [-1];
            } else {
                 availableIntervals = [-1, 1];
            }
        }

        let found = false;
        let attempts = 0;
        let candidateMidi = prevMidi;
        
        while (!found && attempts < 20) {
          const selectedInterval = randomItem(availableIntervals);
          const currentIndex = getPoolIndex(prevMidi);
          const nextIndex = currentIndex + selectedInterval;
          
          if (nextIndex >= 0 && nextIndex < scalePool.length) {
            candidateMidi = scalePool[nextIndex];
            previousInterval = selectedInterval;
            found = true;
          }
          attempts++;
        }
        
        if (!found) {
           if (config.contour === 'PIVOT') {
               candidateMidi = prevMidi < pivotCenterMidi ? prevMidi + 1 : prevMidi - 1;
               if (!scalePool.includes(candidateMidi)) {
                    candidateMidi = scalePool.reduce((p, c) => Math.abs(c-candidateMidi) < Math.abs(p-candidateMidi) ? c : p);
               }
           } else {
               const currentIndex = getPoolIndex(prevMidi);
               if (currentIndex > scalePool.length / 2) {
                    candidateMidi = scalePool[Math.max(0, currentIndex - 1)];
                    previousInterval = -1;
               } else {
                    candidateMidi = scalePool[Math.min(scalePool.length - 1, currentIndex + 1)];
                    previousInterval = 1;
               }
           }
        }
        nextMidi = candidateMidi;
      }
    }
    
    const actualInterval = getPoolIndex(nextMidi) - getPoolIndex(prevMidi);
    intervalHistory.push(actualInterval);

    let velocity = 0.6;
    const beatPos = noteStartBeat % 4;
    const distFromBeat = Math.abs(beatPos - Math.round(beatPos));
    const isOnBeat = distFromBeat < 0.05;
    
    if (isOnBeat) {
      if (Math.round(noteStartBeat) % 4 === 0) {
        velocity += (0.2 * config.velocityAccentInfluence); 
      } else {
        velocity += (0.1 * config.velocityAccentInfluence);
      }
    } else {
      velocity -= (0.1 * config.velocityAccentInfluence);
    }
    
    if (config.syncopation && !isOnBeat) velocity += 0.15;
    
    if (config.backbeat && isOnBeat) {
       const beatIndex = Math.round(noteStartBeat) % 4;
       if (beatIndex === 1 || beatIndex === 3) velocity += 0.25; 
    }

    const normalizedPitch = (nextMidi - 48) / 24;
    velocity += (normalizedPitch * 0.3 * config.velocityPitchInfluence);

    const varianceAmount = config.velocityVariance; 
    velocity += (Math.random() * varianceAmount * 2) - varianceAmount;

    velocity = Math.max(0.1, Math.min(0.95, velocity));

    events.push({
      noteName: MIDI_TO_NOTE_NAME[nextMidi] || "C4", 
      midi: nextMidi,
      duration: durationSeconds,
      startTime: startTimeSeconds,
      velocity: velocity,
      trackId: 1
    });

    currentMidi = nextMidi;
    cumulativeBeats += durationBeats;
  }

  return events;
};
