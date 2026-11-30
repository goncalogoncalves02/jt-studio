export default function PublicImageFigure({ media, alt, caption, figure = false, eager = false, sizes = '(max-width: 720px) 100vw, 760px', className = '', displayWidth }) {
  const variants = media?.variants;
  if (!Array.isArray(variants) || variants.length === 0) throw new TypeError('The published image is unavailable.');
  const largest = variants.at(-1);
  const image = (
    <img
      src={largest.url}
      srcSet={variants.map((variant) => `${variant.url} ${variant.width}w`).join(', ')}
      sizes={displayWidth === undefined
        ? figure ? '(max-width: 720px) calc(100vw - 44px), 760px' : sizes
        : `(max-width: 720px) calc((100vw - 44px) * ${displayWidth / 100}), ${760 * displayWidth / 100}px`}
      width={largest.width}
      height={largest.height}
      alt={alt}
      loading={figure ? 'lazy' : eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
      decoding="async"
      className={figure ? 'block h-auto w-full rounded-md' : className}
      style={displayWidth === undefined ? undefined : { width: `${displayWidth}%`, maxWidth: '100%', marginInline: 'auto' }}
    />
  );
  if (!figure) return image;
  return <figure className="my-8">{image}{caption ? <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption> : null}</figure>;
}
