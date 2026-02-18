
import { NOTE_FREQUENCIES, INSTRUMENT_DEFINITIONS, InstrumentDef, MIDI_TO_NOTE_NAME } from '../constants';
import { Melody } from '../types';

class AudioService {
  private audioCtx: AudioContext | null = null;
  private timeouts: ReturnType<typeof setTimeout>[] = [];
  
  // Cache for loaded AudioBuffers: key = "instrumentName_noteName"
  private audioCache: Map<string, AudioBuffer> = new Map();
  private sampleBaseUrl = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM';

  private init() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private clearTimeouts() {
    this.timeouts.forEach(t => clearTimeout(t));
    this.timeouts = [];
  }

  private getInstrumentDef(id: string): InstrumentDef {
      return INSTRUMENT_DEFINITIONS.find(i => i.id === id) || INSTRUMENT_DEFINITIONS[0];
  }

  /**
   * Fetches a specific note sample for an instrument.
   * Handles note naming conventions (converting C# to Db if necessary for the specific library).
   */
  private async loadSample(instrumentId: string, noteName: string): Promise<void> {
    const instDef = this.getInstrumentDef(instrumentId);
    if (!instDef.soundfont) return; // Synth fallback
    
    // Check cache first
    const cacheKey = `${instDef.soundfont}_${noteName}`;
    if (this.audioCache.has(cacheKey)) return;

    // Convert note name to SoundFont convention if needed
    // MIDI-JS-Soundfonts typically uses 'Ab3' instead of 'G#3', but let's try direct first.
    // Actually, Gleitz repo uses names like "A3", "Ab3".
    let safeNoteName = noteName;
    if (noteName.includes('#')) {
        // Simple manual conversion map for sharp to flat for common octaves
        const noteMap: Record<string, string> = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' };
        const pitch = noteName.slice(0, 2);
        const octave = noteName.slice(2);
        if (noteMap[pitch]) safeNoteName = `${noteMap[pitch]}${octave}`;
    }

    const url = `${this.sampleBaseUrl}/${instDef.soundfont}-mp3/${safeNoteName}.mp3`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Failed to fetch ${url}`);
        const arrayBuffer = await response.arrayBuffer();
        if (!this.audioCtx) this.init();
        const audioBuffer = await this.audioCtx!.decodeAudioData(arrayBuffer);
        this.audioCache.set(cacheKey, audioBuffer);
    } catch (e) {
        console.warn(`Could not load sample for ${instrumentId} ${noteName}, falling back to synth.`, e);
    }
  }

  /**
   * Analyzes the melody and loads all required unique samples before playback.
   */
  public async loadSamplesForMelody(melody: Melody): Promise<void> {
      const tasks: Promise<void>[] = [];
      const uniqueNotes = new Set<string>();
      
      // Helper to add unique note/instrument combo
      const add = (instId: string, noteName: string) => {
          const key = `${instId}_${noteName}`;
          if (!uniqueNotes.has(key)) {
              uniqueNotes.add(key);
              tasks.push(this.loadSample(instId, noteName));
          }
      };

      // M1
      melody.events.filter(e => e.trackId === 1).forEach(e => add(melody.config.instrumentMelody1, e.noteName));
      // M2
      melody.events.filter(e => e.trackId === 2).forEach(e => add(melody.config.instrumentMelody2, e.noteName));
      // Arpeggiator / Harmony Track (Track 3)
      melody.events.filter(e => e.trackId === 3).forEach(e => add(melody.config.instrumentHarmony, e.noteName));
      
      // Block Chords (if any exist)
      melody.chordEvents.forEach(c => {
          c.noteNames.forEach(n => add(melody.config.instrumentHarmony, n));
      });
      
      // Humanized Chords (if any exist)
      if (melody.performedChords) {
          melody.performedChords.forEach(n => {
              const name = MIDI_TO_NOTE_NAME[n.midi] || "C3";
              add(melody.config.instrumentHarmony, name);
          });
      }

      await Promise.all(tasks);
  }

  private playClick(startTime: number, isStrong: boolean, volume: number, dest: AudioNode) {
     if (!this.audioCtx) return;
     const osc = this.audioCtx.createOscillator();
     const gain = this.audioCtx.createGain();
     
     osc.type = 'triangle';
     osc.frequency.setValueAtTime(isStrong ? 1200 : 800, startTime);
     
     gain.gain.setValueAtTime(0, startTime);
     gain.gain.linearRampToValueAtTime(volume * 0.5, startTime + 0.005);
     gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.1);
     
     osc.connect(gain);
     gain.connect(dest);
     
     osc.start(startTime);
     osc.stop(startTime + 0.1);
  }

  private playTone(
      freq: number, 
      startTime: number, 
      duration: number, 
      velocity: number, 
      destination: AudioNode, 
      instrumentId: string,
      prevFreq?: number,
      portamento: number = 0,
      vibratoRate: number = 0,
      vibratoDepth: number = 0,
      noteName?: string
  ) {
    if (!this.audioCtx) return;
    
    // Safety check
    if (!Number.isFinite(freq) || !Number.isFinite(startTime) || !Number.isFinite(duration)) return;

    const instDef = this.getInstrumentDef(instrumentId);
    
    // --- SAMPLE PLAYBACK LOGIC ---
    let buffer: AudioBuffer | undefined;
    if (noteName && instDef.soundfont) {
         // Try exact match
         buffer = this.audioCache.get(`${instDef.soundfont}_${noteName}`);
         
         // If exact match missing (e.g. Sharp/Flat issue), try converting
         if (!buffer && noteName.includes('#')) {
             const noteMap: Record<string, string> = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' };
             const pitch = noteName.slice(0, 2);
             const octave = noteName.slice(2);
             if (noteMap[pitch]) {
                 buffer = this.audioCache.get(`${instDef.soundfont}_${noteMap[pitch]}${octave}`);
             }
         }
    }

    if (buffer) {
        // --- PLAY SAMPLE ---
        const source = this.audioCtx.createBufferSource();
        source.buffer = buffer;
        
        // Handle Portamento via PlaybackRate (Pitch Bend)
        if (portamento > 0 && prevFreq && prevFreq > 0) {
             const ratio = prevFreq / freq;
             source.playbackRate.setValueAtTime(ratio, startTime);
             source.playbackRate.exponentialRampToValueAtTime(1.0, startTime + portamento);
        } else {
             source.playbackRate.value = 1.0;
        }

        const gain = this.audioCtx.createGain();
        
        // Volume logic
        const volumeMultiplier = 1.2; // Boost samples slightly
        const peakGain = Math.max(0.01, velocity) * volumeMultiplier;
        
        // ADSR for Samples
        // Attack is usually fast for samples, Release prevents clicking
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
        
        // Simple sustain/release
        const noteEnd = startTime + duration;
        gain.gain.setValueAtTime(peakGain, noteEnd);
        gain.gain.exponentialRampToValueAtTime(0.001, noteEnd + instDef.release);

        source.connect(gain);
        gain.connect(destination);
        source.start(startTime);
        source.stop(noteEnd + instDef.release + 0.5);
        return;
    }

    // --- FALLBACK SYNTH LOGIC ---
    // If sample not found or synth fallback required
    
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = instDef.oscType;

    // Portamento Logic
    if (portamento > 0 && prevFreq && prevFreq > 0 && Number.isFinite(prevFreq)) {
        osc.frequency.setValueAtTime(prevFreq, startTime);
        osc.frequency.exponentialRampToValueAtTime(freq, startTime + portamento);
    } else {
        osc.frequency.setValueAtTime(freq, startTime);
    }

    // Vibrato Logic (LFO)
    if (vibratoDepth > 0 && vibratoRate > 0) {
        const lfo = this.audioCtx.createOscillator();
        const lfoGain = this.audioCtx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = vibratoRate;
        lfoGain.gain.value = vibratoDepth * 15; 
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(startTime);
        lfo.stop(startTime + duration + 0.1);
    }

    // ADSR Envelope Logic
    const attack = instDef.attack;
    const decay = instDef.decay;
    const sustain = instDef.sustain;
    const release = instDef.release;
    
    const noteEnd = startTime + duration;

    let volumeMultiplier = 0.6;
    if (instDef.oscType === 'square') volumeMultiplier = 0.15;
    if (instDef.oscType === 'sawtooth') volumeMultiplier = 0.25;
    if (instDef.oscType === 'triangle') volumeMultiplier = 0.5;

    const peakGain = Math.max(0.01, velocity) * volumeMultiplier;
    const sustainGain = peakGain * sustain;

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.linearRampToValueAtTime(sustainGain, startTime + attack + decay);
    
    gain.gain.setValueAtTime(sustainGain, noteEnd);
    gain.gain.linearRampToValueAtTime(0, noteEnd + release);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(startTime);
    osc.stop(noteEnd + release + 0.1); 
  }

  private playChord(
      midis: number[], 
      noteNames: string[],
      startTime: number, 
      duration: number, 
      velocity: number, 
      destination: AudioNode, 
      arpeggiate: boolean, 
      beatDuration: number,
      instrumentId: string
  ) {
    if (!arpeggiate) {
        midis.forEach((midi, idx) => {
           const freq = 440 * Math.pow(2, (midi - 69) / 12);
           const name = noteNames[idx];
           // Increased mixer volume for block chords
           this.playTone(freq, startTime, duration, velocity * 0.75, destination, instrumentId, undefined, 0, 0, 0, name);
        });
    } else {
        // Fallback for simple arp if using Block Chords (legacy path)
        const stepDuration = beatDuration * 0.5;
        const steps = Math.floor(duration / stepDuration);
        
        for (let i = 0; i < steps; i++) {
           const noteIndex = i % midis.length;
           const midi = midis[noteIndex];
           const name = noteNames[noteIndex];
           const freq = 440 * Math.pow(2, (midi - 69) / 12);
           const noteTime = startTime + (i * stepDuration);
           this.playTone(freq, noteTime, stepDuration * 0.9, velocity * 0.85, destination, instrumentId, undefined, 0, 0, 0, name);
        }
    }
  }

  public async playMelody(
    melody: Melody, 
    onNoteStart: (noteName: string, trackId: number) => void,
    onMeasureStart: (measure: number) => void,
    onComplete: () => void
  ) {
    const ctx = this.init();
    this.clearTimeouts();
    
    const now = ctx.currentTime;
    const beatDuration = 60 / melody.config.bpm;
    const barDuration = beatDuration * 4;
    
    const masterGain = ctx.createGain();
    masterGain.gain.value = 1.0; 
    masterGain.connect(ctx.destination);

    // Schedule Measure Updates
    for (let i = 0; i < 4; i++) {
        const measureTime = i * barDuration * 1000;
        const t = setTimeout(() => onMeasureStart(i + 1), measureTime);
        this.timeouts.push(t);
    }
    const endT = setTimeout(() => onMeasureStart(0), melody.totalDuration * 1000);
    this.timeouts.push(endT);

    // --- METRONOME ---
    if (melody.config.metronome) {
        const totalBeats = Math.ceil(melody.totalDuration / beatDuration);
        for(let i=0; i<totalBeats; i++) {
            const clickTime = now + (i * beatDuration);
            const isStrong = i % 4 === 0;
            this.playClick(clickTime, isStrong, melody.config.volMetronome || 0.5, masterGain);
        }
    }

    let lastM1Freq = 0;
    const sortedEvents = [...melody.events].sort((a,b) => a.startTime - b.startTime);

    sortedEvents.forEach((event) => {
      const freq = NOTE_FREQUENCIES[event.noteName];
      const start = now + event.startTime;
      
      // Determine Instrument and Volume based on Track ID
      // Track 1: Melody 1
      // Track 2: Melody 2
      // Track 3: Harmony/Arpeggiator
      
      let instrumentId = melody.config.instrumentMelody1;
      let mixVolume = event.velocity * melody.config.volMelody1;

      if (event.trackId === 2) {
          instrumentId = melody.config.instrumentMelody2;
          mixVolume = event.velocity * melody.config.volMelody2;
      } else if (event.trackId === 3) {
          instrumentId = melody.config.instrumentHarmony;
          mixVolume = event.velocity * melody.config.volHarmony;
      }
      
      const portamento = (event.trackId === 1) ? melody.config.portamento : 0;
      const vibRate = (event.trackId === 1) ? melody.config.vibratoRate : 0;
      const vibDepth = (event.trackId === 1) ? melody.config.vibratoDepth : 0;
      const prevFreq = (event.trackId === 1) ? lastM1Freq : 0;

      this.playTone(
          freq, start, event.duration, mixVolume, masterGain, instrumentId,
          prevFreq, portamento, vibRate, vibDepth, event.noteName
      );

      if (event.trackId === 1 && Number.isFinite(freq)) lastM1Freq = freq;

      const timeUntilStart = (start - now) * 1000;
      const durationMs = event.duration * 1000;

      if (timeUntilStart >= 0) {
        const t1 = setTimeout(() => {
            onNoteStart(event.noteName, event.trackId);
            const t2 = setTimeout(() => onNoteStart('', event.trackId), durationMs * 0.9);
            this.timeouts.push(t2);
        }, timeUntilStart);
        this.timeouts.push(t1);
      }
    });

    // --- HARMONY (Block vs Human) ---
    // If not using Arpeggiator (Track 3 in events), we might use block chords or humanizer
    if (!melody.config.arpeggiation) {
        if (melody.performedChords && melody.config.humanizeEnabled) {
            // Use Humanized Notes
            melody.performedChords.forEach(note => {
                const start = now + (note.startMs / 1000);
                const duration = note.durationMs / 1000;
                const mixVolume = note.velocity * melody.config.volHarmony;
                const noteName = MIDI_TO_NOTE_NAME[note.midi] || "C3";
                const freq = NOTE_FREQUENCIES[noteName] || 440 * Math.pow(2, (note.midi - 69) / 12);
                
                this.playTone(
                    freq, start, duration, mixVolume, masterGain, melody.config.instrumentHarmony, 
                    undefined, 0, 0, 0, noteName
                );
            });
        } else {
            // Fallback to Block Chords
            if (melody.chordEvents) {
              melody.chordEvents.forEach(chord => {
                 const start = now + chord.startTime;
                 const mixVolume = chord.velocity * melody.config.volHarmony;
                 
                 this.playChord(
                     chord.midis, 
                     chord.noteNames,
                     start, 
                     chord.duration, 
                     mixVolume, 
                     masterGain, 
                     false, // Arpeggiation handled by engine now
                     beatDuration,
                     melody.config.instrumentHarmony
                 );
              });
            }
        }
    }

    const completeT = setTimeout(() => {
      onComplete();
    }, melody.totalDuration * 1000 + 200);
    this.timeouts.push(completeT);
  }

  public async recordMelody(melody: Melody): Promise<string> {
    const ctx = this.init();
    // Preload samples just in case they weren't loaded yet
    await this.loadSamplesForMelody(melody);

    const beatDuration = 60 / melody.config.bpm;
    
    const dest = ctx.createMediaStreamDestination();
    const recorder = new MediaRecorder(dest.stream);
    const chunks: Blob[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    return new Promise((resolve, reject) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        resolve(url);
      };

      recorder.start();

      const now = ctx.currentTime;
      const bufferTime = 0.5; // Slight buffer to ensure samples start cleanly
      
      // --- METRONOME (Recorded) ---
      if (melody.config.metronome) {
        const totalBeats = Math.ceil(melody.totalDuration / beatDuration);
        for(let i=0; i<totalBeats; i++) {
            const clickTime = now + bufferTime + (i * beatDuration);
            const isStrong = i % 4 === 0;
            this.playClick(clickTime, isStrong, melody.config.volMetronome || 0.5, dest);
        }
      }

      let lastM1Freq = 0;
      const sortedEvents = [...melody.events].sort((a,b) => a.startTime - b.startTime);

      sortedEvents.forEach((event) => {
        const freq = NOTE_FREQUENCIES[event.noteName];
        
        let instrumentId = melody.config.instrumentMelody1;
        let mixVolume = event.velocity * melody.config.volMelody1;

        if (event.trackId === 2) {
            instrumentId = melody.config.instrumentMelody2;
            mixVolume = event.velocity * melody.config.volMelody2;
        } else if (event.trackId === 3) {
            instrumentId = melody.config.instrumentHarmony;
            mixVolume = event.velocity * melody.config.volHarmony;
        }

        const portamento = (event.trackId === 1) ? melody.config.portamento : 0;
        const vibRate = (event.trackId === 1) ? melody.config.vibratoRate : 0;
        const vibDepth = (event.trackId === 1) ? melody.config.vibratoDepth : 0;
        const prevFreq = (event.trackId === 1) ? lastM1Freq : 0;

        this.playTone(
            freq, now + bufferTime + event.startTime, event.duration, mixVolume, dest, instrumentId,
            prevFreq, portamento, vibRate, vibDepth, event.noteName
        );
        
        if (event.trackId === 1 && Number.isFinite(freq)) lastM1Freq = freq;
      });

      // --- HARMONY (Recording) ---
      if (!melody.config.arpeggiation) {
          if (melody.performedChords && melody.config.humanizeEnabled) {
              melody.performedChords.forEach(note => {
                const start = now + bufferTime + (note.startMs / 1000);
                const duration = note.durationMs / 1000;
                const mixVolume = note.velocity * melody.config.volHarmony;
                const noteName = MIDI_TO_NOTE_NAME[note.midi] || "C3";
                const freq = NOTE_FREQUENCIES[noteName] || 440 * Math.pow(2, (note.midi - 69) / 12);
                
                this.playTone(
                    freq, start, duration, mixVolume, dest, melody.config.instrumentHarmony, 
                    undefined, 0, 0, 0, noteName
                );
            });
          } else {
              if (melody.chordEvents) {
                melody.chordEvents.forEach(chord => {
                  const mixVolume = chord.velocity * melody.config.volHarmony;
                  this.playChord(
                     chord.midis, 
                     chord.noteNames,
                     now + bufferTime + chord.startTime, 
                     chord.duration, 
                     mixVolume, 
                     dest,
                     false,
                     beatDuration,
                     melody.config.instrumentHarmony
                  );
                });
              }
          }
      }

      const totalTime = (melody.totalDuration + bufferTime + 1.0) * 1000;
      setTimeout(() => {
        recorder.stop();
      }, totalTime);
    });
  }
}

export const audioService = new AudioService();
