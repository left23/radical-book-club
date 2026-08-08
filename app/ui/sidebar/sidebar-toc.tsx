import type { AuthorWithCount } from '@/app/lib/definitions';

const GROUPS: Array<{ label: string; min: string; max: string }> = [
  { label: 'A-D', min: 'A', max: 'D' },
  { label: 'E-H', min: 'E', max: 'H' },
  { label: 'I-L', min: 'I', max: 'L' },
  { label: 'M-P', min: 'M', max: 'P' },
  { label: 'Q-T', min: 'Q', max: 'T' },
  { label: 'U-Z', min: 'U', max: 'Z' },
];

export type AuthorGroup = 'ALL' | (typeof GROUPS)[number]['label'];

type SidebarTocProps = {
  authors: AuthorWithCount[];
  heading: string;
  activeGroup: AuthorGroup;
  onSelectGroup: (group: AuthorGroup) => void;
};

function groupAuthorsByRange(authors: AuthorWithCount[]) {
  return GROUPS
    .map((group) => {
      const items = authors.filter((author) => {
        const first = author.name?.trim()?.charAt(0)?.toUpperCase() || '';
        if (!first || first < 'A' || first > 'Z') return false;
        return first >= group.min && first <= group.max;
      });

      return {
        ...group,
        items,
      };
    })
    .filter((group) => group.items.length > 0);
}

export function SidebarToc({ authors, heading, activeGroup, onSelectGroup }: SidebarTocProps) {
  const groupedAuthors = groupAuthorsByRange(authors);

  const counts = groupedAuthors.reduce<Record<string, number>>((acc, group) => {
    acc[group.label] = group.items.length;
    return acc;
  }, {});

  const totalAuthors = authors.length;

  if (groupedAuthors.length === 0) return null;

  return (
    <aside
      className="mb-4 lg:absolute lg:left-[calc(100%+3px)] lg:mb-0 lg:z-20"
      aria-label={`${heading} author index`}
    >
      <ul className="flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap">
        <li>
          <button
            type="button"
            onClick={() => onSelectGroup('ALL')}
            aria-pressed={activeGroup === 'ALL'}
            className={`rounded-r-md border border-border px-3 py-2 text-left text-xs font-semibold tracking-wide shadow-sm transition-all lg:w-20 lg:rounded-r-md lg:border-l-0 ${
              activeGroup === 'ALL'
                ? 'bg-primary text-primary-foreground lg:translate-x-1'
                : 'bg-surface-muted text-foreground hover:bg-surface lg:hover:translate-x-1'
            }`}
          >
            <span>All</span>
            <span className={`ml-2 ${activeGroup === 'ALL' ? 'text-primary-foreground/85' : 'text-muted'}`}>
              {totalAuthors}
            </span>
          </button>
        </li>
        {GROUPS.map((group) => (
          <li key={group.label}>
            <button
              type="button"
              onClick={() => onSelectGroup(group.label)}
              aria-pressed={activeGroup === group.label}
              className={`rounded-r-md border border-border px-3 py-2 text-left text-xs font-semibold tracking-wide shadow-sm transition-all lg:w-20 lg:rounded-r-md lg:border-l-0 ${
                activeGroup === group.label
                  ? 'bg-primary text-primary-foreground lg:translate-x-1'
                  : 'bg-surface-muted text-foreground hover:bg-surface lg:hover:translate-x-1'
              }`}
            >
              <span>{group.label}</span>
              <span className={`ml-2 ${activeGroup === group.label ? 'text-primary-foreground/85' : 'text-muted'}`}>
                {counts[group.label] || 0}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
