import { useState } from 'react'
import { portfolio } from '../data/demo'

const featured = [
  ['room-study', 'A furnished bedroom with a desk beside a sunny window'],
  ['hero', 'A bright bedroom with a city view'],
  ['malabe', 'Boarding accommodation in Malabe'],
]
const details = [
  ['twin', 'Shared room with two single beds'],
  ['dining', 'Communal dining area'],
  ['bath', 'Tiled bathroom with shower'],
]
const base = portfolio ? '/demo/images/' : '/images/'

export function RoomGallery() {
  const [active, setActive] = useState(0)
  return <section className="premium-hero-photo" aria-label="Room gallery" aria-roledescription="carousel">
    <svg width="0" height="0" aria-hidden="true">
      <defs><clipPath id="study-frame" clipPathUnits="objectBoundingBox">
        <path transform="scale(.001475 .001362)" d="M180 47L641 1Q682 0 675 43L531 692Q521 733 481 733L40 693Q-6 687 3 637L125 95Q135 56 180 47Z" />
      </clipPath></defs>
    </svg>
    <div className="featured-room" aria-live="polite">
      {featured.map(([name, alt], index) =>
        <img key={name} src={base + name + '.webp'} alt={alt} aria-hidden={active !== index}
          fetchPriority={index ? 'low' : 'high'} />)}
    </div>
    {details.map(([name, alt]) =>
      <img key={name} className={'room-' + name} src={base + 'room-' + name + '.webp'} alt={alt} />)}
    <div className="gallery-controls">
      {featured.map(([name, alt], index) =>
        <button key={name} type="button" aria-label={'Show ' + alt} aria-pressed={index === active}
          onClick={() => setActive(index)} />)}
    </div>
  </section>
}
