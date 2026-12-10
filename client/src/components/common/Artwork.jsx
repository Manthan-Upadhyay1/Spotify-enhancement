import { useEffect, useState } from 'react';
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
  const [imgErr, setImgErr] = useState(false);
  const from = cover?.from || '#272B34';
  const to = cover?.to || '#15171C';
  const imageUrl = cover?.imageUrl;
  const Icon = GLYPHS[cover?.glyph] || Disc3;

  useEffect(() => {
    setImgErr(false);
  }, [imageUrl]);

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

  const showImage = Boolean(imageUrl) && !imgErr;

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden select-none flex items-center justify-center bg-[#1F2229] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
        sizes[size] || sizes.md,
        rounded,
        className
      )}
      style={
        showImage
          ? undefined
          : {
              background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
            }
      }
    >
      {showImage ? (
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          onError={() => setImgErr(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <>
          <div className="absolute inset-0 bg-black/15 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-white/10 pointer-events-none" />
          <Icon
            size={iconSizes[size] || 22}
            className={cn('text-white/80 drop-shadow transition-transform duration-500', playing && 'scale-90 opacity-40')}
            strokeWidth={1.75}
          />
        </>
      )}

      {playing && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/35">
          <div className="flex items-end gap-[3px] h-4">
            <span className="w-[3px] h-full bg-[#60A5FA] rounded-full origin-bottom eq-bar-1" />
            <span className="w-[3px] h-full bg-[#60A5FA] rounded-full origin-bottom eq-bar-2" />
            <span className="w-[3px] h-full bg-[#60A5FA] rounded-full origin-bottom eq-bar-3" />
          </div>
        </div>
      )}
    </div>
  );
}
