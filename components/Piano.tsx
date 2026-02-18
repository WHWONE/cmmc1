
import React from 'react';

interface PianoProps {
  activeNotes: { note: string; type: 'primary' | 'secondary' | 'harmony' }[];
  currentMeasure: number;
}

const Piano: React.FC<PianoProps> = ({ activeNotes, currentMeasure }) => {
  // Expanded to include Octave 2 for Bass Line visibility
  const octaves = [2, 3, 4, 5];
  const notes = ["C", "D", "E", "F", "G", "A", "B"];
  
  const getActiveType = (noteName: string): 'primary' | 'secondary' | 'harmony' | null => {
      const match = activeNotes.find(n => n.note === noteName);
      return match ? match.type : null;
  };

  const renderKey = (note: string, octave: number) => {
    const fullNote = `${note}${octave}`;
    const activeType = getActiveType(fullNote);
    
    let activeClass = '';
    if (activeType === 'primary') activeClass = 'bg-indigo-400 text-white shadow-[0_0_15px_rgba(129,140,248,0.8)]';
    else if (activeType === 'secondary') activeClass = 'bg-emerald-400 text-white shadow-[0_0_15px_rgba(52,211,153,0.8)]';
    else if (activeType === 'harmony') activeClass = 'bg-amber-400 text-white shadow-[0_0_15px_rgba(251,191,36,0.8)]';
    else activeClass = 'bg-white text-gray-500 shadow-sm';

    return (
      <div 
        key={fullNote} 
        className={`relative flex-1 h-48 border border-gray-400 rounded-b-md mx-px transition-colors duration-100 flex items-end justify-center pb-2 text-[10px] sm:text-xs font-semibold select-none ${activeClass}`}
      >
        <span>{fullNote}</span>
        {renderSharp(note, octave)}
      </div>
    );
  };

  const renderSharp = (baseNote: string, octave: number) => {
    if (['E', 'B'].includes(baseNote)) return null;

    const sharpNote = `${baseNote}#${octave}`;
    const activeType = getActiveType(sharpNote);

    let activeClass = '';
    if (activeType === 'primary') activeClass = 'bg-indigo-600 shadow-[0_0_15px_rgba(79,70,229,0.9)]';
    else if (activeType === 'secondary') activeClass = 'bg-emerald-600 shadow-[0_0_15px_rgba(5,150,105,0.9)]';
    else if (activeType === 'harmony') activeClass = 'bg-amber-600 shadow-[0_0_15px_rgba(217,119,6,0.9)]';
    else activeClass = 'bg-gray-900 shadow-md';

    return (
      <div 
        className={`absolute top-0 z-10 w-2/3 h-28 -right-1/3 rounded-b-md border border-gray-800 transition-colors duration-100 ${activeClass}`}
      >
      </div>
    );
  };

  return (
    <div className="w-full bg-slate-800 p-4 pt-2 rounded-xl shadow-2xl ring-1 ring-white/10 relative">
      {/* Measure Indicator */}
      <div className="flex w-full justify-between mb-3 px-1">
        {[1, 2, 3, 4].map(bar => (
          <div 
            key={bar} 
            className={`
              flex-1 text-center py-1.5 mx-1 rounded-md text-[10px] uppercase tracking-wider font-bold border transition-all duration-300
              ${currentMeasure === bar 
                ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300 shadow-[0_0_10px_rgba(99,102,241,0.3)]' 
                : 'bg-slate-700/50 border-slate-600 text-slate-500'
              }
            `}
          >
            MEASURE {bar}
          </div>
        ))}
      </div>

      <div className="flex relative">
        {octaves.map(octave => (
          notes.map(note => renderKey(note, octave))
        ))}
        {/* Render C6 explicitly to cap the range */}
        {renderKey("C", 6)}
      </div>
    </div>
  );
};

export default Piano;
