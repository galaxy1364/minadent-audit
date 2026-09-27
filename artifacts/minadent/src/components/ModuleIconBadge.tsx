// ModuleIconBadge.tsx — iOS 27 3D Tactile Module Squircle Badge
// High-visibility, prominent 3D icon with specular highlight rim and ambient colored elevation
import type { ReactNode } from 'react'

interface ModuleIconBadgeProps {
  color: string
  gradient?: [string, string]
  size?: number
  rounded?: string
  className?: string
  children: ReactNode
}

export function ModuleIconBadge({
  color,
  gradient,
  size = 52,
  rounded = 'rounded-[20px]',
  className = '',
  children,
}: ModuleIconBadgeProps) {
  const bgStyle = gradient
    ? `linear-gradient(145deg, ${gradient[0]}, ${gradient[1]})`
    : `color-mix(in srgb, ${color} 16%, rgba(255, 255, 255, 0.94))`

  return (
    <div
      className={`shrink-0 flex items-center justify-center ${rounded} relative overflow-hidden transition-all-smooth card-tactile-3d ${className}`}
      style={{
        width: size,
        height: size,
        background: bgStyle,
        color: gradient ? '#ffffff' : `color-mix(in srgb, ${color} 50%, #182c3a)`,
        boxShadow: `0 10px 17px -7px ${color}70, 0 4px 7px -3px rgba(23,48,68,.28), inset 0 1px 0 rgba(255,255,255,.88)`,
        borderTop: '1.5px solid rgba(255, 255, 255, 0.75)',
        borderBottom: '2px solid rgba(0, 0, 0, 0.1)',
      }}
    >
      {/* Specular Ambient Light Flare */}
      <div
        className="absolute inset-0 pointer-events-none opacity-30"
        style={{
          background: 'radial-gradient(circle at 10% 0%, rgba(255,255,255,.95), transparent 42%)',
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 flex items-center justify-center">
        {children}
      </div>
    </div>
  )
}

