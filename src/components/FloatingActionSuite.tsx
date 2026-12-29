import { useEffect, useState } from 'react';
import { ArrowUp, MessageCircle, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function FloatingActionSuite() {
  const { bootstrap } = useApp();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const brand = bootstrap?.brand;
  const cleanWa = (brand?.whatsappNumber || '+9180920433236').replace(/[^0-9]/g, '');

  return (
    <>
      {/* Sleek Bottom-Left Quick Channel Actions */}
      <div className="fixed bottom-4 left-4 z-40 flex flex-col gap-2">
        <a
          href={`https://wa.me/${cleanWa}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
          title="WhatsApp Support"
          className="w-10 h-10 rounded-full bg-slate-950/90 backdrop-blur-md border border-emerald-500/40 hover:border-emerald-400 text-emerald-400 shadow-lg flex items-center justify-center transition"
        >
          <MessageCircle className="w-4 h-4" />
        </a>
        <a
          href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
          target="_blank"
          rel="noreferrer"
          aria-label="Open Telegram"
          title="Telegram @pluginxpertcode"
          className="w-10 h-10 rounded-full bg-slate-950/90 backdrop-blur-md border border-sky-500/40 hover:border-sky-400 text-sky-400 shadow-lg flex items-center justify-center transition"
        >
          <Send className="w-4 h-4" />
        </a>
      </div>

      {/* Scroll-activated Back-to-Top button */}
      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed bottom-16 right-4 z-40 w-10 h-10 rounded-full border border-sky-400/40 bg-slate-950/90 backdrop-blur-md text-sky-300 hover:border-sky-300 shadow-lg flex items-center justify-center transition"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </>
  );
}
