import React, { useState } from 'react';
import { BookOpen, Camera, FileText, KeyRound, Video, X } from 'lucide-react';
import { JournalEntry, PhotoEvidenceItem } from '../game/systems/GameState';

interface EvidenceJournalModalProps {
  entries: JournalEntry[];
  photos: PhotoEvidenceItem[];
  padlockCode: string;
  isPadlockUnlocked: boolean;
  dominantHabit: string;
  onClose: () => void;
}

type TabKey = 'lore' | 'cipher' | 'vhs' | 'photos';

export const EvidenceJournalModal: React.FC<EvidenceJournalModalProps> = ({
  entries,
  photos,
  padlockCode,
  isPadlockUnlocked,
  dominantHabit,
  onClose,
}) => {
  const [tab, setTab] = useState<TabKey>('lore');

  const loreEntries = entries.filter((e) => e.category === 'lore' || e.category === 'clue');
  const cipherEntries = entries.filter((e) => e.category === 'cipher');
  const vhsEntries = entries.filter((e) => e.category === 'vhs');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-3xl border border-[#5c4832] bg-[#12100d] text-[#e7dfd1] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#3a2f22] px-6 py-4">
          <div className="flex items-center gap-3">
            <BookOpen className="h-5 w-5 text-[#c59b5f]" />
            <div>
              <h2 className="font-['Cinzel'] text-lg font-bold tracking-[0.16em] text-[#e7dfd1]">
                HARLAN FIELD JOURNAL &amp; CODEX
              </h2>
              <p className="font-['JetBrains_Mono'] text-[11px] text-[#9b8d79]">
                Recorded Field Notes · Cipher Leads · Polaroid Evidence · Habit Profile: {dominantHabit.toUpperCase()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="border border-[#4a3b2a] bg-[#1b1713] px-3 py-1.5 font-['JetBrains_Mono'] text-xs text-[#d6c8b2] hover:border-[#c59b5f] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="grid grid-cols-4 border-b border-[#3a2f22] bg-[#0e0c0a] font-['JetBrains_Mono'] text-xs">
          <button
            onClick={() => setTab('lore')}
            className={`flex items-center justify-center gap-2 py-3 transition-colors ${
              tab === 'lore' ? 'border-b-2 border-[#c59b5f] bg-[#191511] text-[#f0e6d2]' : 'text-[#8e816f] hover:text-[#d6c8b2]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            NOTES ({loreEntries.length})
          </button>
          <button
            onClick={() => setTab('cipher')}
            className={`flex items-center justify-center gap-2 py-3 transition-colors ${
              tab === 'cipher' ? 'border-b-2 border-[#c59b5f] bg-[#191511] text-[#f0e6d2]' : 'text-[#8e816f] hover:text-[#d6c8b2]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            CIPHER ({cipherEntries.length})
          </button>
          <button
            onClick={() => setTab('vhs')}
            className={`flex items-center justify-center gap-2 py-3 transition-colors ${
              tab === 'vhs' ? 'border-b-2 border-[#c59b5f] bg-[#191511] text-[#f0e6d2]' : 'text-[#8e816f] hover:text-[#d6c8b2]'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            VHS ({vhsEntries.length})
          </button>
          <button
            onClick={() => setTab('photos')}
            className={`flex items-center justify-center gap-2 py-3 transition-colors ${
              tab === 'photos' ? 'border-b-2 border-[#c59b5f] bg-[#191511] text-[#f0e6d2]' : 'text-[#8e816f] hover:text-[#d6c8b2]'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            PHOTOS ({photos.length})
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[420px] overflow-y-auto p-6">
          {tab === 'lore' && (
            <div className="space-y-4">
              {loreEntries.length === 0 ? (
                <p className="font-['Source_Serif_4'] text-sm italic text-[#8a7d6a]">
                  No estate ledger pages or Polaroid clue notes have been logged yet. Inspect notes and pinned photographs inside Blackwood Estate.
                </p>
              ) : (
                loreEntries.map((entry) => (
                  <div key={entry.id} className="border border-[#382d22] bg-[#181410] p-4">
                    <div className="mb-1 flex items-center justify-between">
                      <h3 className="font-['Cinzel'] text-sm font-bold text-[#d8b77a]">{entry.title}</h3>
                      <span className="font-['JetBrains_Mono'] text-[10px] uppercase text-[#877864]">
                        {entry.category}
                      </span>
                    </div>
                    <p className="font-['Source_Serif_4'] text-sm leading-relaxed text-[#cfc3b0]">{entry.body}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'cipher' && (
            <div className="space-y-4">
              <div className="border border-[#4c3b28] bg-[#1a1510] p-4">
                <div className="font-['JetBrains_Mono'] text-xs uppercase text-[#c59b5f]">
                  Cellar Padlock Status: {isPadlockUnlocked ? 'UNLOCKED' : 'SEALED'}
                </div>
                <p className="mt-2 font-['Source_Serif_4'] text-sm text-[#cfc3b0]">
                  {isPadlockUnlocked
                    ? `Verified Cellar Combination: ${padlockCode}`
                    : 'Search the Estate notes and ledger scraps for the 4-digit harvest code unique to this run.'}
                </p>
              </div>
              {cipherEntries.map((entry) => (
                <div key={entry.id} className="border border-[#382d22] bg-[#181410] p-4">
                  <h3 className="font-['Cinzel'] text-sm font-bold text-[#d8b77a]">{entry.title}</h3>
                  <p className="mt-1 font-['Source_Serif_4'] text-sm text-[#cfc3b0]">{entry.body}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'vhs' && (
            <div className="space-y-3">
              {vhsEntries.length === 0 ? (
                <p className="font-['Source_Serif_4'] text-sm italic text-[#8a7d6a]">
                  No 1974 magnetic VHS cassettes recovered yet. Look inside attic stashes and basement shelves.
                </p>
              ) : (
                vhsEntries.map((entry) => (
                  <div key={entry.id} className="border border-[#382d22] bg-[#181410] p-4">
                    <h3 className="font-['JetBrains_Mono'] text-xs font-bold uppercase text-[#c59b5f]">{entry.title}</h3>
                    <p className="mt-1 font-['Source_Serif_4'] text-sm text-[#cfc3b0]">{entry.body}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'photos' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {photos.length === 0 ? (
                <p className="col-span-2 font-['Source_Serif_4'] text-sm italic text-[#8a7d6a]">
                  Snap the Polaroid Flash Camera [Q] while aiming at the Hollow Stalker, apparitions, or occult evidence to log photographs here for a rank bonus.
                </p>
              ) : (
                photos.map((p) => (
                  <div key={p.id} className="border border-[#493b2c] bg-[#ebe2cf] p-3 text-[#1d1915] shadow-md">
                    <div className="flex h-28 flex-col items-center justify-center bg-[#181c1a] p-3 text-center">
                      <Camera className="mb-1.5 h-6 w-6 text-[#c59b5f]" />
                      <span className="font-['JetBrains_Mono'] text-[11px] font-bold uppercase tracking-wider text-[#e2d8c5]">
                        {p.subject}
                      </span>
                      <span className="font-['JetBrains_Mono'] text-[10px] text-[#9b8d79]">
                        {p.act.replace('_', ' ')} · {p.floor}
                      </span>
                    </div>
                    <div className="mt-2 font-['Source_Serif_4'] text-xs font-semibold">{p.label}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#3a2f22] bg-[#0e0c0a] px-6 py-3 font-['JetBrains_Mono'] text-[11px] text-[#8e816f]">
          <span>Press [J] or [ESC] to close Field Journal</span>
          <button
            onClick={onClose}
            className="border border-[#5c4832] bg-[#1f1a14] px-4 py-1 text-[#e7dfd1] hover:border-[#c59b5f]"
          >
            RETURN TO ESTATE
          </button>
        </div>
      </div>
    </div>
  );
};
