import { useMemo, useState } from 'react';
import { ArrowUpRight, Mail, MessageCircle } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeButton,
  OrangeCard,
  OrangeChip,
  OrangeTag,
} from 'orange-ui-web';
import { PROJECT_CATEGORIES, PROJECTS } from '../data/projects.js';
import type { ProjectCategory } from '../types/like.js';

interface ProjectsSectionProps {
  onOpenWechat: () => void;
}

export function ProjectsSection({ onOpenWechat }: ProjectsSectionProps) {
  const [category, setCategory] = useState<'全部' | ProjectCategory>('全部');

  const visibleProjects = useMemo(
    () => (category === '全部' ? PROJECTS : PROJECTS.filter((p) => p.category === category)),
    [category],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[20px] font-bold text-[var(--orange-text-primary)]">开源与项目</h1>
        <span className="like-num text-[13px] text-[var(--orange-text-secondary)]">
          {visibleProjects.length} 项免费公开
        </span>
      </div>

      {/* 可换行胶囊分类组，在 390px 外屏全部完整可见零裁切 */}
      <div role="tablist" aria-label="项目分类" className="flex flex-wrap gap-2">
        {PROJECT_CATEGORIES.map((cat) => (
          <OrangeChip
            key={cat}
            label={cat}
            selected={category === cat}
            variant="solid"
            size="sm"
            role="tab"
            aria-selected={category === cat}
            onClick={() => setCategory(cat)}
          />
        ))}
      </div>

      {/* 10 项采用 2 列满格布局（5 行 × 2 列），零孤卡且卡片舒展 */}
      <OrangeAdaptiveColumns
        compactColumns={1}
        foldColumns={2}
        desktopColumns={2}
        ultrawideColumns={2}
        gap={12}
        alignToHinge
      >
        {visibleProjects.map((item) => (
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

      {/* 精简公益线索联系卡 */}
      <OrangeCard className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold text-[var(--orange-text-primary)]">
            公益线索与联系
          </div>
          <p className="mt-0.5 text-[12px] text-[var(--orange-text-secondary)]">
            捐赠仅面向国内公益项目
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="mailto:brhiza@qq.com"
            className="orange-press-button inline-flex h-[var(--orange-control-h-sm)] items-center gap-1.5 rounded-[11px] bg-[var(--orange-button-gray-fill)] px-3 text-[13px] font-medium text-[var(--orange-button-gray-text)] hover:bg-[var(--orange-button-gray-hover)]"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            brhiza@qq.com
          </a>
          <OrangeButton size="sm" variant="secondary" onClick={onOpenWechat} className="gap-1.5">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            添加微信
          </OrangeButton>
        </div>
      </OrangeCard>
    </div>
  );
}
