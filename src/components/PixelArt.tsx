import React from 'react';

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