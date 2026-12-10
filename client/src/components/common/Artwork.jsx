import { Disc3, Flame, Heart, Leaf, Moon, Mountain, Sparkles, Star, Sun, Waves, Zap, Cloud } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const GLYPHS = {
  disc: Disc3,
  waves: Waves,
  sparkles: Sparkles,
  moon: Moon,
  flame: Flame,
  mountain: Mountain,
  sun: Sun,
  zap: Zap,
  cloud: Cloud,
  heart: Heart,
  leaf: Leaf,
  star: Star,
};

export function Artwork({ cover, size = 'md', playing = false, rounded = 'rounded-lg', className }) {
  const from = cover?.from || '#1ED760';
  const to = cover?.to || '#0E5A2C';
  const Icon = GLYPHS[cover?.glyph] || Disc3;

  const sizes = {
    xs: 'w-9 h-9',
    sm: 'w-11 h-11',
    md: 'w-14 h-14',
    lg: 'w-36 h-36',
    xl: 'w-48 h-48',
    full: 'w-full aspect-square',
  };

  const iconSizes = {
    xs: 15,
    sm: 18,
    md: 22,
    lg: 48,
    xl: 64,
    full: 36,
  };

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden select-none flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]',
        sizes[size] || sizes.md,
        rounded,
        className
      )}
      style={{
        background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/10 pointer-events-none" />
      <Icon
        size={iconSizes[size] || 22}
        className={cn('text-white/85 drop-shadow transition-transform duration-500', playing && 'scale-90 opacity-40')}
        strokeWidth={1.75}
      />
      {playing && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/25">
          <div className="flex items-end gap-[3px] h-4">
            <span className="w-[3px] h-full bg-[#1ED760] rounded-full origin-bottom eq-bar-1" />
            <span className="w-[3px] h-full bg-[#1ED760] rounded-full origin-bottom eq-bar-2" />
            <span className="w-[3px] h-full bg-[#1ED760] rounded-full origin-bottom eq-bar-3" />
          </div>
        </div>
      )}
    </div>
  );
}
