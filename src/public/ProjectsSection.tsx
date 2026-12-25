import { ArrowUpRight } from 'lucide-react';
import { OrangeAdaptiveColumns, OrangeTag } from 'orange-ui-web';
import { PROJECTS } from '../data/projects.js';

export function ProjectsSection() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[20px] font-bold text-[var(--orange-text-primary)]">项目</h1>

      <OrangeAdaptiveColumns
        compactColumns={1}
        foldColumns={2}
        desktopColumns={3}
        ultrawideColumns={3}
        gap={12}
        alignToHinge
      >
        {PROJECTS.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="orange-press-card group flex h-full min-w-0 flex-col justify-between gap-3 rounded-[var(--orange-radius-card)] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] p-4 transition-colors hover:bg-[var(--orange-card-hover)]/35"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold text-[var(--orange-text-primary)]">
                    {item.name}
                  </h2>
                  <span className="like-mono text-[11px] text-[var(--orange-text-tertiary)]">
                    {item.domain}
                  </span>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[var(--orange-text-tertiary)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--orange-primary)]"
                  aria-hidden="true"
                />
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--orange-text-secondary)]">
                {item.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <OrangeTag tone="primary" size="sm">
                {item.category}
              </OrangeTag>
              {item.tags?.map((tag) => (
                <OrangeTag key={tag} tone="neutral" size="sm">
                  {tag}
                </OrangeTag>
              ))}
            </div>
          </a>
        ))}
      </OrangeAdaptiveColumns>
    </div>
  );
}
