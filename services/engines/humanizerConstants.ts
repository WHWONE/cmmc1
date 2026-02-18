
import { TwoHandProfile, HPLConfig } from '../../types';

export const FingerOffset = {
  RH: {
    1: -10, // Thumb (early)
    2: -5,
    3: -2,
    4: +3,
    5: +7   // Pinky (late)
  } as Record<number, number>,
  LH: {
    5: -14, // Pinky (anchor, earliest)
    4: -6,
    3: -1,
    2: +3,
    1: +10  // Thumb (late)
  } as Record<number, number>
};

export const TwoHandProfiles: Record<string, TwoHandProfile> = {
  soloBallad: {
    name: "soloPianoBallad",
    splitStrategy: "gapBased",
    defaultSplitPitch: 60,          // middle C
    gapThreshold: 7,                // if >=7 semitones gap, split there

    twoHandOffsetMs: -12,           // LH is 12ms early
    latencyProfile: "bottomUp",
    baseRollSpanMs: 10,
    spreadSensitivityMsPerSemitone: 0.5,
    maxRollSpanMs: 40,
    LHRollRatio: 0.6,               // LH has a bit more roll
    RHRollRatio: 0.4,

    velocityProfile: "bassAndTopLead",
    LHRange: { min: 36, max: 60 },  // C2–C4
    RHRange: { min: 48, max: 90 }   // C3 upwards
  },
  bandWithBass: {
    name: "bandWithBass",
    splitStrategy: "gapBased",
    defaultSplitPitch: 62,           // D4-ish
    gapThreshold: 5,

    twoHandOffsetMs: -8,             // LH just a little early
    latencyProfile: "tight",
    baseRollSpanMs: 5,
    spreadSensitivityMsPerSemitone: 0.3,
    maxRollSpanMs: 25,
    LHRollRatio: 0.4,
    RHRollRatio: 0.4,

    velocityProfile: "innerSoft",
    LHRange: { min: 48, max: 64 },   // C3–E4
    RHRange: { min: 55, max: 90 }    // G3 upwards
  },
  gospelCluster: {
    name: "gospelCluster",
    splitStrategy: "fixedSplit",
    defaultSplitPitch: 58,           // A3-ish
    gapThreshold: 7,

    twoHandOffsetMs: -15,            // LH clearly leading
    latencyProfile: "outerFirst",    // bass + top slightly emphasized
    baseRollSpanMs: 12,
    spreadSensitivityMsPerSemitone: 0.7,
    maxRollSpanMs: 50,
    LHRollRatio: 0.7,
    RHRollRatio: 0.7,

    velocityProfile: "everythingHotTopLeads",
    LHRange: { min: 40, max: 62 },   // E2–D4
    RHRange: { min: 52, max: 96 }    // E3 upwards
  },
  modernJazzComp: {
    name: "modernJazzComp",
    splitStrategy: "gapBased",
    defaultSplitPitch: 60,
    gapThreshold: 6,

    twoHandOffsetMs: -5,             // subtle LH lead
    latencyProfile: "tight",         // mostly flat+noise
    baseRollSpanMs: 6,
    spreadSensitivityMsPerSemitone: 0.4,
    maxRollSpanMs: 30,
    LHRollRatio: 0.4,
    RHRollRatio: 0.4,

    velocityProfile: "innerSoft",
    LHRange: { min: 45, max: 62 },   // A2–D4
    RHRange: { min: 55, max: 88 }    // G3–E6
  }
};

export const DEFAULT_HPL_CONFIG: HPLConfig = {
  enabled: false,
  profile: 'soloBallad',
  timing: {
    swingAmount: 0,
    pushPullMs: 0,
    humanizeTimingMs: 5 // Default jitter
  },
  dynamics: {
    globalLoudness: 1.0,
    accentBoost: 1.1,
    ghostNoteChance: 0.05,
    ghostNoteScale: 0.4,
    humanizeVelocity: 0.05
  },
  articulation: {
    baseline: 'normal',
    staccatoFactor: 0.4,
    normalFactor: 0.9,
    legatoFactor: 1.05,
    humanizeLength: 0.05
  },
  fingerOffsets: {
    enabled: true,
    intensity: 1.0
  }
};
