import { NoteEvent, CompositionConfig } from '../../types';
import { NOTE_NAME_TO_MIDI, MIDI_TO_NOTE_NAME } from '../../constants';
import { randomItem, applyGroove } from './utils';

export const generateSecondaryMelody = (
    primaryEvents: NoteEvent[], 
    config: CompositionConfig, 
    scalePool: number[]
): NoteEvent[] => {
    // STRICT MASTER SWITCH: If Melody 2 is disabled, return empty events immediately.
    // This fixes the bug where Polyrhythmic Ostinato would continue playing even if M2 was turned off.
    if (!config.enableMelody2) return [];

    const forceOstinato = config.melody2Behavior === 'OSTINATO_ONLY';
    
    const events: NoteEvent[] = [];
    const beatDuration = 60 / config.bpm;

    const minMidi2 = NOTE_NAME_TO_MIDI[config.minNote2] || 48; 
    const maxMidi2 = NOTE_NAME_TO_MIDI[config.maxNote2] || 72; 
    const constrainRange = config.constrainRange2;

    if (config.polyrhythmicOstinato || forceOstinato) {
        const steps = config.polyrhythmSteps || 3; 
        const noteDur = config.polyrhythmNoteDuration || 0.25;
        const patternLengthBeats = steps * noteDur; 
        const targetBeats = 16;
        
        const rhythmCell: number[] = [];
        let currentCellBeats = 0;
        
        while (currentCellBeats < patternLengthBeats - 0.01) {
            const rem = patternLengthBeats - currentCellBeats;
            const opts = [noteDur, noteDur * 2].filter(d => d <= rem + 0.001);
            const dur = opts.length > 0 ? randomItem(opts) : rem;
            if (Math.random() < 0.1) rhythmCell.push(-dur);
            else rhythmCell.push(dur);
            currentCellBeats += dur;
        }

        const effectiveMin = minMidi2;
        const effectiveMax = maxMidi2;
        const ostinatoRange = scalePool.filter(n => n >= effectiveMin && n <= effectiveMax);
        const finalPool = ostinatoRange.length > 0 ? ostinatoRange : scalePool.filter(n => n >= 48 && n <= 72);

        const pitchCellSize = Math.max(3, Math.floor(rhythmCell.length * 1.5));
        const pitchCell: number[] = [];
        for(let i=0; i<pitchCellSize; i++) {
            pitchCell.push(randomItem(finalPool));
        }

        let totalBeats = 0;
        let noteIdx = 0;
        while (totalBeats < targetBeats) {
            for (const dur of rhythmCell) {
                if (totalBeats >= targetBeats) break;
                
                const absDur = Math.abs(dur);
                const isRest = dur < 0;
                
                const groovedStart = applyGroove(totalBeats, config.subdivisionMode, config.microTimingRatio);
                const offsetSec = (config.grooveOffsets.melody2 || 0) / 1000;
                
                if (!isRest) {
                    const midi = pitchCell[noteIdx % pitchCell.length];
                    events.push({
                        noteName: MIDI_TO_NOTE_NAME[midi] || "C3",
                        midi: midi,
                        duration: absDur * beatDuration * 0.8, 
                        startTime: (groovedStart * beatDuration) + offsetSec,
                        velocity: 0.55, 
                        trackId: 2
                    });
                    noteIdx++;
                }
                
                totalBeats += absDur;
            }
        }
        return events;
    }

    if (config.melody2Behavior === 'BASS_ROOTS') {
        for (let bar = 0; bar < 4; bar++) {
            const nominalStart = bar * 4;
            const groovedStart = applyGroove(nominalStart, config.subdivisionMode, config.microTimingRatio);
            const offsetSec = (config.grooveOffsets.melody2 || 0) / 1000;
            const startTime = (groovedStart * beatDuration) + offsetSec;
            
            const refNote = primaryEvents.find(e => Math.abs(e.startTime - startTime) < 1.0);
            
            if (refNote) {
                let bassMidi = refNote.midi - 24;
                while(bassMidi < 36) bassMidi += 12; 
                
                if (constrainRange) {
                    while (bassMidi < minMidi2) bassMidi += 12;
                    while (bassMidi > maxMidi2) bassMidi -= 12;
                }

                if (!scalePool.includes(bassMidi)) {
                    const closest = scalePool.reduce((p, c) => Math.abs(c - bassMidi) < Math.abs(p - bassMidi) ? c : p);
                    bassMidi = closest;
                }
                
                events.push({
                    noteName: MIDI_TO_NOTE_NAME[bassMidi] || "C2",
                    midi: bassMidi,
                    duration: beatDuration * 2, 
                    startTime: startTime,
                    velocity: 0.7,
                    trackId: 2
                });
            }
        }
        return events;
    }

    primaryEvents.forEach((ev, idx) => {
        if (ev.trackId !== 1) return;

        let m2Midi = ev.midi;
        
        const m1Offset = (config.grooveOffsets.melody1 || 0) / 1000;
        const m2Offset = (config.grooveOffsets.melody2 || 0) / 1000;
        const baseStart = ev.startTime - m1Offset; 
        let m2Start = baseStart + m2Offset;
        let m2Dur = ev.duration;

        const currentPoolIdx = scalePool.indexOf(ev.midi);

        if (config.melody2Behavior === 'PARALLEL_3RD') {
            if (currentPoolIdx >= 2) m2Midi = scalePool[currentPoolIdx - 2];
            else m2Midi = scalePool[currentPoolIdx + 5]; 
        }
        else if (config.melody2Behavior === 'PARALLEL_6TH') {
             if (currentPoolIdx >= 5) m2Midi = scalePool[currentPoolIdx - 5];
             else m2Midi = scalePool[currentPoolIdx + 2]; 
        }
        else if (config.melody2Behavior === 'COUNTERPOINT') {
             if (idx > 0) {
                 const prevEv = primaryEvents[idx - 1];
                 const prevM2 = events[idx - 1];
                 
                 if (prevM2) {
                     const m1Interval = ev.midi - prevEv.midi;
                     const targetMidi = prevM2.midi - m1Interval;
                     m2Midi = scalePool.reduce((prev, curr) => Math.abs(curr - targetMidi) < Math.abs(prev - targetMidi) ? curr : prev);
                 }
             } else {
                 m2Midi = scalePool[Math.floor(scalePool.length / 3)]; 
             }
        }
        else if (config.melody2Behavior === 'CALL_AND_RESPONSE') {
             m2Start += (ev.duration / 2); 
             m2Midi = ev.midi - 4; 
        }
        else if (config.melody2Behavior === 'OCTAVE_DOWN') {
             m2Midi = ev.midi - 12;
        }
        else if (config.melody2Behavior === 'OBLIGATO') {
             let targetPitch = ev.midi + 12;
             if (!scalePool.includes(targetPitch)) {
                 targetPitch = scalePool.reduce((prev, curr) => Math.abs(curr - targetPitch) < Math.abs(prev - targetPitch) ? curr : prev);
             }

             // --- OBLIGATO RANGE CONSTRAINT ---
             if (constrainRange) {
                 let shifts = 0;
                 while (targetPitch < minMidi2 && shifts < 5) { targetPitch += 12; shifts++; }
                 while (targetPitch > maxMidi2 && shifts < 5) { targetPitch -= 12; shifts++; }
                 // If still out, fallback to clamp
                 if (targetPitch < minMidi2) targetPitch = minMidi2;
                 if (targetPitch > maxMidi2) targetPitch = maxMidi2;
             }
             // --------------------------------

             const durBeats = ev.duration / beatDuration;
             
             if (durBeats >= 1.0) {
                 const subDur = ev.duration / 2;
                 
                 events.push({
                     noteName: MIDI_TO_NOTE_NAME[targetPitch] || "C5",
                     midi: targetPitch,
                     duration: subDur * 0.9,
                     startTime: m2Start,
                     velocity: ev.velocity * 0.7,
                     trackId: 2
                 });
                 
                 let neighborIdx = scalePool.indexOf(targetPitch);
                 if (neighborIdx > 0) neighborIdx--; 
                 else neighborIdx++;
                 
                 let neighborPitch = scalePool[neighborIdx] || targetPitch - 2;
                 
                 // Constrain neighbor too
                 if (constrainRange) {
                     while (neighborPitch < minMidi2) neighborPitch += 12;
                     while (neighborPitch > maxMidi2) neighborPitch -= 12;
                 }

                 events.push({
                     noteName: MIDI_TO_NOTE_NAME[neighborPitch] || "B4",
                     midi: neighborPitch,
                     duration: subDur * 0.9,
                     startTime: m2Start + subDur,
                     velocity: ev.velocity * 0.6,
                     trackId: 2
                 });
                 
                 return; 
             } else {
                 m2Midi = targetPitch;
             }
        }

        if (constrainRange) {
             let shifts = 0;
             while (m2Midi < minMidi2 && shifts < 5) { m2Midi += 12; shifts++; }
             while (m2Midi > maxMidi2 && shifts < 5) { m2Midi -= 12; shifts++; }
        } else {
             if (m2Midi < 36) m2Midi += 12;
             if (m2Midi > 96) m2Midi -= 12;
        }

        if (!scalePool.includes(m2Midi)) {
             m2Midi = scalePool.reduce((prev, curr) => Math.abs(curr - m2Midi) < Math.abs(prev - m2Midi) ? curr : prev);
        }

        if (m2Midi === ev.midi && config.melody2Behavior !== 'CALL_AND_RESPONSE' && config.melody2Behavior !== 'OCTAVE_DOWN') {
            const idx = scalePool.indexOf(m2Midi);
            if (idx >= 2) m2Midi = scalePool[idx - 2];
        }

        events.push({
            noteName: MIDI_TO_NOTE_NAME[m2Midi] || "C4",
            midi: m2Midi,
            duration: m2Dur,
            startTime: m2Start,
            velocity: ev.velocity * 0.85, 
            trackId: 2
        });
    });

    return events;
};
