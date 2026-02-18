import { RhythmDefinition, CompositionConfig } from '../../types';
import { SCALE_INTERVALS } from '../../constants';

export const randomItem = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const randomWeighted = (options: RhythmDefinition[]): RhythmDefinition | null => {
  if (options.length === 0) return null;
  const totalWeight = options.reduce((sum, item) => sum + item.weight, 0);
  let random = Math.random() * totalWeight;
  for (const item of options) {
    random -= item.weight;
    if (random <= 0) return item;
  }
  return options[options.length - 1];
};

export const lerp = (v0: number, v1: number, t: number) => {
  return v0 * (1 - t) + v1 * t;
};

// --- GROOVE ENGINE ---
export const applyGroove = (
    nominalBeat: number, 
    subdivisionMode: string, 
    microTimingRatio: number
): number => {
    // Override for TRIPLET_GRID - treat beat divisions as thirds
    if (subdivisionMode === 'TRIPLET_GRID') {
        return nominalBeat; 
    }

    // 16th-Note Based Warping (SWING_SIXTEENTHS or STRAIGHT_SIXTEENTHS)
    if (subdivisionMode === 'SWING_SIXTEENTHS' || subdivisionMode === 'STRAIGHT_SIXTEENTHS') {
        const intBeat = Math.floor(nominalBeat);
        const frac = nominalBeat - intBeat;
        
        let subBeat = 0; // 0=1st half, 1=2nd half of beat
        let subFrac = 0;

        if (frac < 0.5) {
            subBeat = 0;
            subFrac = frac * 2; // Normalize 0-0.5 to 0-1
        } else {
            subBeat = 1;
            subFrac = (frac - 0.5) * 2; // Normalize 0.5-1 to 0-1
        }

        // Apply Microtiming to each 8th note "cell" as if it were a beat
        let warpedSubFrac = subFrac;
        if (microTimingRatio !== 0.5) {
             if (subFrac < 0.5) {
                warpedSubFrac = (subFrac / 0.5) * microTimingRatio;
            } else {
                warpedSubFrac = microTimingRatio + ((subFrac - 0.5) / 0.5) * (1 - microTimingRatio);
            }
        }
        
        const finalFrac = (subBeat === 0) ? (warpedSubFrac / 2) : (0.5 + warpedSubFrac / 2);
        return intBeat + finalFrac;
    }

    // Default: 8th-Note Based Warping (STRAIGHT, SWING_EIGHTHS)
    const intBeat = Math.floor(nominalBeat);
    let frac = nominalBeat - intBeat;
    let warpedFrac = frac;
    
    if (microTimingRatio !== 0.5) {
        if (frac < 0.5) {
            warpedFrac = (frac / 0.5) * microTimingRatio;
        } else {
            warpedFrac = microTimingRatio + ((frac - 0.5) / 0.5) * (1 - microTimingRatio);
        }
    }
    return intBeat + warpedFrac;
};

export const generateScalePool = (minMidi: number, maxMidi: number, scaleId: string, keyCenter: number): number[] => {
  const intervals = SCALE_INTERVALS[scaleId] || SCALE_INTERVALS['MAJOR'];
  const pool: number[] = [];
  
  for (let i = minMidi; i <= maxMidi; i++) {
    const degree = (i - keyCenter + 12) % 12; 
    if (intervals.includes(degree)) {
      pool.push(i);
    }
  }
  return pool;
};

export const parseChordSymbol = (symbol: string) => {
    const match = symbol.match(/^([b#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(dim|aug|m|sus2|sus4)?/);
    if (!match) return { rootInterval: 0, quality: 'maj' }; 

    const accidental = match[1];
    const numeral = match[2];
    const suffix = match[3];

    const numeralUpper = numeral.toUpperCase();
    let baseInterval = 0;
    switch(numeralUpper) {
        case 'I': baseInterval = 0; break;
        case 'II': baseInterval = 2; break;
        case 'III': baseInterval = 4; break;
        case 'IV': baseInterval = 5; break;
        case 'V': baseInterval = 7; break;
        case 'VI': baseInterval = 9; break;
        case 'VII': baseInterval = 11; break;
    }

    if (accidental === 'b') baseInterval -= 1;
    if (accidental === '#') baseInterval += 1;

    baseInterval = (baseInterval + 12) % 12;

    let quality = (numeral === numeralUpper) ? 'maj' : 'min';
    if (suffix === 'dim') quality = 'dim';
    if (suffix === 'aug') quality = 'aug';
    if (suffix === 'm') quality = 'min';
    if (suffix === 'sus2') quality = 'sus2';
    if (suffix === 'sus4') quality = 'sus4';
    if (symbol.includes('°')) quality = 'dim';

    return { rootInterval: baseInterval, quality };
};
