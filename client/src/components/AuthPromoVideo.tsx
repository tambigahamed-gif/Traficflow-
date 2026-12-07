import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function readReducedMotionPreference() {
  return typeof window !== "undefined" && window.matchMedia(reducedMotionQuery).matches;
}

export default function AuthPromoVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(readReducedMotionPreference);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(reducedMotionQuery);
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener?.("change", updatePreference);
    return () => mediaQuery.removeEventListener?.("change", updatePreference);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) videoRef.current?.pause();
  }, [prefersReducedMotion]);

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setIsPlaying(false));
    else video.pause();
  }

  return (
    <figure className="auth-promo-figure">
      <video
        id="auth-promo-video"
        ref={videoRef}
        className="auth-promo-video"
        autoPlay={!prefersReducedMotion}
        muted
        loop
        playsInline
        controls
        preload="metadata"
        poster="/videos/trafficflow-auth-promo-poster.jpg"
        aria-label="Présentation vidéo de TrafficFlow"
        aria-describedby="auth-promo-transcript"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      >
        <source src="/videos/trafficflow-auth-promo.mp4" type="video/mp4" />
        Votre navigateur ne peut pas lire cette présentation vidéo.
      </video>
      <div className="auth-promo-control-row">
        <button
          className="auth-promo-toggle"
          type="button"
          aria-controls="auth-promo-video"
          aria-label={isPlaying ? "Mettre en pause la présentation" : "Lire la présentation"}
          aria-pressed={isPlaying}
          onClick={togglePlayback}
        >
          {isPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          <span>{isPlaying ? "Pause" : "Lire la vidéo"}</span>
        </button>
        <span>Muette · 12 secondes</span>
      </div>
      <figcaption id="auth-promo-transcript" className="auth-promo-transcript">
        Présentation en quatre temps : comptes sociaux regroupés dans un Workspace; préparation et planification des contenus; création d’une Link Page avec ses liens; vue d’ensemble TrafficFlow réunissant les comptes, les contenus et les Link Pages. La vidéo est muette et ses textes sont intégrés à l’image.
      </figcaption>
    </figure>
  );
}
