
import React, { useState, useCallback } from 'react';
import Piano from './components/Piano';
import Controls from './components/Controls';
import { compose } from './services/composer';
import { audioService } from './services/audioService';
import { midiService } from './services/midiService';
import { Melody, PlaybackState, CompositionConfig } from './types';
import { Music4, Loader } from 'lucide-react';
import { DEFAULT_HPL_CONFIG } from './services/engines/humanizerConstants';
import { ARPEGGIATOR_PRESETS } from './constants';

const App: React.FC = () => {
  const [melody, setMelody] = useState<Melody | null>(null);
  const [activeNotes, setActiveNotes] = useState<{ note: string, type: 'primary' | 'secondary' | 'harmony' }[]>([]);
  const [playbackState, setPlaybackState] = useState<PlaybackState>(PlaybackState.Idle);
  const [currentMeasure, setCurrentMeasure] = useState<number>(0);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  
  // Default Configuration
  const [config, setConfig] = useState<CompositionConfig>({
    bpm: 100,
    minNote: 'C3',
    maxNote: 'C5',
    
    useFirstNote: true,
    firstNote: 'C4',
    
    useLastNote: true,
    lastNote: 'C4',
    
    contour: 'QA',
    contourContrast: 1.0, 
    pivotCenter: 'V', 
    
    activeBlendContours: ['ARCH', 'STEP'],
    blendWeights: {
      'ARCH': 100,
      'STEP': 100,
      'WAVE': 100,
      'PIVOT': 100,
      'SEQUENTIAL': 100,
      'RANDOM_WALK': 100,
    },
    keyCenter: 0, // C
    scale: 'MAJOR',
    
    enabledRhythmIds: ['whole', 'half', 'quarter', 'eighth', 'dotted_quarter'],
    tripletChance: 0.5,
    dottedChance: 0.5,
    customShape: [20, 80, 40],

    // Rhythm Feel
    swing: false,
    polyrhythm: false,
    syncopation: false,
    ostinato: false,
    backbeat: false,
    staccato: false,
    legato: false,
    polyrhythmicOstinato: false,
    polyrhythmSteps: 3,
    polyrhythmNoteDuration: 0.25,

    // Groove Engine
    subdivisionMode: 'STRAIGHT',
    microTimingRatio: 0.5,
    grooveOffsets: {
      melody1: 0,
      melody2: 0,
      harmony: 0
    },
    rhythmicDensityArc: 'EVEN',
    
    // Dynamics
    restProbability: 0.05,
    velocityVariance: 0.1,
    velocityPitchInfluence: 0.5,
    velocityAccentInfluence: 0.5,
    
    // Articulation
    portamento: 0.0,
    vibratoRate: 5.0,
    vibratoDepth: 0.0,

    // Instruments
    instrumentMelody1: 'acoustic_grand',
    instrumentMelody2: 'electric_piano',
    instrumentHarmony: 'string_ensemble_1',

    // Accompaniment
    harmony: false,
    arpeggiation: false,
    
    // Default Arp Config
    arpConfig: ARPEGGIATOR_PRESETS['STRAIGHT'],

    chordStyle: 'BASIC',
    harmonyRhythm: 'SUSTAINED',
    harmonyNoteLength: 0,
    voicingType: 'AUTO',
    progression: ['AUTO', 'AUTO', 'AUTO', 'AUTO'],

    // Melody 2
    enableMelody2: false,
    melody2Behavior: 'PARALLEL_3RD',
    minNote2: 'C3',
    maxNote2: 'C5',
    constrainRange2: false,

    // Mixer
    volMelody1: 0.8,
    volMelody2: 0.6,
    volHarmony: 0.5,
    
    // Metronome
    metronome: false,
    volMetronome: 0.5,

    // Humanize
    humanizeEnabled: false,
    humanizeProfile: 'soloBallad',
    humanizeConfig: DEFAULT_HPL_CONFIG
  });

  const handleNoteStart = useCallback((noteName: string, trackId: number) => {
      // trackId 1 = Primary, 2 = Secondary, 3 = Harmony
      const typeMap: Record<number, 'primary' | 'secondary' | 'harmony'> = { 1: 'primary', 2: 'secondary', 3: 'harmony' };
      const type = typeMap[trackId] || 'primary';

      if (!noteName) {
          // handled by cleanup usually
      } else {
          setActiveNotes(prev => [
             ...prev.filter(n => n.type !== type), 
             { note: noteName, type }
          ]);
      }
  }, []);

  const handleNoteEnd = useCallback((trackId: number) => {
      const typeMap: Record<number, 'primary' | 'secondary' | 'harmony'> = { 1: 'primary', 2: 'secondary', 3: 'harmony' };
      const type = typeMap[trackId] || 'primary';
      setActiveNotes(prev => prev.filter(n => n.type !== type));
  }, []);

  const handleCompose = useCallback(async () => {
    if (playbackState !== PlaybackState.Idle) return;

    setPlaybackState(PlaybackState.Playing);
    setCurrentMeasure(0);
    setIsLoadingSamples(true);
    
    // 1. Generate Logic
    const newMelody = compose(config);
    setMelody(newMelody);

    // 2. Preload Samples
    await audioService.loadSamplesForMelody(newMelody);
    setIsLoadingSamples(false);

    // 3. Play
    await audioService.playMelody(
      newMelody,
      (note, trackId) => {
          if (note) handleNoteStart(note, trackId);
          else handleNoteEnd(trackId);
      },
      (measure) => setCurrentMeasure(measure),
      () => {
        setActiveNotes([]);
        setCurrentMeasure(0);
        setPlaybackState(PlaybackState.Idle);
      }
    );
  }, [config, playbackState, handleNoteStart, handleNoteEnd]);

  const handleReplay = useCallback(async () => {
    if (!melody || playbackState !== PlaybackState.Idle) return;

    setPlaybackState(PlaybackState.Playing);
    setCurrentMeasure(0);
    setIsLoadingSamples(true);
    
    await audioService.loadSamplesForMelody(melody);
    setIsLoadingSamples(false);

    await audioService.playMelody(
      melody,
      (note, trackId) => {
          if (note) handleNoteStart(note, trackId);
          else handleNoteEnd(trackId);
      },
      (measure) => setCurrentMeasure(measure),
      () => {
        setActiveNotes([]);
        setCurrentMeasure(0);
        setPlaybackState(PlaybackState.Idle);
      }
    );
  }, [melody, playbackState, handleNoteStart, handleNoteEnd]);

  const handleSave = useCallback(async () => {
    if (!melody || playbackState !== PlaybackState.Idle) return;

    setPlaybackState(PlaybackState.Recording);
    setIsLoadingSamples(true);
    await audioService.loadSamplesForMelody(melody);
    setIsLoadingSamples(false);
    
    const url = await audioService.recordMelody(melody);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `melody_${Date.now()}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    setPlaybackState(PlaybackState.Idle);
  }, [melody, playbackState]);

  const handleExportMidi = useCallback(() => {
    if (!melody) return;
    
    const blob = midiService.generateMidiFile(melody);
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `composition_${Date.now()}.mid`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [melody]);

  return (
    <div className="w-full flex flex-col items-center gap-6 animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="text-center space-y-2 mb-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/20 mb-4">
          <Music4 className="text-white" size={32} />
        </div>
        <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 via-purple-300 to-indigo-300">
          Melody Composer AI
        </h1>
        <p className="text-slate-400">Advanced algorithmic music generation engine</p>
      </div>

      {/* Visualizer */}
      <Piano activeNotes={activeNotes} currentMeasure={currentMeasure} />

      {/* Controls */}
      <Controls 
        config={config}
        setConfig={setConfig}
        onCompose={handleCompose}
        onReplay={handleReplay}
        onSave={handleSave}
        onExportMidi={handleExportMidi}
        playbackState={playbackState}
        hasMelody={!!melody}
      />

      {/* Loading Overlay */}
      {isLoadingSamples && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
              <div className="bg-slate-900 border border-indigo-500/30 p-6 rounded-xl shadow-2xl flex flex-col items-center gap-4">
                  <Loader className="animate-spin text-indigo-400" size={32} />
                  <div className="text-center">
                      <h3 className="text-white font-bold text-lg">Loading Instrument Samples</h3>
                      <p className="text-slate-400 text-sm">Fetching high-quality audio files...</p>
                  </div>
              </div>
          </div>
      )}
      
      {/* Footer */}
      <div className="mt-8 text-xs text-slate-600 font-mono">
        v3.1.0 • Modular Audio Engine • React
      </div>
    </div>
  );
};

export default App;
