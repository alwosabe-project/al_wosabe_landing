import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "start",
}: {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "start" | "center";
}) {
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center")}>
      <span
        className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-outline bg-surface py-1.5 ps-2.5 pe-3.5 text-xs font-bold uppercase tracking-[0.2em] text-content-muted shadow-[var(--shadow-elev-1)]"
      >
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand" />
        {eyebrow}
      </span>

      <h2
        className="font-display text-[1.75rem] font-bold leading-[1.15] tracking-tight text-content sm:text-4xl lg:text-[2.75rem]"
      >
        {title}
      </h2>

      <div
        className={cn(
          "mt-5 h-[3px] w-14 rounded-full bg-[image:var(--grad-brand)]",
          align === "center" && "mx-auto",
        )}
      />

      {description ? (
        <p
          className="mt-6 text-base leading-[1.85] text-content-muted sm:text-lg"
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
