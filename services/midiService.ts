
import { Melody } from '../types';
import { INSTRUMENT_DEFINITIONS } from '../constants';

class MidiService {
  private writeString(view: DataView, offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
    return offset + string.length;
  }

  private writeInt32(view: DataView, offset: number, value: number) {
    view.setUint32(offset, value, false);
    return offset + 4;
  }

  private writeInt16(view: DataView, offset: number, value: number) {
    view.setUint16(offset, value, false);
    return offset + 2;
  }

  private writeVarInt(bytes: number[], value: number) {
    let buffer = value & 0x7F;
    while ((value >>= 7)) {
      buffer <<= 8;
      buffer |= ((value & 0x7F) | 0x80);
    }
    while (true) {
      bytes.push(buffer & 0xFF);
      if (buffer & 0x80) buffer >>= 8;
      else break;
    }
  }

  public generateMidiFile(melody: Melody): Blob {
    // 1. Prepare Events
    // MIDI Format 1 (Multiple tracks)
    // Track 1: Tempo / Meta
    // Track 2: Melody 1
    // Track 3: Melody 2
    // Track 4: Harmony

    const TICKS_PER_BEAT = 480;
    const bpm = melody.config.bpm;
    const microsecondsPerBeat = Math.round(60000000 / bpm);

    interface MidiEvent {
        time: number; // absolute ticks
        type: 'noteOn' | 'noteOff' | 'programChange';
        channel: number;
        note?: number;
        velocity?: number;
        program?: number;
    }

    const createTrackBytes = (events: MidiEvent[], channel: number, name: string): number[] => {
        const bytes: number[] = [];
        
        // Track Header "MTrk"
        // Length placeholder (4 bytes) - fill later
        
        // Track Name Meta Event
        bytes.push(0x00, 0xFF, 0x03); // Delta 0, Meta 03 (Track Name)
        const nameBytes = name.split('').map(c => c.charCodeAt(0));
        this.writeVarInt(bytes, nameBytes.length);
        bytes.push(...nameBytes);

        // Sort events by time
        events.sort((a, b) => a.time - b.time);

        let lastTime = 0;

        events.forEach(e => {
            const deltaTime = Math.max(0, Math.round(e.time - lastTime));
            this.writeVarInt(bytes, deltaTime);
            lastTime = e.time;

            if (e.type === 'noteOn') {
                const status = 0x90 | channel;
                bytes.push(status, e.note!, e.velocity!);
            } else if (e.type === 'noteOff') {
                const status = 0x80 | channel;
                bytes.push(status, e.note!, 0);
            } else if (e.type === 'programChange') {
                const status = 0xC0 | channel;
                bytes.push(status, e.program!);
            }
        });

        // End of Track
        bytes.push(0x00, 0xFF, 0x2F, 0x00);
        
        return bytes;
    };

    const tracks: number[][] = [];
    
    // --- Tempo Track ---
    const tempoBytes: number[] = [];
    // Delta 0, Meta 51 (Set Tempo), Len 3
    tempoBytes.push(0x00, 0xFF, 0x51, 0x03);
    tempoBytes.push((microsecondsPerBeat >> 16) & 0xFF);
    tempoBytes.push((microsecondsPerBeat >> 8) & 0xFF);
    tempoBytes.push(microsecondsPerBeat & 0xFF);
    // End Track
    tempoBytes.push(0x00, 0xFF, 0x2F, 0x00);
    tracks.push(tempoBytes);

    // --- Helper to get GM Number ---
    const getGmForId = (id: string) => {
        const def = INSTRUMENT_DEFINITIONS.find(i => i.id === id);
        return def ? def.gmProgram : 0;
    };

    // --- Melody Tracks ---
    // Convert our seconds-based events to Tick-based MIDI events
    const secondsToTicks = (secs: number) => {
        const beatDur = 60 / bpm;
        return (secs / beatDur) * TICKS_PER_BEAT;
    };

    const melody1Events: MidiEvent[] = [];
    // Add Program Change for M1
    melody1Events.push({ time: 0, type: 'programChange', channel: 0, program: getGmForId(melody.config.instrumentMelody1) });

    const melody2Events: MidiEvent[] = [];
    // Add Program Change for M2
    melody2Events.push({ time: 0, type: 'programChange', channel: 0, program: getGmForId(melody.config.instrumentMelody2) });

    const harmonyEvents: MidiEvent[] = [];
    // Add Program Change for Harmony
    harmonyEvents.push({ time: 0, type: 'programChange', channel: 0, program: getGmForId(melody.config.instrumentHarmony) });

    melody.events.forEach(e => {
        const startTick = secondsToTicks(e.startTime);
        const endTick = secondsToTicks(e.startTime + e.duration);
        const vel = Math.min(127, Math.round(e.velocity * 127));
        
        let list = melody1Events;
        if (e.trackId === 2) list = melody2Events;
        else if (e.trackId === 3) list = harmonyEvents; // Track 3 is Arpeggiator (when Arp is ON)
        
        list.push({ time: startTick, type: 'noteOn', channel: 0, note: e.midi, velocity: vel });
        list.push({ time: endTick, type: 'noteOff', channel: 0, note: e.midi, velocity: 0 });
    });

    // HARMONY HANDLING
    if (!melody.config.arpeggiation) {
        // If Arp is OFF, we check for Humanized Performance OR fallback to Block Chords
        if (melody.performedChords && melody.config.humanizeEnabled) {
            // --- HUMANIZED EXPORT ---
            melody.performedChords.forEach(n => {
                 // PerformedNote uses ms, convert to seconds
                 const startSec = n.startMs / 1000;
                 const durSec = n.durationMs / 1000;
                 
                 const startTick = secondsToTicks(startSec);
                 const endTick = secondsToTicks(startSec + durSec);
                 const vel = Math.min(127, Math.round(n.velocity * 127));

                 harmonyEvents.push({ time: startTick, type: 'noteOn', channel: 0, note: n.midi, velocity: vel });
                 harmonyEvents.push({ time: endTick, type: 'noteOff', channel: 0, note: n.midi, velocity: 0 });
            });
        } else if (melody.chordEvents) {
            // --- BLOCK CHORD FALLBACK ---
            melody.chordEvents.forEach(c => {
                 const startTick = secondsToTicks(c.startTime);
                 const endTick = secondsToTicks(c.startTime + c.duration);
                 const vel = Math.min(127, Math.round(c.velocity * 127));
                 
                 c.midis.forEach(m => {
                    harmonyEvents.push({ time: startTick, type: 'noteOn', channel: 0, note: m, velocity: vel });
                    harmonyEvents.push({ time: endTick, type: 'noteOff', channel: 0, note: m, velocity: 0 });
                 });
            });
        }
    }

    // Channel 0 for M1, Channel 1 for M2, Channel 2 for Harmony
    tracks.push(createTrackBytes(melody1Events, 0, 'Melody 1'));
    if (melody2Events.length > 1) tracks.push(createTrackBytes(melody2Events, 1, 'Melody 2')); 
    if (harmonyEvents.length > 1) tracks.push(createTrackBytes(harmonyEvents, 2, 'Harmony'));

    // --- Build Final File ---
    const totalSize = 14 + tracks.reduce((acc, t) => acc + 8 + t.length, 0); // approx header
    const buffer = new ArrayBuffer(totalSize * 2); // safe margin
    const view = new DataView(buffer);
    let offset = 0;

    // Header Chunk
    offset = this.writeString(view, offset, 'MThd');
    offset = this.writeInt32(view, offset, 6);
    offset = this.writeInt16(view, offset, 1); // Format 1
    offset = this.writeInt16(view, offset, tracks.length);
    offset = this.writeInt16(view, offset, TICKS_PER_BEAT);

    // Track Chunks
    tracks.forEach(tBytes => {
        offset = this.writeString(view, offset, 'MTrk');
        offset = this.writeInt32(view, offset, tBytes.length);
        tBytes.forEach(b => {
            view.setUint8(offset++, b);
        });
    });

    return new Blob([new Uint8Array(buffer, 0, offset)], { type: 'audio/midi' });
  }
}

export const midiService = new MidiService();
