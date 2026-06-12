import { useState } from 'react'

const GRADIENTS = [
  'bg-brand-500',
  'bg-brand-600',
  'bg-brand-400',
  'bg-brand-700',
  'bg-ink-800',
  'bg-brand-500',
  'bg-brand-600',
  'bg-ink-900',
]

function pickGradient(seed) {
  const s = String(seed ?? '')
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return GRADIENTS[h % GRADIENTS.length]
}

export default function Cover({
  seed,
  alt = '',
  icon: Icon,
  height = 'h-40',
  width = 640,
  rounded = 'rounded-t-xl',
  className = '',
  overlay = true,
}) {
  const [failed, setFailed] = useState(false)
  const gradient = pickGradient(seed)
  const src = `https://picsum.photos/seed/${encodeURIComponent(String(seed ?? 'cf'))}/${width}/${Math.round(width * 0.4)}`

  return (
    <div className={`relative ${height} w-full overflow-hidden ${rounded} ${gradient} ${className}`}>
      {!failed && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {failed && Icon && (
        <div className="absolute inset-0 grid place-items-center">
          <Icon className="text-white/70" size={48} strokeWidth={1.5} />
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 bg-dots opacity-30 mix-blend-soft-light" aria-hidden />
      )}
      {overlay && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" aria-hidden />
      )}
    </div>
  )
}
