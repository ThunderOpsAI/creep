import React, { useState } from 'react';
import { X, Copy, Check, Download, FileCode, CheckCircle2, Terminal } from 'lucide-react';
import { ROJO_FILES, PHASE_REPORTS, RojoFile } from '../data/rojoSourceCode';

interface RojoExportHubProps {
  onClose: () => void;
}

export const RojoExportHub: React.FC<RojoExportHubProps> = ({ onClose }) => {
  const [selectedPhase, setSelectedPhase] = useState<number>(0);
  const [selectedFile, setSelectedFile] = useState<RojoFile>(ROJO_FILES[0]);
  const [copied, setCopied] = useState<boolean>(false);

  const phaseFiles = ROJO_FILES.filter((f) => f.phase === selectedPhase);
  const currentReport = PHASE_REPORTS.find((r) => r.phase === selectedPhase) || PHASE_REPORTS[0];

  const handleCopy = () => {
    navigator.clipboard.writeText(selectedFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadAll = () => {
    const payload = JSON.stringify(ROJO_FILES, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CRAWLSPACE_Rojo_Project.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl h-[90vh] bg-[#101216] border border-amber-900/60 rounded-xl flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#16191f] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-amber-200 font-mono tracking-wide">
                ROJO ARCHITECTURE & LUAU CODE HUB
              </h2>
              <p className="text-xs text-slate-400">
                Production-ready strict-typed (--!strict) Luau modules for Roblox Studio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadAll}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono rounded border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Project Bundle</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Phase Navigation Tabs */}
        <div className="px-6 py-2 bg-[#121419] border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto">
          {[0, 1, 2, 3, 4].map((phaseNum) => (
            <button
              key={phaseNum}
              onClick={() => {
                setSelectedPhase(phaseNum);
                const firstInPhase = ROJO_FILES.find((f) => f.phase === phaseNum);
                if (firstInPhase) setSelectedFile(firstInPhase);
              }}
              className={`px-3 py-1.5 rounded text-xs font-mono transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                selectedPhase === phaseNum
                  ? 'bg-amber-950/80 text-amber-200 border border-amber-600/60'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-amber-500" />
              <span>Phase {phaseNum}</span>
            </button>
          ))}
        </div>

        {/* Main Content Split */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: File Tree & Phase Verification Report */}
          <div className="w-80 bg-[#14171d] border-r border-slate-800 flex flex-col overflow-y-auto">
            {/* Phase Verification Box */}
            <div className="p-4 border-b border-slate-800/80 bg-amber-950/20">
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-500 font-bold">
                Verification Report
              </span>
              <h4 className="text-xs font-bold text-slate-200 mt-1">{currentReport.title}</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed mt-1.5">{currentReport.summary}</p>
              <div className="mt-2.5 pt-2 border-t border-slate-800 text-[10px] text-amber-300 font-mono">
                <strong>Studio Test:</strong> {currentReport.testInstructions}
              </div>
            </div>

            {/* File List for current phase */}
            <div className="p-3">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold px-2">
                Phase {selectedPhase} Files
              </span>
              <div className="mt-2 space-y-1">
                {phaseFiles.map((file) => (
                  <button
                    key={file.path}
                    onClick={() => setSelectedFile(file)}
                    className={`w-full text-left px-2.5 py-2 rounded text-xs font-mono transition-colors flex items-center gap-2 ${
                      selectedFile.path === file.path
                        ? 'bg-slate-800 text-amber-300 font-bold border border-slate-700'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                    <span className="truncate">{file.path}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Code Viewer with Copy Button */}
          <div className="flex-1 flex flex-col bg-[#0b0d10] overflow-hidden">
            {/* Code Toolbar */}
            <div className="px-6 py-2.5 bg-[#14161b] border-b border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-mono font-bold text-slate-200">{selectedFile.path}</span>
                <span className="text-[11px] text-slate-500 font-mono ml-3">{selectedFile.description}</span>
              </div>

              <button
                onClick={handleCopy}
                className="px-3 py-1 bg-amber-950/60 hover:bg-amber-900 border border-amber-600/50 text-amber-200 text-xs font-mono rounded flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Code'}</span>
              </button>
            </div>

            {/* Code Content */}
            <div className="flex-1 p-6 overflow-auto font-mono text-xs text-slate-300 leading-relaxed bg-[#0b0d10]">
              <pre className="whitespace-pre">{selectedFile.code}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
