import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Pause, Play } from 'lucide-react';
import type { ProjectGalleryImage } from '../data/portfolioData';
import { asset } from '../lib/assets';
import { prefersReducedMotion } from '../lib/motion';

interface ProjectImageGalleryProps {
  images: ProjectGalleryImage[];
  title: string;
}

export default function ProjectImageGallery({ images, title }: ProjectImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(() => prefersReducedMotion());
  const [isHovered, setIsHovered] = useState(false);

  const activeImage = images[activeIndex];
  const shouldPause = isPaused || isHovered;

  const goTo = (index: number) => {
    setActiveIndex((index + images.length) % images.length);
  };

  useEffect(() => {
    if (shouldPause || images.length < 2) return;

    const timer = window.setTimeout(() => {
      setActiveIndex((current) => (current + 1) % images.length);
    }, 5200);

    return () => window.clearTimeout(timer);
  }, [activeIndex, images.length, shouldPause]);

  if (!activeImage) return null;

  return (
    <div
      className="project-gallery"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="project-gallery__frame" aria-live="polite" aria-atomic="true">
        <a
          className="project-gallery__slide-link"
          href={asset(activeImage.src)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open full-size screenshot: ${activeImage.caption}`}
        >
          <img
            className="project-gallery__image"
            src={asset(activeImage.src)}
            alt={activeImage.alt}
            loading={activeIndex === 0 ? 'eager' : 'lazy'}
            decoding="async"
          />
          <span className="project-gallery__open-hint">
            <ExternalLink size={14} aria-hidden="true" /> View full image
          </span>
        </a>

        {images.length > 1 && (
          <>
            <button
              className="project-gallery__nav project-gallery__nav--previous"
              type="button"
              onClick={() => goTo(activeIndex - 1)}
              aria-label="Previous screenshot"
            >
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
            <button
              className="project-gallery__nav project-gallery__nav--next"
              type="button"
              onClick={() => goTo(activeIndex + 1)}
              aria-label="Next screenshot"
            >
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </>
        )}

        <span className="project-gallery__count">
          {String(activeIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
        </span>
      </div>

      <div className="project-gallery__footer">
        <div className="project-gallery__caption">
          <span>{title} · Screenshot {activeIndex + 1}</span>
          <p>{activeImage.caption}</p>
        </div>

        <div className="project-gallery__controls">
          {images.length > 1 && (
            <div className="project-gallery__dots" aria-label="Choose a screenshot">
              {images.map((image, index) => (
                <button
                  key={image.src}
                  className={`project-gallery__dot ${index === activeIndex ? 'is-active' : ''}`}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`Show screenshot ${index + 1}: ${image.caption}`}
                  aria-current={index === activeIndex ? 'true' : undefined}
                />
              ))}
            </div>
          )}

          <button
            className="project-gallery__play"
            type="button"
            onClick={() => setIsPaused((paused) => !paused)}
            aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
            title={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
          >
            {isPaused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
