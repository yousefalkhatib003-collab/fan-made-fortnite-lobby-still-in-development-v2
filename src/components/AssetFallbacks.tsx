import React, { useState } from 'react';
import { Shield } from 'lucide-react';

interface VBucksBadgeProps {
  className?: string;
}

const VBUCKS_SOURCES = ['/images/vbucks.png', '/images/vbucks.webp'];

/**
 * Renders the V-Bucks coin icon starting with /images/vbucks.png,
 * gracefully falling back via onError to /images/vbucks.webp and finally
 * to an inline SVG emblem so a missing asset never breaks the UI or build.
 */
export const VBucksBadge: React.FC<VBucksBadgeProps> = ({ className = 'w-6 h-6' }) => {
  const [sourceIndex, setSourceIndex] = useState(0);

  const handleError = () => {
    setSourceIndex((prev) => prev + 1);
  };

  if (sourceIndex >= VBUCKS_SOURCES.length) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br from-[#c9ecff] via-[#6fb8e8] to-[#2e6b9c] border border-cyan-200/80 shadow-[0_0_10px_rgba(60,232,255,0.45)] shrink-0 ${className}`}
        aria-label="V-Bucks"
        role="img"
      >
        <svg viewBox="0 0 24 24" className="w-3/5 h-3/5 fill-white drop-shadow" aria-hidden="true">
          <path d="M5.5 6h3.4l3.1 8.8L15.1 6h3.4l-4.9 12.5h-3.2L5.5 6z" />
        </svg>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full overflow-hidden bg-slate-900/60 ring-1 ring-cyan-300/60 shadow-[0_0_10px_rgba(60,232,255,0.35)] shrink-0 ${className}`}
    >
      <img
        src={VBUCKS_SOURCES[sourceIndex]}
        alt="V-Bucks"
        onError={handleError}
        className="w-full h-full object-cover scale-[1.42]"
        draggable={false}
      />
    </span>
  );
};

interface ModeThumbProps {
  title?: string;
  subtitle?: string;
  ranked?: boolean;
  className?: string;
}

const MODE_THUMB_SOURCES = ['/images/mode_thumb.webp', '/images/mode_thumb.png'];

/**
 * Renders the game mode thumbnail starting with /images/mode_thumb.webp,
 * gracefully falling back via onError to /images/mode_thumb.png and finally
 * to a styled vector Battle Royale card if both assets are unavailable.
 */
export const ModeThumb: React.FC<ModeThumbProps> = ({
  title = 'Battle Royale',
  subtitle = 'Solo',
  ranked = false,
  className = 'w-full h-28',
}) => {
  const [sourceIndex, setSourceIndex] = useState(0);

  const handleError = () => {
    setSourceIndex((prev) => prev + 1);
  };

  return (
    <div
      className={`relative overflow-hidden fn-chamfer border transition-colors shadow-[0_14px_34px_rgba(0,10,24,0.6)] ${
        ranked
          ? 'border-amber-300/75 bg-gradient-to-br from-[#2a3b57] via-[#182740] to-[#0a1628]'
          : 'border-cyan-200/35 bg-gradient-to-br from-[#1d3e69] via-[#132946] to-[#0a1628]'
      } ${className}`}
    >
      {sourceIndex < MODE_THUMB_SOURCES.length ? (
        <img
          src={MODE_THUMB_SOURCES[sourceIndex]}
          alt={title}
          onError={handleError}
          className="w-full h-full object-cover scale-[1.28]"
          draggable={false}
        />
      ) : (
        <div
          className="w-full h-full flex flex-col justify-start p-3.5"
          role="img"
          aria-label={title}
        >
          <span className="ui-label text-[10px] text-cyan-300/90 tracking-widest">
            Official Playlist
          </span>
          <div className="heading-display text-2xl text-white italic mt-1">{title}</div>
        </div>
      )}

      {/* Subtle diagonal highlight sheen */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: ranked
            ? 'linear-gradient(125deg, rgba(251,191,36,0.2) 0%, transparent 45%, rgba(8,21,37,0.75) 100%)'
            : 'linear-gradient(125deg, rgba(60,232,255,0.16) 0%, transparent 45%, rgba(8,21,37,0.78) 100%)',
        }}
      />

      {/* Top accent stripe */}
      <div
        className={`absolute top-0 inset-x-0 h-[2px] ${
          ranked
            ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-transparent'
            : 'bg-gradient-to-r from-cyan-300 via-sky-200 to-transparent'
        }`}
      />

      {/* Bottom playlist metadata */}
      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#061221]/95 via-[#061221]/65 to-transparent pointer-events-none" />
      <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
        <span className="ui-label text-[11px] text-cyan-100 drop-shadow tracking-widest truncate">
          {subtitle}
        </span>

        {ranked ? (
          <span className="inline-flex items-center gap-1 ui-label text-[10px] text-amber-200 bg-amber-500/25 border border-amber-300/50 px-1.5 py-0.5 fn-chamfer-sm shrink-0">
            <Shield className="w-2.5 h-2.5" />
            Ranked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 ui-label text-[10px] text-white/90 bg-black/45 border border-white/15 px-1.5 py-0.5 fn-chamfer-sm shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </span>
        )}
      </div>
    </div>
  );
};
