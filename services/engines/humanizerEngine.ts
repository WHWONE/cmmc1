
import { ChordEvent, PerformedNote, TwoHandProfile, HPLConfig } from '../../types';
import { FingerOffset } from './humanizerConstants';

// --- HELPERS ---

const beatsToMs = (beats: number, bpm: number) => (beats * 60000) / bpm;

const baseGridTimeMs = (chord: ChordEvent, barIndex: number, hplConfig: HPLConfig, bpm: number) => {
  // We need absolute beat time. ChordEvent has startTime in seconds.
  // Converting seconds back to beats roughly for grid calc
  // But chord.startTime is already linear time.
  // Ideally, we take the generator's intended time.
  const tMs = chord.startTime * 1000;
  
  // Apply global push/pull
  const pushPull = hplConfig.timing?.pushPullMs || 0;
  
  // Apply Jitter
  const jitter = (Math.random() * 2 - 1) * (hplConfig.timing?.humanizeTimingMs || 0);
  
  return tMs + pushPull + jitter;
};

// --- HAND SPLITTING ---

export const splitNotesByHand = (
    midis: number[], 
    profile: TwoHandProfile
): { LH: number[], RH: number[] } => {
  const sorted = [...midis].sort((a,b) => a - b);
  
  if (profile.splitStrategy === 'fixedSplit') {
      const split = profile.defaultSplitPitch || 60;
      return {
          LH: sorted.filter(n => n < split),
          RH: sorted.filter(n => n >= split)
      };
  }
  
  if (profile.splitStrategy === 'gapBased') {
      let maxGap = 0;
      let splitIndex = -1;
      
      for(let i=0; i < sorted.length - 1; i++) {
          const gap = sorted[i+1] - sorted[i];
          if (gap > maxGap) {
              maxGap = gap;
              splitIndex = i;
          }
      }
      
      const threshold = profile.gapThreshold || 7;
      if (maxGap >= threshold && splitIndex >= 0) {
          return {
              LH: sorted.slice(0, splitIndex + 1),
              RH: sorted.slice(splitIndex + 1)
          };
      } else {
          // Fallback to default split
          const split = profile.defaultSplitPitch || 60;
          return {
              LH: sorted.filter(n => n < split),
              RH: sorted.filter(n => n >= split)
          };
      }
  }
  
  // Default fallback
  return { LH: [], RH: sorted };
};

// --- ROLL / LATENCY ---

export const computeRollSpanMs = (midis: number[], profile: TwoHandProfile): number => {
    if (midis.length <= 1) return 0;
    const min = Math.min(...midis);
    const max = Math.max(...midis);
    const spread = max - min;
    
    const base = profile.baseRollSpanMs || 8;
    const factor = profile.spreadSensitivityMsPerSemitone || 0.5;
    
    const span = base + (spread * factor);
    return Math.min(span, profile.maxRollSpanMs || 50);
};

export const latencyOffsetsBottomUp = (notes: number[], rollSpanMs: number): number[] => {
    if (notes.length <= 1 || rollSpanMs <= 0) return notes.map(() => 0);
    const step = rollSpanMs / (notes.length - 1);
    return notes.map((_, i) => i * step);
};

// --- FINGER ASSIGNMENT ---

const assignFingersRH = (sortedNotes: number[]) => {
    const N = sortedNotes.length;
    let pattern = [1, 2, 3, 4, 5];
    if (N === 1) pattern = [1];
    else if (N === 2) pattern = [1, 5];
    else if (N === 3) pattern = [1, 3, 5];
    else if (N === 4) pattern = [1, 2, 3, 5];
    
    return sortedNotes.map((midi, i) => ({
        midi,
        finger: pattern[Math.min(i, pattern.length - 1)]
    }));
};

const assignFingersLH = (sortedNotes: number[]) => {
    const N = sortedNotes.length;
    let pattern = [5, 4, 3, 2, 1]; // Low to High
    if (N === 1) pattern = [5];
    else if (N === 2) pattern = [5, 1];
    else if (N === 3) pattern = [5, 3, 1];
    else if (N === 4) pattern = [5, 4, 2, 1];
    
    return sortedNotes.map((midi, i) => ({
        midi,
        finger: pattern[Math.min(i, pattern.length - 1)]
    }));
};

const applyFingerOffset = (finger: number, isLH: boolean, hplConfig: HPLConfig): number => {
    if (!hplConfig.fingerOffsets?.enabled) return 0;
    const table = isLH ? FingerOffset.LH : FingerOffset.RH;
    const base = table[finger] || 0;
    const intensity = hplConfig.fingerOffsets.intensity ?? 1.0;
    return base * intensity;
};

// --- VELOCITY SHAPING ---

const shapeChordVelocities = (
    notes: number[], 
    baseVelocity: number, 
    profile: TwoHandProfile, 
    hplConfig: HPLConfig
): Map<number, number> => {
    const result = new Map<number, number>();
    const sorted = [...notes].sort((a,b) => a - b);
    const N = sorted.length;
    
    sorted.forEach((midi, i) => {
        let v = baseVelocity;
        const isLowest = i === 0;
        const isHighest = i === N - 1;
        const isInner = !isLowest && !isHighest;
        
        if (profile.velocityProfile === 'bassAndTopLead') {
            if (isLowest || isHighest) v *= 1.15;
            if (isInner) v *= 0.9;
        } else if (profile.velocityProfile === 'innerSoft') {
            if (isInner) v *= 0.8;
        } else if (profile.velocityProfile === 'everythingHotTopLeads') {
            v *= 1.1;
            if (isHighest) v *= 1.1;
        }
        
        // Ghost notes
        if (isInner && Math.random() < (hplConfig.dynamics?.ghostNoteChance || 0)) {
            v *= (hplConfig.dynamics?.ghostNoteScale || 0.4);
        }
        
        // Velocity Jitter
        const jitter = (Math.random() * 2 - 1) * (hplConfig.dynamics?.humanizeVelocity || 0);
        v *= (1 + jitter);
        
        result.set(midi, Math.max(0.01, Math.min(1.0, v)));
    });
    
    return result;
};

// --- MAIN FUNCTION ---

export const applyTwoHandHumanization = (
    chordEvents: ChordEvent[], 
    profile: TwoHandProfile, 
    hplConfig: HPLConfig,
    bpm: number
): PerformedNote[] => {
    const performed: PerformedNote[] = [];
    
    chordEvents.forEach((chord, chordIndex) => {
        // 1. Base Time
        const gridTimeMs = baseGridTimeMs(chord, 0, hplConfig, bpm);
        
        // 2. Split Hands
        const { LH, RH } = splitNotesByHand(chord.midis, profile);
        
        // 3. Roll Spans
        const rollSpanMs = computeRollSpanMs(chord.midis, profile);
        
        // 4. Latency Curves
        const LH_sorted = [...LH].sort((a,b) => a - b);
        const RH_sorted = [...RH].sort((a,b) => a - b);
        
        const LH_latency = latencyOffsetsBottomUp(LH_sorted, rollSpanMs * (profile.LHRollRatio || 0.5));
        const RH_latency = latencyOffsetsBottomUp(RH_sorted, rollSpanMs * (profile.RHRollRatio || 0.5));
        
        // 5. Two-Hand Offset
        const LH_ref = gridTimeMs + (profile.twoHandOffsetMs || 0);
        const RH_ref = gridTimeMs;
        
        // 6. Velocity Map
        const velMap = shapeChordVelocities(chord.midis, chord.velocity, profile, hplConfig);
        
        // 7. Schedule LH
        const LH_fingered = assignFingersLH(LH_sorted);
        LH_fingered.forEach((item, i) => {
            const latency = LH_latency[i] || 0;
            const fingerOff = applyFingerOffset(item.finger, true, hplConfig);
            
            performed.push({
                midi: item.midi,
                noteName: '', // Filled by audio service lookup or just unused
                startMs: LH_ref + latency + fingerOff,
                durationMs: chord.duration * 1000, // Simple sustain for now
                velocity: velMap.get(item.midi) || 0.5,
                trackId: 3 // Harmony Track ID
            });
        });
        
        // 8. Schedule RH
        const RH_fingered = assignFingersRH(RH_sorted);
        RH_fingered.forEach((item, i) => {
            const latency = RH_latency[i] || 0;
            const fingerOff = applyFingerOffset(item.finger, false, hplConfig);
            
            performed.push({
                midi: item.midi,
                noteName: '', 
                startMs: RH_ref + latency + fingerOff,
                durationMs: chord.duration * 1000, 
                velocity: velMap.get(item.midi) || 0.5,
                trackId: 3
            });
        });
    });
    
    return performed.sort((a,b) => a.startMs - b.startMs);
};
