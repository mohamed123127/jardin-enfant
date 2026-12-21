import { HeartOutline } from "./Ornaments";

export function SectionHeading({
  title,
  eyebrow,
  className = "",
}: {
  title: string;
  eyebrow?: string;
  className?: string;
}) {
  return (
    <div className={`text-center ${className}`}>
      {eyebrow && (
        <p className="mb-2 flex items-center justify-center gap-3 text-[11px] font-bold uppercase tracking-[0.28em] text-eid-green">
          <span className="h-px w-6 bg-eid-green/60" />
          {eyebrow}
          <span className="h-px w-6 bg-eid-green/60" />
        </p>
      )}
      <h2 className="font-display text-[26px] font-extrabold leading-tight text-eid-green md:text-[34px]">
        {title}
        <HeartOutline className="ms-2 inline-block h-5 w-5 -translate-y-1 text-eid-gold md:h-6 md:w-6" />
      </h2>
    </div>
  );
}
