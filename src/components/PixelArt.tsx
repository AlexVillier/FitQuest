import React from 'react';
import type { AvatarClass, AvatarColor } from '../db/fitquestDb';

export const PixelSlimeBoss: React.FC<{ className?: string }> = ({
  className = 'h-24 w-24',
}) => (
  <svg
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-sprite ${className}`}
    aria-hidden="true"
  >
    {/* Crown / Helmet Spike */}
    <rect x="7" y="1" width="2" height="2" fill="#f6c453" />
    <rect x="5" y="3" width="6" height="1" fill="#d98a1c" />
    {/* Slime Body */}
    <rect x="4" y="4" width="8" height="2" fill="#38bdf8" />
    <rect x="3" y="6" width="10" height="2" fill="#0ea5e9" />
    <rect x="2" y="8" width="12" height="4" fill="#0284c7" />
    <rect x="3" y="12" width="10" height="2" fill="#0369a1" />
    {/* Highlight */}
    <rect x="4" y="5" width="2" height="2" fill="#bae6fd" />
    {/* Fierce RPG Eyes */}
    <rect x="5" y="8" width="2" height="2" fill="#090812" />
    <rect x="9" y="8" width="2" height="2" fill="#090812" />
    <rect x="5" y="8" width="1" height="1" fill="#ef4444" />
    <rect x="9" y="8" width="1" height="1" fill="#ef4444" />
  </svg>
);

export const PixelSwordIcon: React.FC<{ className?: string }> = ({
  className = 'h-6 w-6',
}) => (
  <svg
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-sprite ${className}`}
    aria-hidden="true"
  >
    <rect x="12" y="1" width="3" height="3" fill="#e2e8f0" />
    <rect x="10" y="3" width="3" height="3" fill="#cbd5e1" />
    <rect x="8" y="5" width="3" height="3" fill="#94a3b8" />
    <rect x="6" y="7" width="3" height="3" fill="#cbd5e1" />
    {/* Gold Crossguard */}
    <rect x="3" y="8" width="2" height="2" fill="#f6c453" />
    <rect x="6" y="11" width="2" height="2" fill="#f6c453" />
    <rect x="4" y="9" width="3" height="3" fill="#d98a1c" />
    {/* Leather Grip & Pommel */}
    <rect x="2" y="12" width="2" height="2" fill="#7c2d12" />
    <rect x="1" y="13" width="2" height="2" fill="#f6c453" />
  </svg>
);

export const PixelShieldIcon: React.FC<{ className?: string }> = ({
  className = 'h-6 w-6',
}) => (
  <svg
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`pixel-sprite ${className}`}
    aria-hidden="true"
  >
    <rect x="3" y="2" width="10" height="2" fill="#f6c453" />
    <rect x="3" y="4" width="10" height="5" fill="#1d4ed8" />
    <rect x="4" y="9" width="8" height="3" fill="#1e40af" />
    <rect x="6" y="12" width="4" height="2" fill="#f6c453" />
    <rect x="7" y="14" width="2" height="1" fill="#d98a1c" />
    {/* Gold Emblem */}
    <rect x="7" y="4" width="2" height="6" fill="#fde047" />
    <rect x="5" y="6" width="6" height="2" fill="#fde047" />
  </svg>
);

const PALETTES: Record<AvatarColor, { primary: string; trim: string; accent: string }> = {
  gold: { primary: '#d98a1c', trim: '#fde047', accent: '#fef08a' },
  crimson: { primary: '#b91c1c', trim: '#f87171', accent: '#fecaca' },
  emerald: { primary: '#047857', trim: '#34d399', accent: '#a7f3d0' },
  azure: { primary: '#1d4ed8', trim: '#60a5fa', accent: '#bfdbfe' },
  amethyst: { primary: '#6d28d9', trim: '#c084fc', accent: '#e9d5ff' },
};

export const PixelHeroAvatar: React.FC<{
  avatarClass?: AvatarClass;
  avatarColor?: AvatarColor;
  className?: string;
}> = ({ avatarClass = 'knight', avatarColor = 'gold', className = 'h-20 w-20' }) => {
  const palette = PALETTES[avatarColor] ?? PALETTES.gold;

  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`pixel-sprite ${className}`}
      aria-hidden="true"
    >
      {/* Headgear per Class */}
      {avatarClass === 'knight' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill="#cbd5e1" />
          <rect x="4" y="3" width="8" height="2" fill="#94a3b8" />
          <rect x="7" y="1" width="2" height="2" fill={palette.trim} />
        </>
      )}
      {avatarClass === 'ranger' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill={palette.primary} />
          <rect x="4" y="3" width="8" height="2" fill={palette.trim} />
          <rect x="11" y="1" width="2" height="2" fill="#fde047" />
        </>
      )}
      {avatarClass === 'mage' && (
        <>
          <rect x="7" y="0" width="2" height="2" fill={palette.trim} />
          <rect x="5" y="2" width="6" height="2" fill={palette.primary} />
          <rect x="3" y="4" width="10" height="1" fill={palette.trim} />
        </>
      )}
      {avatarClass === 'monk' && (
        <>
          <rect x="5" y="2" width="6" height="2" fill="#78350f" />
          <rect x="4" y="3" width="8" height="1" fill={palette.trim} />
        </>
      )}

      {/* Face & Eyes */}
      <rect x="5" y="5" width="6" height="3" fill="#fed7aa" />
      <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
      <rect x="9" y="6" width="1" height="1" fill="#0f172a" />

      {/* Tunic / Armor */}
      <rect x="4" y="8" width="8" height="4" fill={palette.primary} />
      <rect x="7" y="8" width="2" height="4" fill={palette.trim} />

      {/* Arms */}
      <rect x="2" y="8" width="2" height="3" fill="#fed7aa" />
      <rect x="12" y="8" width="2" height="3" fill="#fed7aa" />

      {/* Boots */}
      <rect x="5" y="12" width="2" height="3" fill="#334155" />
      <rect x="9" y="12" width="2" height="3" fill="#334155" />
    </svg>
  );
};