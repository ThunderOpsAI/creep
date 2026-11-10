import React from 'react';
import { X } from 'lucide-react';

interface LoreNoteModalProps {
  title: string;
  body: string;
  onClose: () => void;
}

export const LoreNoteModal: React.FC<LoreNoteModalProps> = ({ title, body, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative max-w-lg w-full bg-[#dfd6b8] text-[#241a12] border-4 border-[#524131] shadow-2xl p-8 rounded-sm rotate-[-0.5deg]">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#524131] hover:text-[#18110b] p-1 transition-colors"
          title="Close note (Esc)"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="border-b border-[#524131]/30 pb-3 mb-5">
          <span className="text-xs uppercase tracking-widest text-[#6e5842] font-mono">Appalachian Estate Archive</span>
          <h2 className="text-2xl font-serif font-bold text-[#1a120b] mt-1">{title}</h2>
        </div>

        <div className="font-serif text-lg leading-relaxed text-[#2a1d13] whitespace-pre-line space-y-4">
          <p>{body}</p>
        </div>

        <div className="mt-8 pt-4 border-t border-[#524131]/20 flex items-center justify-between text-xs text-[#6e5842] font-mono">
          <span>Item Inspected</span>
          <span>Press [E] or [Esc] to Put Away</span>
        </div>
      </div>
    </div>
  );
};
