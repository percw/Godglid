import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import type { Ski } from '../types';
import { useI18n } from '../src/lib/i18n';
import type { SeasonSummary } from '../src/lib/season';
import { renderSeasonImage, shareImage } from '../src/lib/shareImage';

interface SeasonModalProps {
  summary: SeasonSummary;
  skis: Ski[];
  onClose: () => void;
}

export const SeasonModal: React.FC<SeasonModalProps> = ({ summary, skis, onClose }) => {
  const { lang, tx } = useI18n();
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let url = '';
    let cancelled = false;
    renderSeasonImage(summary, skis, lang)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url });
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [summary, skis, lang]);

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tx('Sesongen din', 'Your season')}
        className="w-full max-w-sm space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {image ? (
          <img
            src={image.url}
            alt={tx(
              `Sesongen din: ${summary.tests} tester med ${summary.pairs} par på ${summary.places} steder`,
              `Your season: ${summary.tests} tests with ${summary.pairs} pairs at ${summary.places} places`
            )}
            className="w-full max-h-[75vh] object-contain rounded-2xl"
          />
        ) : (
          <p className="text-white text-center py-20">
            {error
              ? tx('Klarte ikke å lage bildet. Prøv igjen.', 'Could not create the image. Try again.')
              : tx('Lager bildet ...', 'Creating the image ...')}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!image}
            onClick={() => image && shareImage(image.blob, 'godglid-sesong.png').catch(() => setError(true))}
            className="flex-1 h-12 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <ImageIcon size={17} /> {tx('Del sesongen', 'Share the season')}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('Lukk', 'Close')}
            className="h-12 w-12 rounded-xl bg-white text-[#0E1726] inline-flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
