import { CompositionConfig, RhythmDefinition } from '../../types';
import { AVAILABLE_RHYTHMS } from '../../constants';
import { randomWeighted, randomItem } from './utils';

// Generate rhythm to fill exactly 4 bars (16 beats) with retry logic
export const generateRhythmSequence = (config: CompositionConfig): number[] => {
  const targetBeats = 16;
  const maxAttempts = 50;
  const enabledIds = config.enabledRhythmIds;

  // Dynamically adjust weights for specific rhythms based on sliders
  let pool = AVAILABLE_RHYTHMS.filter(r => enabledIds.includes(r.id)).map(r => {
      if (r.id === 'triplet_eighth') {
          return { ...r, weight: (config.tripletChance ?? 0.5) * 40 }; // Scale 0-1 to 0-40 weight
      }
      if (r.id === 'dotted_eighth') {
          return { ...r, weight: (config.dottedChance ?? 0.5) * 40 };
      }
      return r;
  });
  
  if (pool.length === 0) {
    pool = AVAILABLE_RHYTHMS.filter(r => r.id === 'quarter');
  }

  const restDef = AVAILABLE_RHYTHMS.find(r => r.id === 'rest');
  const hasRest = config.restProbability > 0 && restDef;
  
  // Clone to avoid mutating constant
  let activePool: RhythmDefinition[] = pool.map(p => ({...p}));

  if (hasRest && restDef) {
    const totalOtherWeight = pool.reduce((sum, r) => sum + r.weight, 0);
    const p = Math.min(config.restProbability, 0.9); 
    const restWeight = (p * totalOtherWeight) / (1 - p);
    activePool.push({ ...restDef, weight: restWeight });
  }
  
  const isOstinato = config.ostinato;
  const effectiveTargetBeats = isOstinato ? 4 : targetBeats; 

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const sequence: number[] = [];
    let currentBeats = 0;
    let failed = false;

    while (currentBeats < effectiveTargetBeats) {
      const remaining = effectiveTargetBeats - currentBeats;
      
      const progress = currentBeats / 16.0;
      let densityMultiplier = 1.0; 
      
      if (config.rhythmicDensityArc === 'RAMP_UP') densityMultiplier = 0.5 + (progress * 1.5);
      else if (config.rhythmicDensityArc === 'RAMP_DOWN') densityMultiplier = 2.0 - (progress * 1.5);
      else if (config.rhythmicDensityArc === 'PEAK_MIDDLE') densityMultiplier = 0.5 + (Math.sin(progress * Math.PI) * 1.5);
      else if (config.rhythmicDensityArc === 'VALLEY_MIDDLE') densityMultiplier = 2.0 - (Math.sin(progress * Math.PI) * 1.5);
      
      const currentChoicePool = activePool.map(r => {
          let w = r.weight;
          if (r.duration < 1.0) w *= densityMultiplier; 
          else if (r.duration >= 1.0) w /= densityMultiplier;
          return { ...r, weight: w };
      });
      
      let injected = false;
      
      if (config.polyrhythm && !injected && Math.random() < 0.25) {
         if (remaining >= 3.0 && enabledIds.includes('dotted_eighth')) {
            sequence.push(0.75, 0.75, 0.75, 0.75); 
            currentBeats += 3.0;
            injected = true;
         }
      }

      if (config.syncopation && !injected && Math.random() < 0.25) {
         if (remaining >= 2.0 && enabledIds.includes('quarter') && enabledIds.includes('eighth')) {
            sequence.push(0.5, 1.0, 0.5); 
            currentBeats += 2.0;
            injected = true;
         }
      }
      
      if (injected) continue;

      const candidates = currentChoicePool.filter(r => {
         if (r.isTriplet) return (remaining >= 1.0); 
         return r.duration <= remaining + 0.001; 
      });

      if (candidates.length === 0) {
        failed = true;
        break;
      }

      const choice = randomWeighted(candidates);
      if (!choice) { failed = true; break; }

      if (choice.isTriplet) {
        sequence.push(1/3, 1/3, 1/3);
        currentBeats += 1.0;
      } else {
        if (choice.id === 'rest') {
             const validDurations = pool.filter(r => r.duration <= remaining + 0.001 && !r.isTriplet && r.duration > 0);
             let chosenRestDuration = 0.5;
             if (validDurations.length > 0) {
                 const randomDur = randomItem(validDurations);
                 chosenRestDuration = randomDur.duration;
             } else {
                 if (remaining >= 0.5) chosenRestDuration = 0.5;
                 else if (remaining >= 0.25) chosenRestDuration = 0.25;
                 else { sequence.pop(); continue; } 
             }
             sequence.push(-chosenRestDuration);
             currentBeats += chosenRestDuration;

        } else {
             sequence.push(choice.duration);
             currentBeats += choice.duration; 
        }
      }
    }

    if (!failed) {
      if (isOstinato) {
         return [...sequence, ...sequence, ...sequence, ...sequence];
      }
      return sequence;
    }
  }

  return Array(16).fill(1.0); 
};
