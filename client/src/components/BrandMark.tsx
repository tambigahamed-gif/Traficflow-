type BrandMarkProps = {
  large?: boolean;
  wordmark?: boolean;
};

export default function BrandMark({ large = false, wordmark = false }: BrandMarkProps) {
  const mark = (
    <span className={`brand-mark ${large ? "large" : ""}`} aria-hidden="true">
      <img src="/brand/trafficflow-logo-mark.png" alt="" />
    </span>
  );

  if (wordmark) {
    return (
      <span className={`brand-lockup ${large ? "large" : ""}`} aria-label="TrafficFlow">
        {mark}
        <span className="brand-word">Traffic<span>Flow</span></span>
      </span>
    );
  }

  return <span aria-label="TrafficFlow">{mark}</span>;
}
