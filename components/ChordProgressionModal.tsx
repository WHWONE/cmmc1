
import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { PROGRESSION_PRESETS, ROMAN_NUMERALS } from '../constants';

interface ChordProgressionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProgression: string[];
  onSave: (progression: string[]) => void;
}

const ChordProgressionModal: React.FC<ChordProgressionModalProps> = ({ 
  isOpen, 
  onClose, 
  currentProgression, 
  onSave 
}) => {
  const [progression, setProgression] = useState<string[]>(currentProgression);

  if (!isOpen) return null;

  const handlePresetClick = (sequence: string[]) => {
    setProgression([...sequence]);
  };

  const updateBar = (index: number, val: string) => {
    const next = [...progression];
    next[index] = val;
    setProgression(next);
  };

  const handleApply = () => {
    onSave(progression);
    onClose();
  };

  const DEGREES = ['AUTO', ...ROMAN_NUMERALS];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-indigo-500/30 w-full max-w-lg rounded-2xl shadow-2xl p-6 relative">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
        >
          <X size={20} />
        </button>

        <h2 className="text-xl font-bold text-white mb-1">Chord Progression</h2>
        <p className="text-xs text-slate-400 mb-6">Select a preset or customize the chords for each bar.</p>

        {/* Bar Editors */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {progression.map((chord, idx) => (
            <div key={idx} className="flex flex-col gap-1">
              <span className="text-[10px] text-slate-500 uppercase font-semibold text-center">Bar {idx + 1}</span>
              <select
                value={chord}
                onChange={(e) => updateBar(idx, e.target.value)}
                className={`
                  w-full text-center appearance-none rounded-lg py-3 text-sm font-bold border transition-colors
                  ${chord === 'AUTO' 
                    ? 'bg-slate-800 border-slate-700 text-slate-400' 
                    : 'bg-indigo-900/40 border-indigo-500 text-indigo-300'
                  }
                `}
              >
                {DEGREES.map(deg => (
                  <option key={deg} value={deg}>{deg}</option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {/* Presets */}
        <div className="space-y-2 mb-6">
          <label className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Presets</label>
          <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
            {PROGRESSION_PRESETS.map(preset => (
              <button
                key={preset.id}
                onClick={() => handlePresetClick(preset.sequence)}
                className="text-left px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-600 transition-all group"
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-white">{preset.label}</div>
                <div className="text-[10px] text-slate-500 font-mono mt-0.5 group-hover:text-indigo-300">
                  {preset.sequence.join(' - ')}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
          <button 
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleApply}
            className="flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-500 shadow-lg shadow-indigo-500/20 transition-all transform hover:scale-105"
          >
            <Check size={16} />
            Apply Progression
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChordProgressionModal;
