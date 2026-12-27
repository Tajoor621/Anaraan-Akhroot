import { useEffect, useState } from 'react';
import { useSettings } from './stores/settings';

type Tab = 'chat' | 'generate' | 'gallery' | 'settings';

export default function App() {
  const { loaded, adultAttested, spicyMode, load } = useSettings();
  const [tab, setTab] = useState<Tab>('generate');

  useEffect(() => { load(); }, [load]);

  if (!loaded) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#0A0A0B]">
        <div className="text-center space-y-3">
          <div className="text-3xl font-bold"><span className="gold">Spicy</span>Forge</div>
          <p className="text-muted text-sm">Loading…</p>
        </div>
      </div>
    );
  }

  if (!adultAttested) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#0A0A0B] p-6">
        <div className="w-full max-w-md space-y-6 text-center">
          <div className="text-4xl font-bold"><span className="gold">Spicy</span>Forge</div>
          <p className="text-muted text-sm">Local-first AI companion · Image & Video · Mobile only</p>
          <div className="bg-card rounded-2xl p-6 space-y-4 text-left">
            <h2 className="text-xl font-semibold">Age verification</h2>
            <p className="text-sm text-muted">This app is for adults only. Spicy content generation is the primary feature. You must be 18+.</p>
          </div>
          <p className="text-xs text-muted">Full AgeGate + passphrase + Generate/Chat/Gallery components are in the complete source. Enable GitHub Pages and the full app will be available after the remaining files are pushed.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-[#0A0A0B]">
      <header className="safe-pt px-4 py-3 flex items-center justify-between border-b border-[#1f1f23]">
        <div className="font-bold text-lg"><span className="gold">Spicy</span>Forge</div>
        <span className="text-xs px-2 py-1 rounded-full bg-gold/20 text-gold border border-gold/40">SPICY ON</span>
      </header>
      <main className="flex-1 overflow-y-auto px-4 py-4">
        <h1 className="text-2xl font-semibold mb-4">Generate</h1>
        <p className="text-muted text-sm">Repo is live. Remaining UI components (Chat, Gallery, Photo→Video, full AgeGate) are ready in the local build and will be pushed next.</p>
      </main>
      <nav className="safe-pb border-t border-[#1f1f23]">
        <div className="grid grid-cols-4 gap-1 px-2 py-2">
          {(['generate','chat','gallery','settings'] as const).map((id) => (
            <button key={id} onClick={() => setTab(id)} className={`py-2.5 rounded-xl text-sm font-medium ${tab === id ? 'bg-gold/15 text-gold' : 'text-muted'}`}>{id}</button>
          ))}
        </div>
      </nav>
    </div>
  );
}
