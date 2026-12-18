import React from 'react';
import type { AvatarClass, AvatarColor } from '../db/fitquestDb';

export type AvatarBodyType = 'male' | 'female';
export type AvatarSkinTone = 'porcelain' | 'warm_fair' | 'olive' | 'bronze' | 'deep';
export type AvatarHairStyle = 'crested' | 'flowing' | 'cropped' | 'hooded';

export interface EquippedAvatarGear {
  itemName?: string;
  rarity?: string;
}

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

const SKIN_PALETTES: Record<AvatarSkinTone, { base: string; shade: string }> = {
  porcelain: { base: '#fce4d6', shade: '#e5baa4' },
  warm_fair: { base: '#fed7aa', shade: '#e5a972' },
  olive: { base: '#c59462', shade: '#9c6e40' },
  bronze: { base: '#8d5524', shade: '#683b14' },
  deep: { base: '#4a2c18', shade: '#2f1a0c' },
};

function getGearColors(
  rarity: string | undefined,
  fallbackPrimary: string,
  fallbackTrim: string
): { primary: string; trim: string } {
  switch ((rarity ?? '').toLowerCase()) {
    case 'legendary':
      return { primary: '#f59e0b', trim: '#fef08a' };
    case 'epic':
      return { primary: '#a855f7', trim: '#f3e8ff' };
    case 'rare':
      return { primary: '#38bdf8', trim: '#e0f2fe' };
    case 'uncommon':
      return { primary: '#22c55e', trim: '#dcfce7' };
    default:
      return { primary: fallbackPrimary, trim: fallbackTrim };
  }
}

export interface PixelHeroAvatarProps {
  avatarClass?: AvatarClass;
  avatarColor?: AvatarColor;
  bodyType?: AvatarBodyType;
  skinTone?: AvatarSkinTone;
  hairStyle?: AvatarHairStyle;
  equippedWeapon?: EquippedAvatarGear | null;
  equippedArmor?: EquippedAvatarGear | null;
  className?: string;
}

export const PixelHeroAvatar: React.FC<PixelHeroAvatarProps> = ({
  avatarClass = 'knight',
  avatarColor = 'gold',
  bodyType = 'male',
  skinTone = 'warm_fair',
  hairStyle = 'crested',
  equippedWeapon = null,
  equippedArmor = null,
  className = 'h-20 w-20',
}) => {
  const palette = PALETTES[avatarColor] ?? PALETTES.gold;
  const skin = SKIN_PALETTES[skinTone] ?? SKIN_PALETTES.warm_fair;
  const isFemale = bodyType === 'female';

  const weaponColors = getGearColors(equippedWeapon?.rarity, '#cbd5e1', '#f6c453');
  const armorColors = getGearColors(equippedArmor?.rarity, '#94a3b8', '#f8fafc');

  return (
    <svg
      viewBox="-1 0 18 16"
      shapeRendering="crispEdges"
      className={`pixel-sprite ${className}`}
      aria-hidden="true"
    >
      {/* Back Hair Layer for Flowing Style */}
      {hairStyle === 'flowing' && (
        <>
          <rect x="4" y="4" width="1" height="6" fill="#451a03" />
          <rect x="11" y="4" width="1" height="6" fill="#451a03" />
          <rect x="3" y="6" width="1" height="3" fill="#78350f" />
          <rect x="12" y="6" width="1" height="3" fill="#78350f" />
        </>
      )}

      {/* Headgear / Hair Base per Class */}
      {avatarClass === 'knight' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill="#cbd5e1" />
          <rect x="4" y="3" width="8" height="2" fill="#94a3b8" />
          {hairStyle === 'crested' && (
            <>
              <rect x="7" y="0" width="2" height="1" fill={palette.accent} />
              <rect x="7" y="1" width="2" height="2" fill={palette.trim} />
            </>
          )}
          {hairStyle === 'cropped' && (
            <rect x="5" y="4" width="6" height="1" fill="#451a03" />
          )}
        </>
      )}

      {avatarClass === 'ranger' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill={palette.primary} />
          <rect x="4" y="3" width="8" height="2" fill={palette.trim} />
          {hairStyle === 'crested' && (
            <rect x="11" y="1" width="2" height="2" fill="#fde047" />
          )}
          {hairStyle === 'cropped' && (
            <rect x="5" y="4" width="6" height="1" fill="#78350f" />
          )}
        </>
      )}

      {avatarClass === 'mage' && (
        <>
          {hairStyle === 'crested' && (
            <rect x="7" y="0" width="2" height="2" fill={palette.trim} />
          )}
          <rect x="5" y="2" width="6" height="2" fill={palette.primary} />
          <rect x="3" y="4" width="10" height="1" fill={palette.trim} />
        </>
      )}

      {avatarClass === 'monk' && (
        <>
          <rect
            x="5"
            y="2"
            width="6"
            height="2"
            fill={hairStyle === 'cropped' ? '#451a03' : '#78350f'}
          />
          <rect x="4" y="3" width="8" height="1" fill={palette.trim} />
          {hairStyle === 'crested' && (
            <rect x="7" y="1" width="2" height="1" fill="#78350f" />
          )}
        </>
      )}

      {/* Hood Overlay when Hooded Style Selected */}
      {hairStyle === 'hooded' && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={palette.primary} />
          <rect x="4" y="4" width="1" height="4" fill={palette.primary} />
          <rect x="11" y="4" width="1" height="4" fill={palette.primary} />
          <rect x="5" y="4" width="6" height="1" fill={palette.trim} />
        </>
      )}

      {/* Face & Eyes */}
      <rect x="5" y="5" width="6" height="3" fill={skin.base} />
      <rect x="5" y="7" width="6" height="1" fill={skin.shade} />
      <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
      <rect x="9" y="6" width="1" height="1" fill="#0f172a" />

      {/* Tunic / Armor & Arms per Body Type */}
      {isFemale ? (
        <>
          {/* Contoured Torso & Waist */}
          <rect x="5" y="8" width="6" height="3" fill={palette.primary} />
          <rect x="4" y="11" width="8" height="1" fill={palette.primary} />
          <rect x="7" y="8" width="2" height="4" fill={palette.trim} />
          <rect x="6" y="10" width="4" height="1" fill={palette.accent} />
          {/* Slimmer Arms */}
          <rect x="3" y="8" width="2" height="3" fill={skin.base} />
          <rect x="11" y="8" width="2" height="3" fill={skin.base} />
        </>
      ) : (
        <>
          {/* Broader Torso & Shoulders */}
          <rect x="4" y="8" width="8" height="4" fill={palette.primary} />
          <rect x="7" y="8" width="2" height="4" fill={palette.trim} />
          {/* Broader Arms */}
          <rect x="2" y="8" width="2" height="3" fill={skin.base} />
          <rect x="12" y="8" width="2" height="3" fill={skin.base} />
        </>
      )}

      {/* Equipped Armor Overlay (Chest Plate, Belt & Greave Cuffs) */}
      {equippedArmor && (
        <g>
          {isFemale ? (
            <>
              <rect x="5" y="8" width="6" height="2" fill={armorColors.primary} />
              <rect x="4" y="11" width="8" height="1" fill={armorColors.trim} />
              <rect x="7" y="9" width="2" height="1" fill={armorColors.trim} />
            </>
          ) : (
            <>
              <rect x="4" y="8" width="8" height="2" fill={armorColors.primary} />
              <rect x="4" y="11" width="8" height="1" fill={armorColors.trim} />
              <rect x="7" y="8" width="2" height="2" fill={armorColors.trim} />
            </>
          )}
          {/* Greave / Boot Cuffs */}
          <rect x="5" y="12" width="2" height="1" fill={armorColors.primary} />
          <rect x="9" y="12" width="2" height="1" fill={armorColors.primary} />
        </g>
      )}

      {/* Boots */}
      <rect x="5" y="12" width="2" height="3" fill="#334155" />
      <rect x="9" y="12" width="2" height="3" fill="#334155" />

      {/* Re-apply Greave Trim over Boots when Armor is Equipped */}
      {equippedArmor && (
        <g>
          <rect x="5" y="12" width="2" height="1" fill={armorColors.primary} />
          <rect x="9" y="12" width="2" height="1" fill={armorColors.primary} />
        </g>
      )}

      {/* Equipped Weapon on Right */}
      {equippedWeapon && (
        <g>
          {/* Blade pointing upward */}
          <rect x="14" y="3" width="1" height="5" fill={weaponColors.primary} />
          <rect x="14" y="2" width="1" height="1" fill="#f8fafc" />
          {/* Crossguard & Grip */}
          <rect x="13" y="8" width="3" height="1" fill={weaponColors.trim} />
          <rect x="14" y="9" width="1" height="2" fill="#7c2d12" />
        </g>
      )}
    </svg>
  );
};