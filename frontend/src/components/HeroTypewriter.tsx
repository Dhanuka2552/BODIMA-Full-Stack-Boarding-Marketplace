import { Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'

const phrase = 'Boarding Place'
const typeDelay = 110
const completedDelay = 10000
const deleteDelay = 60
const restartDelay = 500
const heroEntrance = 350

export function HeroTypewriter() {
  const [mode, setMode] = useState<'autoplay' | 'paused' | 'resumed'>('autoplay')
  const [visible, setVisible] = useState<number | null>(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : phrase.length)
  const paused = mode === 'paused'
  const Icon = paused ? Play : Pause

  useEffect(() => {
    if (mode === 'paused') return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const resumed = mode === 'resumed'
    let timeout: number | undefined
    let length = phrase.length

    function type() {
      length++
      setVisible(length)
      timeout = window.setTimeout(length === phrase.length ? erase : type, length === phrase.length ? completedDelay : typeDelay)
    }

    function erase() {
      length--
      setVisible(length)
      timeout = window.setTimeout(length ? erase : type, length ? deleteDelay : restartDelay)
    }

    function updateMotion() {
      window.clearTimeout(timeout)
      length = phrase.length
      setVisible(motion.matches ? null : phrase.length)
      if (!motion.matches) timeout = window.setTimeout(erase, completedDelay)
    }

    if (!motion.matches) timeout = window.setTimeout(erase, resumed ? completedDelay : heroEntrance + completedDelay)
    motion.addEventListener('change', updateMotion)
    return () => {
      window.clearTimeout(timeout)
      motion.removeEventListener('change', updateMotion)
    }
  }, [mode])

  function toggle() {
    if (paused) {
      setVisible(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : phrase.length)
      setMode('resumed')
    } else {
      setMode('paused')
    }
  }

  return (
    <div className="hero-headline">
      <h1 id="hero-heading" aria-label="Find Your Perfect Boarding Place">
        Find Your Perfect{' '}
        <span className="hero-typewriter" aria-hidden="true">
          {Array.from(phrase, (character, index) => {
            let caret: 'start' | 'end' | undefined
            if (!paused && index === visible) caret = 'start'
            if (!paused && visible === phrase.length && index === phrase.length - 1) caret = 'end'
            return <span key={index} data-caret={caret} data-pending={!paused && index >= (visible ?? phrase.length) ? '' : undefined}>{character}</span>
          })}
        </span>
      </h1>
      <button type="button" className="hero-typewriter-toggle" aria-controls="hero-heading"
        aria-label={paused ? 'Resume headline animation' : 'Pause headline animation'} onClick={toggle}>
        <Icon size={15} aria-hidden="true" />
      </button>
    </div>
  )
}
