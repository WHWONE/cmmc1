
import React, { useState } from 'react';
import { Music, Play, Download, Loader2, Settings2, Sliders, Activity, HelpCircle, Zap, GitCommit, Layers, Edit3, Shuffle, Copy, Volume2, FileAudio, Keyboard, Clock, Mic, Waves, RotateCcw } from 'lucide-react';
import { PlaybackState, CompositionConfig, ContourType, HumanizeProfileName, ArpStyleName, ArpeggiatorConfig } from '../types';
import { NOTE_NAMES_IN_ORDER, AVAILABLE_RHYTHMS, SCALE_OPTIONS, KEYS, CHORD_STYLE_OPTIONS, VOICING_OPTIONS, HARMONY_RHYTHM_OPTIONS, BLENDABLE_CONTOURS, MELODY2_BEHAVIORS, GROOVE_SUBDIVISION_OPTIONS, RHYTHMIC_ARC_OPTIONS, PIVOT_CENTER_OPTIONS, INSTRUMENT_DEFINITIONS, ARPEGGIATOR_PRESETS, ARP_GROOVE_PATTERNS } from '../constants';
import ChordProgressionModal from './ChordProgressionModal';
import { TwoHandProfiles } from '../services/engines/humanizerConstants';

interface ControlsProps {
  config: CompositionConfig;
  setConfig: (config: CompositionConfig) => void;
  onCompose: () => void;
  onReplay: () => void;
  onSave: () => void;
  onExportMidi: () => void;
  playbackState: PlaybackState;
  hasMelody: boolean;
}

// Reusable Tooltip Component
const InfoTooltip: React.FC<{ text: string }> = ({ text }) => (
  <div className="group relative inline-flex items-center justify-center ml-1.5 cursor-help">
    <HelpCircle size={14} className="text-slate-500 hover:text-indigo-400 transition-colors" />
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-slate-800 border border-indigo-500/30 text-xs text-slate-200 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 pointer-events-none text-center leading-relaxed">
      {text}
      <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-800"></div>
    </div>
  </div>
);

const CONTOUR_OPTIONS: { id: ContourType; label: string; desc: string }[] = [
  { id: 'QA', label: 'Q & A', desc: 'Call and response structure. Bars 1-2 ask, 3-4 answer.' },
  { id: 'ARCH', label: 'Arch', desc: 'Gradually rises to a peak then descends.' },
  { id: 'SEQUENTIAL', label: 'Sequential', desc: 'Repeats melodic motifs and interval patterns.' },
  { id: 'PIVOT', label: 'Pivot', desc: 'Melody circles tightly around a center pitch (V or III).' },
  { id: 'STEP', label: 'Stepwise', desc: 'Moves mostly by single steps (no leaps).' },
  { id: 'WAVE', label: 'Wave', desc: 'Strict periodic Sine/Cosine oscillation.' },
  { id: 'UNDULATING', label: 'Undulating', desc: 'Organic, non-repeating smooth drift.' },
  { id: 'RANDOM_WALK', label: 'Random Walk', desc: 'Unpredictable path moving to nearby notes.' },
  { id: 'SCALE', label: 'Scale Run', desc: 'Continuous ascending or descending runs.' },
  { id: 'CUSTOM_SHAPE', label: 'Custom Shape', desc: 'Define peak/valley points for each bar.' },
  { id: 'BLEND', label: 'Blend', desc: 'Combine multiple contours together.' },
];

const Controls: React.FC<ControlsProps> = ({ 
  config,
  setConfig,
  onCompose, 
  onReplay, 
  onSave, 
  onExportMidi,
  playbackState, 
  hasMelody 
}) => {
  const [isProgressionModalOpen, setIsProgressionModalOpen] = useState(false);
  const [customGrooveInput, setCustomGrooveInput] = useState("");

  const isPlaying = playbackState === PlaybackState.Playing;
  const isRecording = playbackState === PlaybackState.Recording;
  const isBusy = isPlaying || isRecording;
  
  const isArpeggiatorOn = config.harmony && config.arpeggiation;

  const handleConfigChange = (key: keyof CompositionConfig, value: any) => {
    setConfig({ ...config, [key]: value });
  };

  const updateHumanizeSetting = (section: 'fingerOffsets' | 'timing', key: string, value: number) => {
    const currentHpl = config.humanizeConfig || {};
    const sectionObj = currentHpl[section] || {};
    
    const newHpl = {
        ...currentHpl,
        [section]: {
            ...sectionObj,
            [key]: value
        }
    };
    handleConfigChange('humanizeConfig', newHpl);
  };

  const updateArpSetting = (key: string, value: any) => {
      const newArpConfig = { ...config.arpConfig, [key]: value };
      handleConfigChange('arpConfig', newArpConfig);
  };

  // Helper for batch updates to avoid stale closure issues
  const updateArpSettings = (updates: Partial<ArpeggiatorConfig>) => {
      const newArpConfig = { ...config.arpConfig, ...updates };
      handleConfigChange('arpConfig', newArpConfig);
  };
  
  const handleArpGrooveChange = (grooveId: string) => {
      if (grooveId === 'CUSTOM') {
          updateArpSettings({ grooveId: 'CUSTOM' });
          // Don't change pattern yet, let user type
          return;
      }
      const preset = ARP_GROOVE_PATTERNS.find(p => p.id === grooveId);
      if (preset) {
          updateArpSettings({ 
              grooveId: grooveId,
              groovePattern: preset.pattern
          });
      }
  };

  const handleCustomGrooveSubmit = () => {
      const parts = customGrooveInput.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0);
      if (parts.length > 0) {
          updateArpSettings({
              grooveId: 'CUSTOM',
              groovePattern: parts
          });
      }
  };

  const handleResetGroove = () => {
      updateArpSettings({
          grooveId: 'STRAIGHT',
          groovePattern: [1]
      });
      setCustomGrooveInput("");
  };

  const applyArpPreset = (presetName: string) => {
      const preset = ARPEGGIATOR_PRESETS[presetName];
      if (preset) handleConfigChange('arpConfig', preset);
  };

  const updateShapePoint = (index: number, val: number) => {
    const newShape = [...config.customShape] as [number, number, number];
    newShape[index] = val;
    handleConfigChange('customShape', newShape);
  };

  const toggleRhythm = (id: string) => {
    const current = config.enabledRhythmIds;
    let next: string[];
    
    if (current.includes(id)) {
      if (current.length === 1) return;
      next = current.filter(r => r !== id);
    } else {
      next = [...current, id];
    }
    handleConfigChange('enabledRhythmIds', next);
  };
  
  const toggleBlendContour = (id: ContourType) => {
      const current = config.activeBlendContours;
      let next: ContourType[];
      if (current.includes(id)) {
          next = current.filter(c => c !== id);
      } else {
          next = [...current, id];
      }
      handleConfigChange('activeBlendContours', next);
  };

  const updateBlendWeight = (id: string, val: number) => {
      const newWeights = { ...config.blendWeights, [id]: val };
      handleConfigChange('blendWeights', newWeights);
  };

  const validFirstLastNotes = NOTE_NAMES_IN_ORDER.filter(n => {
     const nIdx = NOTE_NAMES_IN_ORDER.indexOf(n);
     const minIdx = NOTE_NAMES_IN_ORDER.indexOf(config.minNote);
     const maxIdx = NOTE_NAMES_IN_ORDER.indexOf(config.maxNote);
     return nIdx >= minIdx && nIdx <= maxIdx;
  });

  const RHYTHM_FEEL_OPTIONS = [
    { key: 'swing', label: 'Swing', desc: 'Jazz/Shuffle feel' },
    { key: 'polyrhythm', label: 'Polyrhythm', desc: '3-over-4 patterns' },
    { key: 'syncopation', label: 'Syncopation', desc: 'Off-beat accents' },
    { key: 'ostinato', label: 'Ostinato', desc: 'Repeating rhythm motif' },
    { key: 'backbeat', label: 'Backbeat', desc: 'Strong accents on 2 & 4' },
    { key: 'staccato', label: 'Staccato', desc: 'Short, detached notes' },
    { key: 'legato', label: 'Legato', desc: 'Smooth, connected notes' },
  ];

  return (
    <div className="w-full mt-6 space-y-6">
      <ChordProgressionModal 
        isOpen={isProgressionModalOpen}
        onClose={() => setIsProgressionModalOpen(false)}
        currentProgression={config.progression}
        onSave={(progression) => handleConfigChange('progression', progression)}
      />

      {/* Configuration Panel */}
      <div className="bg-slate-900/50 p-6 rounded-xl border border-white/5 space-y-6">
        
        {/* Section: Human Performance Layer */}
        <div className={`space-y-4 transition-opacity duration-300 ${isArpeggiatorOn ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
            <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
                <Mic size={18} />
                <span>Human Performance Layer</span>
                {isArpeggiatorOn && <span className="text-xs text-amber-500 font-mono ml-auto">OVERRIDDEN BY ARPEGGIATOR</span>}
            </div>
            <div className="flex flex-col gap-4 bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                <div className="flex items-center justify-between">
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                            type="checkbox" 
                            checked={config.humanizeEnabled} 
                            disabled={isArpeggiatorOn}
                            onChange={(e) => handleConfigChange('humanizeEnabled', e.target.checked)}
                            className="sr-only peer disabled:cursor-not-allowed" 
                        />
                        <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        <span className="ml-3 text-sm font-medium text-slate-300">
                            Enable Human Performance
                            {isArpeggiatorOn && <div className="text-[10px] text-amber-500 font-normal mt-0.5">Disabled: Arpeggiation is active in Accompaniment</div>}
                        </span>
                    </label>
                </div>

                {config.humanizeEnabled && !isArpeggiatorOn && (
                    <div className="animate-in fade-in slide-in-from-top-1 space-y-4">
                        <div>
                            <label className="text-xs uppercase tracking-wider text-slate-500 block mb-2">Performance Style</label>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {Object.entries(TwoHandProfiles).map(([key, profile]) => (
                                    <button
                                        key={key}
                                        onClick={() => handleConfigChange('humanizeProfile', key as HumanizeProfileName)}
                                        className={`
                                            p-2 rounded-lg text-xs font-medium border transition-all duration-200 text-center
                                            ${config.humanizeProfile === key 
                                                ? 'bg-indigo-600 border-indigo-500 text-white shadow-md' 
                                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-750 hover:border-slate-600'
                                            }
                                        `}
                                    >
                                        {profile.name.replace(/([A-Z])/g, ' $1').trim()}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Timing and Jitter Controls */}
                        <div className="mt-4 p-3 bg-slate-900/40 rounded-lg border border-slate-700/50">
                            <h4 className="text-[10px] uppercase text-slate-500 font-bold mb-3">Humanization Intensity</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                                        <span>Finger Strength</span>
                                        <span className="text-indigo-400 font-mono">{(config.humanizeConfig?.fingerOffsets?.intensity ?? 1.0).toFixed(1)}x</span>
                                    </label>
                                    <input 
                                        type="range" min="0" max="3" step="0.1"
                                        value={config.humanizeConfig?.fingerOffsets?.intensity ?? 1.0}
                                        onChange={(e) => updateHumanizeSetting('fingerOffsets', 'intensity', parseFloat(e.target.value))}
                                        className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                    />
                                    <p className="text-[9px] text-slate-500 mt-1">Roll Speed (Higher = Slower/Looser)</p>
                                </div>
                                <div>
                                    <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                                        <span>Random Jitter</span>
                                        <span className="text-indigo-400 font-mono">{config.humanizeConfig?.timing?.humanizeTimingMs ?? 5}ms</span>
                                    </label>
                                    <input 
                                        type="range" min="0" max="30" step="1"
                                        value={config.humanizeConfig?.timing?.humanizeTimingMs ?? 5}
                                        onChange={(e) => updateHumanizeSetting('timing', 'humanizeTimingMs', parseInt(e.target.value))}
                                        className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                    />
                                    <p className="text-[9px] text-slate-500 mt-1">Timing Inconsistency</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>

        {/* Section 1: Core Parameters */}
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
            <div className="flex items-center gap-2">
                <Settings2 size={18} />
                <span>Core Parameters</span>
            </div>
            <button 
                onClick={onCompose}
                disabled={isBusy}
                className="flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs rounded-md shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Quick Compose"
            >
                <Music size={12} />
                <span>Quick Compose</span>
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                Tempo (BPM)
                <InfoTooltip text="Beats Per Minute. Controls the playback speed of the generated melody." />
              </label>
              <div className="flex items-center gap-3">
                <input 
                  type="range" 
                  min="60" 
                  max="180" 
                  value={config.bpm} 
                  onChange={(e) => handleConfigChange('bpm', parseInt(e.target.value))}
                  className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                />
                <span className="w-12 text-right font-mono text-indigo-400">{config.bpm}</span>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                 <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                  Key Center
                  <InfoTooltip text="The root note of the key (e.g. C, F#, Bb)." />
                </label>
                <select 
                  value={config.keyCenter}
                  onChange={(e) => handleConfigChange('keyCenter', parseInt(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {KEYS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              
              <div>
                 <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                  Scale / Mode
                  <InfoTooltip text="The musical mode/scale pattern." />
                </label>
                <select 
                  value={config.scale}
                  onChange={(e) => handleConfigChange('scale', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {SCALE_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="md:col-span-2 lg:col-span-1">
              <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-2">
                Contour Algorithm
                <InfoTooltip text="Defines the overall shape of the melody." />
              </label>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-1 bg-slate-800 p-1 rounded-lg max-h-24 overflow-y-auto custom-scrollbar">
                  {CONTOUR_OPTIONS.map((opt) => (
                    <button 
                      key={opt.id}
                      onClick={() => handleConfigChange('contour', opt.id)}
                      title={opt.desc}
                      className={`
                        py-1.5 px-2 text-[10px] sm:text-xs font-medium rounded-md transition-all truncate
                        ${config.contour === opt.id 
                          ? 'bg-indigo-600 text-white shadow-md' 
                          : 'text-slate-400 hover:text-white hover:bg-slate-700'
                        }
                      `}
                    >
                      {opt.label}
                    </button>
                  ))}
              </div>
              <p className="text-[10px] text-slate-400 mt-2 italic min-h-[1.25rem] text-center">
                {CONTOUR_OPTIONS.find(opt => opt.id === config.contour)?.desc}
              </p>
            </div>
            
            {/* Contour Contrast Slider - Visible for shape-based contours */}
            {['ARCH', 'WAVE', 'UNDULATING', 'BLEND'].includes(config.contour) && (
                 <div className="md:col-span-2 lg:col-span-3 bg-slate-800/30 p-3 rounded-lg border border-white/5 flex flex-col md:flex-row gap-4 items-center">
                    <label className="flex items-center text-xs uppercase tracking-wider text-slate-400 gap-2 whitespace-nowrap">
                        Contour Contrast / Intensity
                        <InfoTooltip text="Controls the amplitude or dramatic intensity of the contour shape." />
                    </label>
                    <div className="flex items-center gap-3 w-full">
                         <span className="text-[10px] text-slate-500">Subtle</span>
                         <input 
                            type="range" min="0" max="200" step="10"
                            value={config.contourContrast * 100}
                            onChange={(e) => handleConfigChange('contourContrast', parseInt(e.target.value) / 100)}
                            className="w-full accent-indigo-400 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                        />
                        <span className="text-[10px] text-slate-500">Dramatic</span>
                        <span className="text-xs font-mono text-indigo-400 w-8">{Math.round(config.contourContrast * 100)}%</span>
                    </div>
                 </div>
            )}
          </div>
          
          {/* Custom Shape Designer */}
          {config.contour === 'CUSTOM_SHAPE' && (
             <div className="bg-slate-800/50 p-4 rounded-lg border border-indigo-500/20 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center gap-2 mb-3 text-indigo-300 text-xs uppercase tracking-wider font-semibold">
                   <GitCommit size={14} />
                   <span>Melodic Shape Designer (Waypoints)</span>
                   <InfoTooltip text="Set the target pitch height (0-100%) for the end of each bar." />
                </div>
                <div className="grid grid-cols-3 gap-6">
                   {[0, 1, 2].map((idx) => (
                     <div key={idx} className="flex flex-col gap-1">
                        <span className="text-[10px] text-slate-400 text-center uppercase">Bar {idx + 1} End</span>
                        <div className="relative h-24 bg-slate-700/50 rounded-lg w-full flex justify-center p-2">
                           <input 
                              type="range" 
                              min="0" 
                              max="100"
                              value={config.customShape[idx]}
                              onChange={(e) => updateShapePoint(idx, parseInt(e.target.value))}
                              className="h-full w-2 accent-indigo-400 appearance-auto cursor-pointer"
                              style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' }}
                           />
                        </div>
                        <span className="text-[10px] text-indigo-400 text-center font-mono">{config.customShape[idx]}%</span>
                     </div>
                   ))}
                </div>
             </div>
          )}

          {/* Contour Blender */}
          {config.contour === 'BLEND' && (
              <div className="bg-slate-800/50 p-4 rounded-lg border border-indigo-500/20 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center gap-2 mb-3 text-indigo-300 text-xs uppercase tracking-wider font-semibold">
                   <Shuffle size={14} />
                   <span>Contour Blender</span>
                   <InfoTooltip text="Select contours and adjust their weight influence." />
                </div>
                
                {/* Selection Grid */}
                <div className="grid grid-cols-3 gap-2 mb-4">
                   {BLENDABLE_CONTOURS.map(contour => {
                       const isActive = config.activeBlendContours.includes(contour.id);
                       return (
                           <button
                             key={contour.id}
                             onClick={() => toggleBlendContour(contour.id)}
                             title={contour.desc}
                             className={`
                                flex flex-col items-center justify-center p-2 rounded-lg border text-xs font-medium transition-all group relative
                                ${isActive
                                   ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200'
                                   : 'bg-slate-800 border-slate-700 text-slate-500 hover:border-slate-500'
                                }
                             `}
                           >
                               <span>{contour.label}</span>
                           </button>
                       );
                   })}
                </div>
                
                {/* Weight Sliders */}
                {config.activeBlendContours.length > 0 ? (
                    <div className="space-y-3 bg-slate-900/40 p-3 rounded-lg">
                       <h4 className="text-[10px] uppercase text-slate-500 font-semibold mb-2">Mix Levels</h4>
                       {config.activeBlendContours.map(contourId => {
                           const contour = BLENDABLE_CONTOURS.find(c => c.id === contourId);
                           if (!contour) return null;
                           const weight = config.blendWeights[contourId] ?? 100;
                           
                           return (
                               <div key={contourId} className="flex flex-col gap-1">
                                   <div className="flex justify-between items-end">
                                        <span className="text-xs text-indigo-200">{contour.label}</span>
                                        <span className="text-[9px] text-slate-500 italic">{contour.desc}</span>
                                   </div>
                                   <div className="flex items-center gap-3">
                                        <input 
                                            type="range"
                                            min="0"
                                            max="100"
                                            value={weight}
                                            onChange={(e) => updateBlendWeight(contourId, parseInt(e.target.value))}
                                            className="flex-1 accent-indigo-400 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                        />
                                        <span className="text-[10px] font-mono text-slate-400 w-8 text-right">{weight}%</span>
                                   </div>
                               </div>
                           );
                       })}
                    </div>
                ) : (
                    <p className="text-[10px] text-amber-500 mt-2 text-center">Please select at least one contour to blend.</p>
                )}
              </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                Range Min
              </label>
              <select 
                value={config.minNote}
                onChange={(e) => handleConfigChange('minNote', e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
              >
                {NOTE_NAMES_IN_ORDER.map(n => (
                  <option key={`min-${n}`} value={n} disabled={NOTE_NAMES_IN_ORDER.indexOf(n) > NOTE_NAMES_IN_ORDER.indexOf(config.maxNote)}>{n}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                Range Max
              </label>
              <select 
                value={config.maxNote}
                onChange={(e) => handleConfigChange('maxNote', e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
              >
                {NOTE_NAMES_IN_ORDER.map(n => (
                  <option key={`max-${n}`} value={n} disabled={NOTE_NAMES_IN_ORDER.indexOf(n) < NOTE_NAMES_IN_ORDER.indexOf(config.minNote)}>{n}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                 <label className="text-xs uppercase tracking-wider text-slate-500">First Note</label>
                 <input 
                    type="checkbox" 
                    checked={config.useFirstNote} 
                    onChange={(e) => handleConfigChange('useFirstNote', e.target.checked)}
                    className="accent-indigo-500"
                    title="Toggle fixed starting note"
                 />
              </div>
              <select 
                value={config.firstNote}
                disabled={!config.useFirstNote}
                onChange={(e) => handleConfigChange('firstNote', e.target.value)}
                className={`w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500 ${!config.useFirstNote ? 'opacity-40' : ''}`}
              >
                {validFirstLastNotes.map(n => (
                  <option key={`first-${n}`} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div>
               <div className="flex items-center justify-between mb-1">
                 <label className="text-xs uppercase tracking-wider text-slate-500">Last Note</label>
                 <input 
                    type="checkbox" 
                    checked={config.useLastNote} 
                    onChange={(e) => handleConfigChange('useLastNote', e.target.checked)}
                    className="accent-indigo-500"
                    title="Toggle fixed ending note"
                 />
              </div>
              <select 
                value={config.lastNote}
                disabled={!config.useLastNote}
                onChange={(e) => handleConfigChange('lastNote', e.target.value)}
                className={`w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500 ${!config.useLastNote ? 'opacity-40' : ''}`}
              >
                {validFirstLastNotes.map(n => (
                  <option key={`last-${n}`} value={n}>{n}</option>
                ))}
              </select>
            </div>
            
            {/* Conditional Pivot Center Selector */}
            {config.contour === 'PIVOT' && (
                <div className="md:col-span-2 bg-indigo-900/20 border border-indigo-500/30 p-2 rounded-lg flex items-center gap-3 animate-in fade-in">
                    <label className="text-xs uppercase tracking-wider text-indigo-300 font-bold whitespace-nowrap">Pivot Center</label>
                    <select
                        value={config.pivotCenter || 'V'}
                        onChange={(e) => handleConfigChange('pivotCenter', e.target.value)}
                        className="w-full bg-slate-900 border border-indigo-500/50 text-indigo-200 text-xs rounded px-2 py-1"
                    >
                        {PIVOT_CENTER_OPTIONS.map(opt => (
                            <option key={opt.id} value={opt.id}>{opt.label}</option>
                        ))}
                    </select>
                </div>
            )}
          </div>
        </div>

        {/* Section 2: Mixer & Instruments */}
        <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
                <Volume2 size={18} />
                <span>Audio Mixer & Sound Design</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="flex flex-col gap-3">
                   <div className="flex justify-between items-center">
                       <label className="text-xs uppercase tracking-wider text-slate-500">Melody 1</label>
                       <span className="text-indigo-400 font-mono text-xs">{Math.round(config.volMelody1 * 100)}%</span>
                   </div>
                   <input 
                      type="range" min="0" max="100" 
                      value={config.volMelody1 * 100} 
                      onChange={(e) => handleConfigChange('volMelody1', parseInt(e.target.value) / 100)}
                      className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                   />
                   <select 
                       value={config.instrumentMelody1}
                       onChange={(e) => handleConfigChange('instrumentMelody1', e.target.value)}
                       className="w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2"
                   >
                       {INSTRUMENT_DEFINITIONS.map(inst => (
                           <option key={inst.id} value={inst.id}>{inst.label}</option>
                       ))}
                   </select>
                </div>
                
                <div className="flex flex-col gap-3">
                   <div className="flex justify-between items-center">
                       <label className="text-xs uppercase tracking-wider text-slate-500">Melody 2</label>
                       <span className="text-emerald-400 font-mono text-xs">{Math.round(config.volMelody2 * 100)}%</span>
                   </div>
                   <input 
                      type="range" min="0" max="100" 
                      value={config.volMelody2 * 100} 
                      onChange={(e) => handleConfigChange('volMelody2', parseInt(e.target.value) / 100)}
                      className="w-full accent-emerald-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                   />
                   <select 
                       value={config.instrumentMelody2}
                       onChange={(e) => handleConfigChange('instrumentMelody2', e.target.value)}
                       className="w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2"
                   >
                       {INSTRUMENT_DEFINITIONS.map(inst => (
                           <option key={inst.id} value={inst.id}>{inst.label}</option>
                       ))}
                   </select>
                </div>
                
                <div className="flex flex-col gap-3">
                   <div className="flex justify-between items-center">
                       <label className="text-xs uppercase tracking-wider text-slate-500">Accompaniment</label>
                       <span className="text-indigo-400 font-mono text-xs">{Math.round(config.volHarmony * 100)}%</span>
                   </div>
                   <input 
                      type="range" min="0" max="100" 
                      value={config.volHarmony * 100} 
                      onChange={(e) => handleConfigChange('volHarmony', parseInt(e.target.value) / 100)}
                      className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                   />
                   <select 
                       value={config.instrumentHarmony}
                       onChange={(e) => handleConfigChange('instrumentHarmony', e.target.value)}
                       className="w-full bg-slate-800 border border-slate-700 text-white text-xs rounded-lg p-2"
                   >
                       {INSTRUMENT_DEFINITIONS.map(inst => (
                           <option key={inst.id} value={inst.id}>{inst.label}</option>
                       ))}
                   </select>
                </div>
                
                {/* Metronome */}
                <div className="flex flex-col gap-3 bg-slate-800/30 p-2 rounded-lg border border-slate-700">
                    <div className="flex justify-between items-center">
                         <label className="flex items-center gap-2 cursor-pointer">
                            <input 
                                type="checkbox" 
                                checked={config.metronome} 
                                onChange={(e) => handleConfigChange('metronome', e.target.checked)}
                                className="accent-indigo-500 h-3 w-3"
                            />
                            <span className="text-xs uppercase tracking-wider text-slate-400 font-bold">Metronome</span>
                         </label>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-500">Vol</span>
                        <input 
                          type="range" min="0" max="100" 
                          value={(config.volMetronome ?? 0.5) * 100} 
                          onChange={(e) => handleConfigChange('volMetronome', parseInt(e.target.value) / 100)}
                          className="w-full accent-slate-400 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                        />
                    </div>
                </div>
            </div>
        </div>

        {/* Section 3: Expression & Dynamics */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
            <Activity size={18} />
            <span>Expression & Dynamics</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                <span className="flex items-center">Rest Probability</span>
                <span className="text-indigo-400">{Math.round(config.restProbability * 100)}%</span>
              </label>
              <input 
                type="range" min="0" max="50" step="1"
                value={config.restProbability * 100} 
                onChange={(e) => handleConfigChange('restProbability', parseInt(e.target.value) / 100)}
                className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div>
              <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                <span className="flex items-center">Accent Strength</span>
                <span className="text-indigo-400">{Math.round(config.velocityAccentInfluence * 100)}%</span>
              </label>
              <input 
                type="range" min="0" max="100" 
                value={config.velocityAccentInfluence * 100} 
                onChange={(e) => handleConfigChange('velocityAccentInfluence', parseInt(e.target.value) / 100)}
                className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div>
              <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                <span className="flex items-center">Pitch Influence</span>
                <span className="text-indigo-400">{Math.round(config.velocityPitchInfluence * 100)}%</span>
              </label>
              <input 
                type="range" min="0" max="100" 
                value={config.velocityPitchInfluence * 100} 
                onChange={(e) => handleConfigChange('velocityPitchInfluence', parseInt(e.target.value) / 100)}
                className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div>
              <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                <span className="flex items-center">Humanization</span>
                <span className="text-indigo-400">{Math.round(config.velocityVariance * 100)}%</span>
              </label>
              <input 
                type="range" min="0" max="50" 
                value={config.velocityVariance * 100} 
                onChange={(e) => handleConfigChange('velocityVariance', parseInt(e.target.value) / 100)}
                className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>
        
        {/* Section: Synth & Articulation */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
            <Keyboard size={18} />
            <span>Synth & Articulation</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                <span className="flex items-center">Glide / Portamento</span>
                <span className="text-indigo-400">{config.portamento.toFixed(2)}s</span>
              </label>
              <input 
                type="range" min="0" max="50"
                value={config.portamento * 100} 
                onChange={(e) => handleConfigChange('portamento', parseInt(e.target.value) / 100)}
                className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            
            <div>
              <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                <span className="flex items-center">Vibrato Rate</span>
                <span className="text-indigo-400">{config.vibratoRate.toFixed(1)} Hz</span>
              </label>
              <input 
                type="range" min="0" max="100"
                value={config.vibratoRate * 10} 
                onChange={(e) => handleConfigChange('vibratoRate', parseInt(e.target.value) / 10)}
                className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            
            <div>
              <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                <span className="flex items-center">Vibrato Depth</span>
                <span className="text-indigo-400">{Math.round(config.vibratoDepth * 100)}%</span>
              </label>
              <input 
                type="range" min="0" max="100"
                value={config.vibratoDepth * 100} 
                onChange={(e) => handleConfigChange('vibratoDepth', parseInt(e.target.value) / 100)}
                className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Rhythm Settings */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
              <Sliders size={18} />
              <span>Allowed Rhythms</span>
            </div>
             <div className="mb-2">
                 <label className="text-xs uppercase tracking-wider text-slate-500 mb-1 block">Rhythmic Density Arc</label>
                 <select 
                     value={config.rhythmicDensityArc}
                     onChange={(e) => handleConfigChange('rhythmicDensityArc', e.target.value)}
                     className="w-full bg-slate-900 border border-slate-700 text-white text-xs rounded-lg p-2"
                 >
                     {RHYTHMIC_ARC_OPTIONS.map(opt => (
                         <option key={opt.id} value={opt.id}>{opt.label}</option>
                     ))}
                 </select>
             </div>
            <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
              {AVAILABLE_RHYTHMS.filter(r => r.id !== 'rest').map(r => {
                const isActive = config.enabledRhythmIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    onClick={() => toggleRhythm(r.id)}
                    className={`
                      px-2 py-2 rounded-lg text-xs font-medium border transition-all duration-200
                      ${isActive 
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-md' 
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-750 hover:border-slate-600'
                      }
                    `}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
            
            {/* Probability Sliders for Special Rhythms */}
            {config.enabledRhythmIds.includes('triplet_eighth') && (
                <div>
                   <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                      <span>Triplet Probability</span>
                      <span className="text-indigo-400">{Math.round(config.tripletChance * 100)}%</span>
                   </label>
                   <input 
                      type="range" min="0" max="100" 
                      value={config.tripletChance * 100}
                      onChange={(e) => handleConfigChange('tripletChance', parseInt(e.target.value) / 100)}
                      className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                   />
                </div>
            )}
            
            {config.enabledRhythmIds.includes('dotted_eighth') && (
                <div>
                   <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                      <span>Dotted Note Probability</span>
                      <span className="text-indigo-400">{Math.round(config.dottedChance * 100)}%</span>
                   </label>
                   <input 
                      type="range" min="0" max="100" 
                      value={config.dottedChance * 100}
                      onChange={(e) => handleConfigChange('dottedChance', parseInt(e.target.value) / 100)}
                      className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                   />
                </div>
            )}

            {/* --- GROOVE ENGINE SECTION --- */}
            <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-700/50 mt-4">
                <div className="flex items-center gap-2 mb-3 text-indigo-300 text-xs font-bold uppercase tracking-wider">
                    <Clock size={14} />
                    <span>Global Groove Engine</span>
                </div>
                
                <div className="space-y-3">
                    <div>
                        <label className="text-xs uppercase tracking-wider text-slate-500 mb-1 block">Grid Subdivision</label>
                        <select 
                            value={config.subdivisionMode}
                            onChange={(e) => handleConfigChange('subdivisionMode', e.target.value)}
                            className="w-full bg-slate-800 border border-slate-600 text-white text-xs rounded p-2"
                        >
                            {GROOVE_SUBDIVISION_OPTIONS.map(opt => (
                                <option key={opt.id} value={opt.id}>{opt.label}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="flex justify-between items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                            <span>Swing / Microtiming Ratio</span>
                            <span className="text-indigo-400">{config.microTimingRatio.toFixed(2)}</span>
                        </label>
                        <input 
                            type="range" min="0.5" max="0.9" step="0.01"
                            value={config.microTimingRatio}
                            onChange={(e) => handleConfigChange('microTimingRatio', parseFloat(e.target.value))}
                            className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                        />
                        <div className="flex justify-between text-[9px] text-slate-600 px-1">
                            <span>Straight (0.5)</span>
                            <span>Hard Swing (0.75)</span>
                            <span>Drunken (0.9)</span>
                        </div>
                    </div>

                    {/* Microtiming Offsets */}
                    <div className="pt-2 border-t border-slate-800/50">
                        <label className="text-[10px] uppercase tracking-wider text-slate-500 mb-2 block">Track Offsets (ms)</label>
                        <div className="grid grid-cols-3 gap-2">
                            <div className="flex flex-col">
                                <span className="text-[9px] text-indigo-300 mb-1">Melody 1</span>
                                <input 
                                    type="number"
                                    value={config.grooveOffsets.melody1}
                                    onChange={(e) => handleConfigChange('grooveOffsets', { ...config.grooveOffsets, melody1: parseInt(e.target.value) })}
                                    className="bg-slate-800 border border-slate-600 text-[10px] rounded p-1 text-center text-white"
                                />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[9px] text-emerald-300 mb-1">Melody 2</span>
                                <input 
                                    type="number"
                                    value={config.grooveOffsets.melody2}
                                    onChange={(e) => handleConfigChange('grooveOffsets', { ...config.grooveOffsets, melody2: parseInt(e.target.value) })}
                                    className="bg-slate-800 border border-slate-600 text-[10px] rounded p-1 text-center text-white"
                                />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[9px] text-amber-300 mb-1">Harmony</span>
                                <input 
                                    type="number"
                                    value={config.grooveOffsets.harmony}
                                    onChange={(e) => handleConfigChange('grooveOffsets', { ...config.grooveOffsets, harmony: parseInt(e.target.value) })}
                                    className="bg-slate-800 border border-slate-600 text-[10px] rounded p-1 text-center text-white"
                                />
                            </div>
                        </div>
                        <p className="text-[9px] text-slate-500 mt-1 italic text-center">Negative = Push (Ahead), Positive = Drag (Behind)</p>
                    </div>
                </div>
            </div>

          </div>
          
          <div className="space-y-4">
             <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
              <Zap size={18} />
              <span>Rhythm Feel</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {RHYTHM_FEEL_OPTIONS.map((opt) => (
                <button 
                  key={opt.key}
                  onClick={() => handleConfigChange(opt.key as any, !(config as any)[opt.key])}
                  className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all
                    ${(config as any)[opt.key] 
                      ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' 
                      : 'bg-slate-800 border-slate-700 text-slate-500 hover:border-slate-600'
                    }
                  `}
                >
                  <span className="font-bold text-xs">{opt.label}</span>
                  <span className="text-[9px] opacity-70 text-center">{opt.desc}</span>
                </button>
              ))}

              {/* Poly-Ostinato Toggle */}
              <div className={`col-span-2 md:col-span-3 mt-2 p-3 rounded-xl border transition-all ${config.polyrhythmicOstinato ? 'bg-indigo-900/30 border-indigo-500/50' : 'bg-slate-800/50 border-slate-700'}`}>
                   <div className="flex flex-col gap-3">
                       <div className="flex items-center gap-3">
                           <label className="relative inline-flex items-center cursor-pointer">
                              <input 
                                type="checkbox" 
                                checked={config.polyrhythmicOstinato} 
                                onChange={(e) => handleConfigChange('polyrhythmicOstinato', e.target.checked)}
                                className="sr-only peer" 
                              />
                              <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:bg-indigo-500 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all"></div>
                           </label>
                           <div className="flex flex-col">
                               <span className="text-xs font-bold text-slate-200">Polyrhythmic Ostinato</span>
                               <span className="text-[9px] text-slate-500">Repeating rhythmic cell</span>
                           </div>
                       </div>
                       
                       {/* CONTROLS FOR OSTINATO */}
                       <div className={`flex flex-wrap items-center gap-3 pl-12 transition-all ${config.polyrhythmicOstinato ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] uppercase text-slate-400 font-bold">Speed / Division</span>
                                <select
                                    value={config.polyrhythmNoteDuration || 0.25}
                                    onChange={(e) => handleConfigChange('polyrhythmNoteDuration', parseFloat(e.target.value))}
                                    className="bg-slate-900 border border-slate-600 text-xs rounded px-2 py-1 text-white focus:ring-indigo-500"
                                >
                                    <option value={0.25}>16th (Fast)</option>
                                    <option value={0.5}>8th (Med)</option>
                                    <option value={0.75}>Dot 8th</option>
                                    <option value={1.0}>Quarter (Slow)</option>
                                </select>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] uppercase text-slate-400 font-bold">Steps</span>
                                <select
                                    value={config.polyrhythmSteps}
                                    onChange={(e) => handleConfigChange('polyrhythmSteps', parseInt(e.target.value))}
                                    className="bg-slate-900 border border-slate-600 text-xs rounded px-2 py-1 text-white focus:ring-indigo-500"
                                >
                                    {[3, 5, 7, 11, 13].map(n => <option key={n} value={n}>{n}</option>)}
                                </select>
                            </div>
                       </div>
                   </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 5: Dual Channels & Accompaniment */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Melody 2 (Dual Channel) */}
            <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
                    <Copy size={18} />
                    <span>Melody 2 (Dual Channel)</span>
                </div>
                <div className="flex flex-col gap-4 bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                    <div className="flex items-center justify-between">
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                                type="checkbox" 
                                checked={config.enableMelody2} 
                                onChange={(e) => handleConfigChange('enableMelody2', e.target.checked)}
                                className="sr-only peer" 
                            />
                            <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-emerald-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                            <span className="ml-3 text-sm font-medium text-slate-300">Enable Melody 2</span>
                        </label>
                    </div>

                    {config.enableMelody2 && (
                        <div className="animate-in fade-in slide-in-from-top-1 space-y-4">
                            <div>
                                <label className="text-xs uppercase tracking-wider text-slate-500 block mb-1">Behavior Mode</label>
                                <select 
                                    value={config.melody2Behavior}
                                    onChange={(e) => handleConfigChange('melody2Behavior', e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-600 text-white text-sm rounded-lg p-2.5 focus:ring-emerald-500 focus:border-emerald-500"
                                >
                                    {MELODY2_BEHAVIORS.map(opt => (
                                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                                    ))}
                                </select>
                                <p className="text-[10px] text-slate-500 italic mt-1">
                                    {MELODY2_BEHAVIORS.find(b => b.id === config.melody2Behavior)?.desc}
                                </p>
                            </div>

                            {/* Range Controls for Melody 2 */}
                            <div className="bg-slate-900/50 p-3 rounded-lg border border-emerald-500/20">
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-[10px] uppercase text-emerald-400 font-bold">Independent Range</label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            checked={config.constrainRange2}
                                            onChange={(e) => handleConfigChange('constrainRange2', e.target.checked)}
                                            className="w-3 h-3 accent-emerald-500 rounded"
                                        />
                                        <span className="text-[10px] text-slate-400">Constrain Pitch</span>
                                    </label>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <select 
                                            value={config.minNote2}
                                            onChange={(e) => handleConfigChange('minNote2', e.target.value)}
                                            className="w-full bg-slate-800 border border-slate-600 text-white text-xs rounded p-2"
                                        >
                                            {NOTE_NAMES_IN_ORDER.map(n => (
                                                <option key={`m2-min-${n}`} value={n} disabled={NOTE_NAMES_IN_ORDER.indexOf(n) > NOTE_NAMES_IN_ORDER.indexOf(config.maxNote2)}>{n}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <select 
                                            value={config.maxNote2}
                                            onChange={(e) => handleConfigChange('maxNote2', e.target.value)}
                                            className="w-full bg-slate-800 border border-slate-600 text-white text-xs rounded p-2"
                                        >
                                            {NOTE_NAMES_IN_ORDER.map(n => (
                                                <option key={`m2-max-${n}`} value={n} disabled={NOTE_NAMES_IN_ORDER.indexOf(n) < NOTE_NAMES_IN_ORDER.indexOf(config.minNote2)}>{n}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Replicate Ostinato controls here if Ostinato Only is selected for better UX */}
                            {config.melody2Behavior === 'OSTINATO_ONLY' && (
                                <div className="mt-3 p-3 bg-slate-900/50 rounded-lg border border-emerald-500/30">
                                    <h4 className="text-[10px] uppercase text-emerald-400 font-bold mb-2">Ostinato Settings</h4>
                                    <div className="flex flex-wrap gap-3">
                                        <div className="flex flex-col gap-1">
                                            <span className="text-[9px] text-slate-400">Speed</span>
                                            <select
                                                value={config.polyrhythmNoteDuration || 0.25}
                                                onChange={(e) => handleConfigChange('polyrhythmNoteDuration', parseFloat(e.target.value))}
                                                className="bg-slate-800 border border-slate-600 text-xs rounded px-2 py-1 text-white focus:ring-emerald-500"
                                            >
                                                <option value={0.25}>16th</option>
                                                <option value={0.5}>8th</option>
                                                <option value={0.75}>Dot 8th</option>
                                                <option value={1.0}>Quarter</option>
                                            </select>
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <span className="text-[9px] text-slate-400">Steps</span>
                                            <select
                                                value={config.polyrhythmSteps}
                                                onChange={(e) => handleConfigChange('polyrhythmSteps', parseInt(e.target.value))}
                                                className="bg-slate-800 border border-slate-600 text-xs rounded px-2 py-1 text-white focus:ring-emerald-500"
                                            >
                                                {[3, 5, 7, 11, 13].map(n => <option key={n} value={n}>{n}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Accompaniment */}
            <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2 text-indigo-300 font-semibold border-b border-indigo-500/20 pb-2">
                <Layers size={18} />
                <span>Accompaniment</span>
            </div>

            <div className="flex flex-col gap-6 bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                <div className="flex flex-wrap items-center gap-6">
                    {/* Toggles */}
                    <div className="flex items-center gap-3">
                        <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                            type="checkbox" 
                            checked={config.harmony} 
                            onChange={(e) => handleConfigChange('harmony', e.target.checked)}
                            className="sr-only peer" 
                        />
                        <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        <span className="ml-3 text-sm font-medium text-slate-300">Enable Harmony</span>
                        </label>
                    </div>

                    {config.harmony && (
                        <>
                        <button 
                            onClick={() => setIsProgressionModalOpen(true)}
                            className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 border border-slate-600 rounded-lg text-xs font-medium text-indigo-300 hover:bg-slate-700 hover:text-white transition-colors"
                        >
                            <Edit3 size={14} />
                            <span>Progression: <span className="text-white font-mono">{config.progression.every(p => p === 'AUTO') ? 'AUTO' : 'CUSTOM'}</span></span>
                        </button>

                        <div className="flex items-center gap-3">
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input 
                                    type="checkbox" 
                                    checked={config.arpeggiation} 
                                    onChange={(e) => handleConfigChange('arpeggiation', e.target.checked)}
                                    className="sr-only peer" 
                                />
                                <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                                <span className="ml-3 text-sm font-medium text-slate-300">Arpeggiate</span>
                            </label>
                        </div>
                        </>
                    )}
                </div>
                
                {config.harmony && (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                            <div>
                                <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                                Harmony Style
                                </label>
                                <select 
                                value={config.chordStyle}
                                onChange={(e) => handleConfigChange('chordStyle', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-600 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                                >
                                {CHORD_STYLE_OPTIONS.map(opt => (
                                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                                ))}
                                </select>
                            </div>
                            <div>
                                <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                                Harmony Rhythm
                                </label>
                                <select 
                                value={config.harmonyRhythm}
                                onChange={(e) => handleConfigChange('harmonyRhythm', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-600 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                                >
                                {HARMONY_RHYTHM_OPTIONS.map(opt => (
                                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                                ))}
                                </select>
                            </div>
                            <div>
                                <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                                Chord Duration
                                </label>
                                <select 
                                value={config.harmonyNoteLength || 0}
                                onChange={(e) => handleConfigChange('harmonyNoteLength', parseFloat(e.target.value))}
                                className="w-full bg-slate-900 border border-slate-600 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                                >
                                    <option value={0}>Auto / Sustain</option>
                                    <option value={4.0}>Whole Note</option>
                                    <option value={2.0}>Half Note</option>
                                    <option value={1.0}>Quarter Note</option>
                                    <option value={0.5}>Eighth Note</option>
                                    <option value={0.25}>16th Note</option>
                                </select>
                            </div>
                            <div className="md:col-span-1">
                                <label className="flex items-center text-xs uppercase tracking-wider text-slate-500 mb-1">
                                Chord Voicing
                                </label>
                                <select 
                                value={config.voicingType}
                                onChange={(e) => handleConfigChange('voicingType', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-600 text-white text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                                >
                                {VOICING_OPTIONS.map(opt => (
                                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                                ))}
                                </select>
                            </div>
                        </div>

                        {config.arpeggiation && (
                            <div className="animate-in fade-in slide-in-from-top-1 bg-indigo-900/30 border border-indigo-500/30 p-3 rounded-lg">
                                <div className="flex items-center gap-2 mb-3 text-indigo-300 text-xs font-bold uppercase tracking-wider border-b border-indigo-500/20 pb-2">
                                    <Waves size={14} />
                                    <span>Arpeggiator Engine</span>
                                </div>
                                <div className="flex gap-2 overflow-x-auto pb-2 mb-2 custom-scrollbar">
                                    {Object.entries(ARPEGGIATOR_PRESETS).map(([key, preset]) => (
                                        <button
                                            key={key}
                                            onClick={() => applyArpPreset(key)}
                                            className={`
                                                whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium border transition-all
                                                ${config.arpConfig?.style === preset.style 
                                                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-md'
                                                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                                                }
                                            `}
                                        >
                                            {preset.style.replace('_', ' ')}
                                        </button>
                                    ))}
                                </div>
                                
                                {/* --- NEW RHYTHMIC PATTERN SECTION --- */}
                                <div className="bg-slate-900/40 p-3 rounded-lg border border-indigo-500/20 mb-3">
                                    <h4 className="text-[10px] uppercase text-indigo-300 font-bold mb-2">Rhythmic Pattern / Grid</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <select 
                                                value={config.arpConfig.grooveId || 'STRAIGHT'}
                                                onChange={(e) => handleArpGrooveChange(e.target.value)}
                                                className="w-full bg-slate-800 border border-slate-600 text-white text-xs rounded p-2"
                                            >
                                                {ARP_GROOVE_PATTERNS.map(p => (
                                                    <option key={p.id} value={p.id}>{p.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            {config.arpConfig.grooveId === 'CUSTOM' ? (
                                                <div className="flex items-center gap-2">
                                                    <input 
                                                        type="text" 
                                                        placeholder="e.g. 1.5, 0.5, 1"
                                                        value={customGrooveInput}
                                                        onChange={(e) => setCustomGrooveInput(e.target.value)}
                                                        className="w-full bg-slate-800 border border-slate-600 text-white text-xs rounded p-2"
                                                    />
                                                    <button onClick={handleCustomGrooveSubmit} className="text-xs bg-indigo-600 text-white px-2 py-1 rounded">Set</button>
                                                    <button onClick={handleResetGroove} className="text-xs bg-slate-700 text-slate-300 hover:text-white px-2 py-1 rounded" title="Reset to Default">
                                                        <RotateCcw size={12} />
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex items-center justify-between px-2 py-1.5 bg-slate-800/50 rounded border border-white/5">
                                                    <span className="text-[10px] text-slate-500 uppercase">Pattern:</span>
                                                    <span className="text-xs font-mono text-indigo-200">
                                                        [{config.arpConfig.groovePattern.map(n => n.toFixed(1)).join(', ')}]
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between">
                                        <div className="flex flex-col">
                                            <span className="text-[9px] text-slate-400">Base Step Speed</span>
                                            <select
                                                value={config.arpConfig.baseStepFraction}
                                                onChange={(e) => updateArpSettings({ baseStepFraction: parseFloat(e.target.value) })}
                                                className="bg-slate-800 border border-slate-600 text-[10px] rounded px-2 py-1 text-white"
                                            >
                                                <option value={0.5}>8th Note (Slow)</option>
                                                <option value={0.333}>Triplet 8th</option>
                                                <option value={0.25}>16th Note</option>
                                                <option value={0.166}>Triplet 16th (Fast)</option>
                                                <option value={0.125}>32nd Note (V. Fast)</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-slate-900/40 p-3 rounded-lg border border-indigo-500/20 mt-3">
                                    <h4 className="text-[10px] uppercase text-indigo-300 font-bold mb-2">Timing & Humanization</h4>
                                    
                                    {/* Row 1: Flow Dynamics */}
                                    <div className="grid grid-cols-3 gap-3 mb-3">
                                        <div>
                                            <label className="flex justify-between items-center text-[9px] uppercase tracking-wider text-slate-400 mb-1">
                                                <span>Accel</span>
                                                <span className="text-indigo-300 font-mono">{(config.arpConfig.accel * 100).toFixed(0)}%</span>
                                            </label>
                                            <input 
                                                type="range" min="-100" max="100" step="5"
                                                value={config.arpConfig.accel * 100}
                                                onChange={(e) => updateArpSettings({ accel: parseInt(e.target.value) / 100 })}
                                                className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                            />
                                        </div>
                                        <div>
                                            <label className="flex justify-between items-center text-[9px] uppercase tracking-wider text-slate-400 mb-1">
                                                <span>Rubato</span>
                                                <span className="text-indigo-300 font-mono">{(config.arpConfig.rubatoStrength * 100).toFixed(0)}%</span>
                                            </label>
                                            <input 
                                                type="range" min="0" max="100" step="5"
                                                value={config.arpConfig.rubatoStrength * 100}
                                                onChange={(e) => updateArpSettings({ rubatoStrength: parseInt(e.target.value) / 100 })}
                                                className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                            />
                                        </div>
                                        <div>
                                            <label className="flex justify-between items-center text-[9px] uppercase tracking-wider text-slate-400 mb-1">
                                                <span title="Directional Bias">Bias</span>
                                                <span className="text-indigo-300 font-mono">{(config.arpConfig.directionBiasStrength * 100).toFixed(0)}%</span>
                                            </label>
                                            <input 
                                                type="range" min="0" max="100" step="5"
                                                value={config.arpConfig.directionBiasStrength * 100}
                                                onChange={(e) => updateArpSettings({ directionBiasStrength: parseInt(e.target.value) / 100 })}
                                                className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                            />
                                        </div>
                                    </div>

                                    {/* Row 2: Structural Delays */}
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="flex justify-between items-center text-[9px] uppercase tracking-wider text-slate-400 mb-1">
                                                <span>Hand/Struct Gap</span>
                                                <span className="text-indigo-300 font-mono">{config.arpConfig.structuralGapMs}ms</span>
                                            </label>
                                            <input 
                                                type="range" min="0" max="100" step="1"
                                                value={config.arpConfig.structuralGapMs}
                                                onChange={(e) => updateArpSettings({ structuralGapMs: parseInt(e.target.value) })}
                                                className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                            />
                                        </div>
                                        <div>
                                            <label className="flex justify-between items-center text-[9px] uppercase tracking-wider text-slate-400 mb-1">
                                                <span>Interval Delay</span>
                                                <span className="text-indigo-300 font-mono">{config.arpConfig.intervalFactorMs.toFixed(1)}ms</span>
                                            </label>
                                            <input 
                                                type="range" min="0" max="10" step="0.1"
                                                value={config.arpConfig.intervalFactorMs}
                                                onChange={(e) => updateArpSettings({ intervalFactorMs: parseFloat(e.target.value) })}
                                                className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
            </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-4 justify-center items-center">
        <button
          onClick={onCompose}
          disabled={isBusy}
          className={`
            flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white text-lg transition-all transform hover:scale-105 active:scale-95
            ${isBusy 
              ? 'bg-slate-600 cursor-not-allowed opacity-50' 
              : 'bg-indigo-600 hover:bg-indigo-500 shadow-xl shadow-indigo-500/30'
            }
          `}
        >
          <Music size={24} />
          {isBusy ? 'Playing...' : 'Compose'}
        </button>

        <button
          onClick={onReplay}
          disabled={!hasMelody || isBusy}
          className={`
            flex items-center gap-2 px-6 py-4 rounded-xl font-bold text-white text-lg transition-all transform hover:scale-105 active:scale-95
            ${!hasMelody || isBusy 
              ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
              : 'bg-slate-600 hover:bg-slate-500 shadow-xl'
            }
          `}
        >
          <Play size={24} />
          Replay
        </button>

        <button
          onClick={onSave}
          disabled={!hasMelody || isBusy}
          className={`
            flex items-center gap-2 px-6 py-4 rounded-xl font-bold text-white text-lg transition-all transform hover:scale-105 active:scale-95
            ${!hasMelody || isBusy 
              ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
              : 'bg-emerald-600 hover:bg-emerald-500 shadow-xl shadow-emerald-500/30'
            }
          `}
        >
          {isRecording ? <Loader2 size={24} className="animate-spin" /> : <Download size={24} />}
          {isRecording ? 'Rendering...' : 'Save Audio'}
        </button>
        
        <button
          onClick={onExportMidi}
          disabled={!hasMelody || isBusy}
          className={`
            flex items-center gap-2 px-6 py-4 rounded-xl font-bold text-white text-lg transition-all transform hover:scale-105 active:scale-95
            ${!hasMelody || isBusy 
              ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
              : 'bg-amber-600 hover:bg-amber-500 shadow-xl shadow-amber-500/30'
            }
          `}
        >
           <FileAudio size={24} />
           Export MIDI
        </button>
      </div>
    </div>
  );
};

export default Controls;
