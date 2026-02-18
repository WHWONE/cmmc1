
import { CompositionConfig, Melody, PerformedNote, NoteEvent } from '../types';
import { NOTE_NAME_TO_MIDI } from '../constants';
import { generateScalePool } from './engines/utils';
import { generateRhythmSequence } from './engines/rhythmEngine';
import { generateMelody1 } from './engines/melody1Engine';
import { generateSecondaryMelody } from './engines/melody2Engine';
import { generateMelodyAwareChords } from './engines/melodyAwareHarmony'; // NEW IMPORT
import { applyTwoHandHumanization } from './engines/humanizerEngine';
import { generateArpeggioNotes } from './engines/arpeggiatorEngine';
import { TwoHandProfiles, DEFAULT_HPL_CONFIG } from './engines/humanizerConstants';

export const compose = (config: CompositionConfig): Melody => {
   // 1. Common Calculation
   const beatDuration = 60 / config.bpm;
   const minMidi = NOTE_NAME_TO_MIDI[config.minNote];
   const maxMidi = NOTE_NAME_TO_MIDI[config.maxNote];
   
   // Generate Main Scale Pool
   const scalePool = generateScalePool(minMidi, maxMidi, config.scale, config.keyCenter);

   // 2. Rhythm Engine
   const rhythmSequence = generateRhythmSequence(config);

   // 3. Melody 1 Engine
   const melody1Events = generateMelody1(config, rhythmSequence, scalePool);

   // 4. Melody 2 Engine
   const fullScalePool = generateScalePool(36, 96, config.scale, config.keyCenter);
   const melody2Events = generateSecondaryMelody(melody1Events, config, fullScalePool);

   // 5. Harmony Engine (NEW Melody-Aware Engine)
   // We no longer pass harmonyPool because the new engine uses its own Palette system
   const chordEvents = generateMelodyAwareChords(config, melody1Events, beatDuration);

   // 6. Assembly & Post-Processing
   let allNoteEvents = [...melody1Events, ...melody2Events];
   
   // HARMONY PROCESSING: Block vs Arp vs Human
   let finalChordEvents = chordEvents;
   let performedChords: PerformedNote[] = [];

   // CASE A: Arpeggiator is ON
   if (config.arpeggiation && config.harmony) {
       // Convert Block Chords to Arpeggio Notes
       const arpEvents: NoteEvent[] = [];
       chordEvents.forEach(chord => {
           const notes = generateArpeggioNotes(chord, config);
           arpEvents.push(...notes);
       });
       // Add arp notes to the main event timeline
       allNoteEvents.push(...arpEvents);
       
       // Clear block chords so AudioService doesn't double play
       finalChordEvents = []; 
   } 
   // CASE B: Humanizer ON (and Arp OFF)
   else if (config.humanizeEnabled && config.harmony) {
       const profileName = config.humanizeProfile || 'soloBallad';
       const profile = TwoHandProfiles[profileName] || TwoHandProfiles.soloBallad;
       const hplConfig = config.humanizeConfig || DEFAULT_HPL_CONFIG;
       
       performedChords = applyTwoHandHumanization(chordEvents, profile, hplConfig, config.bpm);
       // AudioService handles performedChords separately, so we keep chordEvents for reference but they won't play if performed exists
   }
   // CASE C: Standard Block Chords
   else {
       // Do nothing, AudioService plays chordEvents directly
   }

   // Sort final timeline
   allNoteEvents.sort((a,b) => a.startTime - b.startTime);

   const totalBeats = 16;

   return {
     events: allNoteEvents,
     chordEvents: finalChordEvents, // Empty if Arpeggiated
     performedChords: performedChords.length > 0 ? performedChords : undefined,
     totalDuration: (totalBeats * beatDuration) + 1.0, 
     config
   }
};
