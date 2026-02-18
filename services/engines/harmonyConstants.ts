
export type ChordCategory = 'plainTriads' | 'colorTriads' | 'seventhChords' | 'extensions' | 'alteredBorrowed';

export interface ChordTemplate {
  id: string;
  roman: string;
  absolute: string; // e.g., "Cmaj7"
  intervals: number[]; // Semitones above root
  category: ChordCategory;
  tags?: string[];
}

export interface DegreePalette {
  plainTriads: ChordTemplate[];
  colorTriads: ChordTemplate[];
  seventhChords: ChordTemplate[];
  extensions: ChordTemplate[];
  alteredBorrowed: ChordTemplate[];
}

export type DegreeName = "I" | "ii" | "iii" | "IV" | "V" | "vi" | "vii";
export type DegreePaletteMap = Record<DegreeName, DegreePalette>;

export const C_MAJOR_ROOTS: Record<DegreeName, number> = {
  I: 0,
  ii: 2,
  iii: 4,
  IV: 5,
  V: 7,
  vi: 9,
  vii: 11
};

// FULL C MAJOR PALETTE (I - vii)
export const C_MAJOR_PALETTE: DegreePaletteMap = {
  I: {
    plainTriads: [
      { id: "I", roman: "I", absolute: "C", intervals: [0, 4, 7], category: "plainTriads" },
      { id: "I/3", roman: "I/3", absolute: "C/E", intervals: [4, 7, 12], category: "plainTriads" }
    ],
    colorTriads: [
      { id: "Isus2", roman: "Isus2", absolute: "Csus2", intervals: [0, 2, 7], category: "colorTriads" },
      { id: "Isus4", roman: "Isus4", absolute: "Csus4", intervals: [0, 5, 7], category: "colorTriads" },
      { id: "Iadd9", roman: "Iadd9", absolute: "Cadd9", intervals: [0, 4, 7, 14], category: "colorTriads" },
      { id: "I6", roman: "I6", absolute: "C6", intervals: [0, 4, 7, 9], category: "colorTriads" }
    ],
    seventhChords: [
      { id: "Imaj7", roman: "Imaj7", absolute: "Cmaj7", intervals: [0, 4, 7, 11], category: "seventhChords" }
    ],
    extensions: [
      { id: "Imaj9", roman: "Imaj9", absolute: "Cmaj9", intervals: [0, 4, 7, 11, 14], category: "extensions" },
      { id: "Imaj13", roman: "Imaj13", absolute: "Cmaj13", intervals: [0, 4, 7, 11, 14, 21], category: "extensions" }
    ],
    alteredBorrowed: [
      { id: "I7", roman: "I7", absolute: "C7", intervals: [0, 4, 7, 10], category: "alteredBorrowed" },
      { id: "i", roman: "i", absolute: "Cm", intervals: [0, 3, 7], category: "alteredBorrowed" }
    ]
  },
  ii: {
    plainTriads: [
      { id: "ii", roman: "ii", absolute: "Dm", intervals: [0, 3, 7], category: "plainTriads" }
    ],
    colorTriads: [
      { id: "iiadd9", roman: "iiadd9", absolute: "Dm(add9)", intervals: [0, 3, 7, 14], category: "colorTriads" },
      { id: "ii6", roman: "ii6", absolute: "Dm6", intervals: [0, 3, 7, 9], category: "colorTriads" }
    ],
    seventhChords: [
      { id: "ii7", roman: "ii7", absolute: "Dm7", intervals: [0, 3, 7, 10], category: "seventhChords" }
    ],
    extensions: [
      { id: "ii9", roman: "ii9", absolute: "Dm9", intervals: [0, 3, 7, 10, 14], category: "extensions" },
      { id: "ii11", roman: "ii11", absolute: "Dm11", intervals: [0, 3, 7, 10, 14, 17], category: "extensions" }
    ],
    alteredBorrowed: [
      { id: "II7", roman: "II7", absolute: "D7", intervals: [0, 4, 7, 10], category: "alteredBorrowed" }
    ]
  },
  iii: {
    plainTriads: [
      { id: "iii", roman: "iii", absolute: "Em", intervals: [0, 3, 7], category: "plainTriads" }
    ],
    colorTriads: [
      { id: "iiiadd9", roman: "iii(add9)", absolute: "Em(add9)", intervals: [0, 3, 7, 14], category: "colorTriads" }
    ],
    seventhChords: [
      { id: "iii7", roman: "iii7", absolute: "Em7", intervals: [0, 3, 7, 10], category: "seventhChords" }
    ],
    extensions: [
      { id: "iii9", roman: "iii9", absolute: "Em9", intervals: [0, 3, 7, 10, 14], category: "extensions" },
      { id: "iii11", roman: "iii11", absolute: "Em11", intervals: [0, 3, 7, 10, 14, 17], category: "extensions" }
    ],
    alteredBorrowed: [
      { id: "III7", roman: "III7", absolute: "E7", intervals: [0, 4, 7, 10], category: "alteredBorrowed" }
    ]
  },
  IV: {
    plainTriads: [
      { id: "IV", roman: "IV", absolute: "F", intervals: [0, 4, 7], category: "plainTriads" }
    ],
    colorTriads: [
      { id: "IVsus2", roman: "IVsus2", absolute: "Fsus2", intervals: [0, 2, 7], category: "colorTriads" },
      { id: "IVadd9", roman: "IVadd9", absolute: "Fadd9", intervals: [0, 4, 7, 14], category: "colorTriads" },
      { id: "IV6", roman: "IV6", absolute: "F6", intervals: [0, 4, 7, 9], category: "colorTriads" }
    ],
    seventhChords: [
      { id: "IVmaj7", roman: "IVmaj7", absolute: "Fmaj7", intervals: [0, 4, 7, 11], category: "seventhChords" }
    ],
    extensions: [
      { id: "IVmaj9", roman: "IVmaj9", absolute: "Fmaj9", intervals: [0, 4, 7, 11, 14], category: "extensions" },
      { id: "IVmaj13", roman: "IVmaj13", absolute: "Fmaj13", intervals: [0, 4, 7, 11, 14, 21], category: "extensions" }
    ],
    alteredBorrowed: [
      { id: "iv", roman: "iv", absolute: "Fm", intervals: [0, 3, 7], category: "alteredBorrowed" }
    ]
  },
  V: {
    plainTriads: [
      { id: "V", roman: "V", absolute: "G", intervals: [0, 4, 7], category: "plainTriads" }
    ],
    colorTriads: [
      { id: "Vsus4", roman: "Vsus4", absolute: "Gsus4", intervals: [0, 5, 7], category: "colorTriads" },
      { id: "Vadd9", roman: "Vadd9", absolute: "Gadd9", intervals: [0, 4, 7, 14], category: "colorTriads" }
    ],
    seventhChords: [
      { id: "V7", roman: "V7", absolute: "G7", intervals: [0, 4, 7, 10], category: "seventhChords" }
    ],
    extensions: [
      { id: "V9", roman: "V9", absolute: "G9", intervals: [0, 4, 7, 10, 14], category: "extensions" },
      { id: "V13", roman: "V13", absolute: "G13", intervals: [0, 4, 7, 10, 14, 21], category: "extensions" }
    ],
    alteredBorrowed: [
      { id: "V7b9", roman: "V7b9", absolute: "G7b9", intervals: [0, 4, 7, 10, 13], category: "alteredBorrowed" },
      { id: "V7alt", roman: "V7alt", absolute: "G7#5#9", intervals: [0, 4, 8, 10, 15], category: "alteredBorrowed" }
    ]
  },
  vi: {
    plainTriads: [
      { id: "vi", roman: "vi", absolute: "Am", intervals: [0, 3, 7], category: "plainTriads" }
    ],
    colorTriads: [
      { id: "viadd9", roman: "vi(add9)", absolute: "Am(add9)", intervals: [0, 3, 7, 14], category: "colorTriads" },
      { id: "vi6", roman: "vi6", absolute: "Am6", intervals: [0, 3, 7, 9], category: "colorTriads" }
    ],
    seventhChords: [
      { id: "vi7", roman: "vi7", absolute: "Am7", intervals: [0, 3, 7, 10], category: "seventhChords" }
    ],
    extensions: [
      { id: "vi9", roman: "vi9", absolute: "Am9", intervals: [0, 3, 7, 10, 14], category: "extensions" },
      { id: "vi11", roman: "vi11", absolute: "Am11", intervals: [0, 3, 7, 10, 14, 17], category: "extensions" }
    ],
    alteredBorrowed: [
      { id: "VI7", roman: "VI7", absolute: "A7", intervals: [0, 4, 7, 10], category: "alteredBorrowed" }
    ]
  },
  vii: {
    plainTriads: [
      { id: "vii_dim", roman: "vii°", absolute: "Bdim", intervals: [0, 3, 6], category: "plainTriads" }
    ],
    colorTriads: [],
    seventhChords: [
      { id: "vii_halfdim", roman: "viiø7", absolute: "Bm7b5", intervals: [0, 3, 6, 10], category: "seventhChords" },
      { id: "vii_dim7", roman: "vii°7", absolute: "Bdim7", intervals: [0, 3, 6, 9], category: "seventhChords" }
    ],
    extensions: [],
    alteredBorrowed: []
  }
};

export interface StyleWeightProfile {
  plainTriads: number;
  colorTriads: number;
  seventhChords: number;
  extensions: number;
  alteredBorrowed: number;
}

export type StyleName = "basic" | "pop" | "jazz" | "neoSoul" | "all";

export const STYLE_WEIGHTS: Record<StyleName, StyleWeightProfile> = {
  basic: {
    plainTriads: 1.0,
    colorTriads: 0.05,
    seventhChords: 0.0,
    extensions: 0.0,
    alteredBorrowed: 0.0
  },
  pop: {
    plainTriads: 0.45,
    colorTriads: 0.35,
    seventhChords: 0.15,
    extensions: 0.05,
    alteredBorrowed: 0.0
  },
  jazz: {
    plainTriads: 0.10,
    colorTriads: 0.15,
    seventhChords: 0.45,
    extensions: 0.25,
    alteredBorrowed: 0.05
  },
  neoSoul: {
    plainTriads: 0.05,
    colorTriads: 0.20,
    seventhChords: 0.30,
    extensions: 0.35,
    alteredBorrowed: 0.10
  },
  all: {
    plainTriads: 1,
    colorTriads: 1,
    seventhChords: 1,
    extensions: 1,
    alteredBorrowed: 1
  }
};
