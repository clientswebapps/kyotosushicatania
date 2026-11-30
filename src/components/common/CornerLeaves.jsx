import '../../styles/corner-leaves.css';

export default function CornerLeaves({ variant = 'hero' }) {
  const priority = variant === 'hero' ? 'high' : 'low';

  return (
    <div className={`corner-leaves corner-leaves--${variant}`} aria-hidden="true">
      <img
        src="/images/palm-corner.jpg"
        alt=""
        className="corner-leaves__item corner-leaves__item--tl"
        decoding="async"
        fetchPriority={priority}
        width={560}
        height={560}
      />
      <img
        src="/images/palm-corner.jpg"
        alt=""
        className="corner-leaves__item corner-leaves__item--tr"
        decoding="async"
        fetchPriority={priority}
        width={560}
        height={560}
      />
      <img
        src="/images/palm-corner.jpg"
        alt=""
        className="corner-leaves__item corner-leaves__item--bl"
        decoding="async"
        fetchPriority={priority}
        width={560}
        height={560}
      />
      <img
        src="/images/palm-corner.jpg"
        alt=""
        className="corner-leaves__item corner-leaves__item--br"
        decoding="async"
        fetchPriority={priority}
        width={560}
        height={560}
      />
    </div>
  );
}
