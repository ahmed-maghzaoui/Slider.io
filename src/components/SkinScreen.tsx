import React from 'react';
import { GameTheme } from '../types';
import { 
  ChevronLeft, 
  Sparkles, 
  Palette, 
  Flag, 
  Globe,
  Stars,
  Wind
} from 'lucide-react';

interface SkinScreenProps {
  currentTheme: GameTheme;
  onSelectTheme: (theme: GameTheme) => void;
  onBack: () => void;
}

const SKIN_CATEGORIES = [
  {
    id: 'special',
    name: 'Effekte',
    icon: <Sparkles className="w-4 h-4" />,
    themes: [
      { id: 'classic', name: 'Klassisch', color: 'linear-gradient(90deg, #10b981, #6366f1)' },
      { id: 'holo', name: 'Holo', color: 'linear-gradient(45deg, #a5f3fc, #c084fc, #fbcfe8)' },
      { id: 'rainbow', name: 'Regenbogen', color: 'linear-gradient(90deg, #ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6)' },
      { id: 'galaxy', name: 'Galaxie', color: 'linear-gradient(45deg, #1e1b4b, #4338ca, #7c3aed, #db2777)' },
      { id: 'gummy', name: 'Gummy', color: 'rgba(244, 63, 94, 0.6)' },
    ] as { id: GameTheme; name: string; color: string }[]
  },
  {
    id: 'flags',
    name: 'Flaggen',
    icon: <Flag className="w-4 h-4" />,
    themes: [
      { id: 'flag_de', name: 'Deutschland', color: 'linear-gradient(180deg, #000000 33%, #FF0000 33% 66%, #FFCC00 66%)' },
      { id: 'flag_us', name: 'USA', color: 'linear-gradient(180deg, #B22234 50%, #3C3B6E 50%)' },
      { id: 'flag_gb', name: 'UK', color: 'linear-gradient(90deg, #012169, #C8102E, #FFFFFF)' },
      { id: 'flag_fr', name: 'Frankreich', color: 'linear-gradient(90deg, #002395 33%, #FFFFFF 33% 66%, #ED2939 66%)' },
      { id: 'flag_it', name: 'Italien', color: 'linear-gradient(90deg, #008C45 33%, #F4F5F0 33% 66%, #CD212A 66%)' },
      { id: 'flag_es', name: 'Spanien', color: 'linear-gradient(180deg, #AA151B 25%, #F1BF00 25% 75%, #AA151B 75%)' },
      { id: 'flag_br', name: 'Brasilien', color: 'linear-gradient(45deg, #009739, #FEDD00, #012169)' },
      { id: 'flag_tr', name: 'Türkei', color: 'linear-gradient(90deg, #E30A17, #FFFFFF)' },
      { id: 'flag_jp', name: 'Japan', color: 'radial-gradient(circle, #BC002D 40%, #FFFFFF 41%)' },
      { id: 'flag_ru', name: 'Russland', color: 'linear-gradient(180deg, #FFFFFF 33%, #0033A0 33% 66%, #DA291C 66%)' },
      { id: 'flag_kr', name: 'Südkorea', color: 'linear-gradient(45deg, #FFFFFF, #CD2E3A, #0047A0)' },
    ] as { id: GameTheme; name: string; color: string }[]
  },
  {
    id: 'styles',
    name: 'Stile',
    icon: <Globe className="w-4 h-4" />,
    themes: [
      { id: 'cyber', name: 'Cyberpunk', color: 'linear-gradient(90deg, #06b6d4, #3b82f6)' },
      { id: 'organic', name: 'Organisch', color: 'linear-gradient(90deg, #059669, #10b981)' },
      { id: 'midnight', name: 'Mitternacht', color: 'linear-gradient(90deg, #1e1b4b, #312e81)' },
    ] as { id: GameTheme; name: string; color: string }[]
  }
];

export default function SkinScreen({ currentTheme, onSelectTheme, onBack }: SkinScreenProps) {
  return (
    <div className="w-full max-w-2xl mx-auto animate-in fade-in zoom-in-95 duration-500">
      <div className="glass-dark p-6 sm:p-8 rounded-[2.5rem] border border-white/10 shadow-2xl space-y-8 relative overflow-hidden">
        {/* Decorative background */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-[80px]" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-[80px]" />

        <div className="flex items-center justify-between relative">
          <button 
            onClick={onBack}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all group"
          >
            <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
          </button>
          
          <div className="text-center">
            <h2 className="text-2xl font-black text-white uppercase tracking-tighter font-display">Skin Designer</h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em]">Personalisiere deinen Slither</p>
          </div>

          <div className="w-9" /> {/* Spacer */}
        </div>

        <div className="space-y-8 relative">
          {SKIN_CATEGORIES.map((category) => (
            <div key={category.id} className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  {category.icon}
                </div>
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">{category.name}</h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {category.themes.map((theme) => (
                  <button
                    key={theme.id}
                    onClick={() => onSelectTheme(theme.id)}
                    className={`group relative flex flex-col items-center gap-3 p-4 rounded-2xl border-2 transition-all ${
                      currentTheme === theme.id 
                        ? 'border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/20' 
                        : 'border-white/5 bg-black/40 hover:border-white/20'
                    }`}
                  >
                    {/* Preview Circle */}
                    <div className="relative w-12 h-12 rounded-full overflow-hidden shadow-xl group-hover:scale-110 transition-transform duration-300">
                      <div 
                        className="absolute inset-0 transition-transform duration-500"
                        style={{ background: theme.color }}
                      />
                      {theme.id === 'holo' && (
                        <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent opacity-50 mix-blend-overlay" />
                      )}
                      {theme.id === 'gummy' && (
                        <div className="absolute inset-1 rounded-full border border-white/20 bg-white/10 blur-[1px]" />
                      )}
                    </div>
                    
                    <span className={`text-[10px] font-black uppercase tracking-tight ${
                      currentTheme === theme.id ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'
                    }`}>
                      {theme.name}
                    </span>

                    {currentTheme === theme.id && (
                      <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-4">
          <button 
            onClick={onBack}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-2xl shadow-lg transition-all transform active:translate-y-1 cursor-pointer uppercase tracking-widest text-xs border-t border-white/20"
          >
            Design Übernehmen
          </button>
        </div>
      </div>
    </div>
  );
}
