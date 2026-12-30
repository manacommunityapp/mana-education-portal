import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { NavIcon, isNavGroupOpen, type AppShellNavGroup, type AppShellNavItem } from '@manacommunityapp/ui-kit';
import {
  BuildingIcon,
  ChevronIcon,
  CloseIcon,
  GraduationCapIcon,
  LockIcon,
  MenuIcon,
  SearchIcon,
  ShieldCheckIcon,
  SidebarToggleIcon,
  StatusPill,
} from './EduIcons';
import { textOf } from '../lib/edu';

export interface EducationNavItem extends AppShellNavItem {
  disabledReason?: string;
  accentTone?: 'warning' | 'success';
}

export interface EducationNavGroup extends Omit<AppShellNavGroup, 'items'> {
  items: readonly EducationNavItem[];
}

export interface EducationShellProps {
  navGroups: readonly EducationNavGroup[];
  activeItemId: string;
  onNavigate: (item: EducationNavItem) => void;
  institutions: readonly EduRecord[];
  selectedInstitutionId: number | null;
  onSelectInstitution?: (id: number) => void;
  canSwitchInstitution?: boolean;
  planBadge?: ReactNode;
  mobilePlanBadge?: ReactNode;
  userMenu: ReactNode;
  children: ReactNode;
}

function itemLabelText(label: ReactNode): string {
  if (typeof label === 'string' || typeof label === 'number') return String(label);
  return '';
}

function institutionDisplayName(row: EduRecord): string {
  return textOf(row, 'name', 'title', 'code');
}

/**
 * Stitch-aligned multi-role Education ERP application shell:
 * - Persistent 220px (72px collapsed) deep indigo-violet gradient sidebar on desktop
 * - 240px slide-over drawer on mobile
 * - Sticky 56px (48px mobile) top context bar with human-readable institution switcher,
 *   verified status indicator, module/plan status pill, and user profile menu.
 */
export function EducationShell({
  navGroups,
  activeItemId,
  onNavigate,
  institutions,
  selectedInstitutionId,
  onSelectInstitution,
  canSwitchInstitution = true,
  planBadge,
  mobilePlanBadge,
  userMenu,
  children,
}: EducationShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({});

  const totalItems = useMemo(
    () => navGroups.reduce((sum, group) => sum + group.items.length, 0),
    [navGroups],
  );
  const filterEnabled = totalItems > 6;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const query = filterText.trim().toLowerCase();
  const visibleGroups = useMemo(() => {
    if (!query) return navGroups;
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          const text = itemLabelText(item.label).toLowerCase();
          return !text || text.includes(query);
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [navGroups, query]);

  const selectedInstitution = useMemo(
    () => institutions.find((inst) => Number(inst.id) === selectedInstitutionId) ?? null,
    [institutions, selectedInstitutionId],
  );
  const instStatus = String(selectedInstitution?.status ?? '').toUpperCase();
  const isVerified = instStatus === 'VERIFIED' || instStatus === 'ACTIVE';

  const toggleGroup = (groupId: string, currentlyOpen: boolean) => {
    setGroupOverrides((prev) => ({ ...prev, [groupId]: !currentlyOpen }));
  };

  const renderBrandHeader = (isMobileDrawer: boolean) => {
    const compact = !isMobileDrawer && collapsed;
    return (
      <div
        className={`flex shrink-0 items-center border-b border-white/10 ${
          isMobileDrawer ? 'h-12 justify-between px-4' : compact ? 'h-14 justify-center px-2' : 'h-14 justify-between gap-2.5 px-4'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#004AC6] text-white shadow-xs">
            <GraduationCapIcon className="h-[18px] w-[18px]" />
          </div>
          {!compact ? (
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-bold leading-tight text-white">Mana Education</p>
              <p className="truncate text-[11px] font-medium leading-tight text-[#B4C5FF]">Portal ERP</p>
            </div>
          ) : null}
        </div>
        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#EEF0FF] transition-colors duration-150 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4C5FF]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    );
  };

  const renderFilter = (isMobileDrawer: boolean) => {
    if (!filterEnabled || (!isMobileDrawer && collapsed)) return null;
    return (
      <div className="px-2.5 pt-3">
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#B4C5FF]/75">
            <SearchIcon className="h-3.5 w-3.5" />
          </span>
          <input
            type="search"
            value={filterText}
            onChange={(event) => setFilterText(event.target.value)}
            placeholder="Filter workspaces…"
            aria-label="Filter navigation menu"
            className="h-8 w-full rounded-lg border border-white/15 bg-white/10 pl-8 pr-7 text-xs text-white placeholder:text-[#B4C5FF]/75 outline-none transition-colors duration-150 focus:border-white/40 focus:bg-white/15"
          />
          {filterText ? (
            <button
              type="button"
              onClick={() => setFilterText('')}
              aria-label="Clear menu filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#B4C5FF] hover:text-white"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  const renderNav = (isMobileDrawer: boolean) => {
    const compact = !isMobileDrawer && collapsed;
    return (
      <nav
        aria-label="Primary navigation"
        className={`hide-scrollbar flex flex-1 flex-col gap-3 overflow-y-auto py-3 ${compact ? 'px-2' : 'px-2.5'}`}
      >
        {visibleGroups.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs">
            <p className="text-[#B4C5FF]">No workspaces match &ldquo;{filterText}&rdquo;</p>
            <button
              type="button"
              onClick={() => setFilterText('')}
              className="mt-2 font-semibold text-[#00D09C] underline"
            >
              Clear filter
            </button>
          </div>
        ) : (
          visibleGroups.map((group, groupIndex) => {
            const hasActive = group.items.some((item) => item.id === activeItemId);
            const isOpen = isNavGroupOpen({
              compact,
              hasQuery: Boolean(query),
              hasActive,
              defaultOpen: group.defaultOpen,
              override: groupOverrides[group.id],
            });

            return (
              <div
                key={group.id}
                className={`flex flex-col gap-1 ${groupIndex > 0 ? 'border-t border-white/10 pt-3' : ''}`}
              >
                {group.title && !compact ? (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(group.id, isOpen)}
                    className="flex w-full items-center justify-between rounded px-2.5 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-[#B4C5FF] transition-colors duration-150 hover:bg-white/5 hover:text-white"
                  >
                    <span className="truncate">{group.title}</span>
                    <ChevronIcon open={isOpen} />
                  </button>
                ) : null}

                {isOpen ? (
                  <ul className="flex flex-col gap-1">
                    {group.items.map((item) => {
                      const active = item.id === activeItemId;
                      const labelText = itemLabelText(item.label);
                      const disabled = Boolean(item.disabled);
                      const lockedTip = disabled ? item.disabledReason || 'Disabled for this institution or plan' : undefined;

                      const iconColorClass = active
                        ? 'text-[#006247]'
                        : disabled
                          ? 'text-[#B4C5FF]/70'
                          : item.accentTone === 'warning'
                            ? 'text-[#FEA619]'
                            : item.accentTone === 'success'
                              ? 'text-[#00D09C]'
                              : 'text-[#B4C5FF]';

                      const rowClasses = [
                        'flex w-full items-center rounded-lg text-xs font-medium transition-colors duration-150',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4C5FF]',
                        compact ? 'h-9 justify-center px-0' : 'min-h-8 justify-between gap-2 px-2.5 py-1.5',
                        disabled
                          ? 'cursor-not-allowed bg-white/5 text-[#B4C5FF]/80'
                          : active
                            ? 'bg-[#E6FAF5] font-semibold text-[#00513B] shadow-xs'
                            : 'text-[#EEF0FF]/90 hover:bg-white/10 hover:text-white',
                      ].join(' ');

                      const resolvedIcon = item.icon ?? <NavIcon itemId={item.id} className="h-[17px] w-[17px]" />;

                      const inner = compact ? (
                        <span className={`flex h-4 w-4 items-center justify-center ${iconColorClass}`} aria-hidden="true">
                          {resolvedIcon}
                        </span>
                      ) : (
                        <>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center ${iconColorClass}`} aria-hidden="true">
                              {resolvedIcon}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          {disabled ? (
                            <span className="shrink-0 text-[#B4C5FF]/80" title={lockedTip} aria-label={lockedTip}>
                              <LockIcon className="h-3.5 w-3.5" />
                            </span>
                          ) : item.badge ? (
                            <span className="shrink-0">{item.badge}</span>
                          ) : null}
                        </>
                      );

                      return (
                        <li key={item.id}>
                          {disabled ? (
                            <div
                              role="link"
                              aria-disabled="true"
                              title={compact ? `${labelText} — ${lockedTip}` : lockedTip}
                              className={rowClasses}
                            >
                              {inner}
                            </div>
                          ) : item.href ? (
                            <a
                              href={item.href}
                              title={compact && labelText ? labelText : undefined}
                              aria-label={compact && labelText ? labelText : undefined}
                              aria-current={active ? 'page' : undefined}
                              className={rowClasses}
                              onClick={(event) => {
                                event.preventDefault();
                                onNavigate(item);
                                setMobileOpen(false);
                              }}
                            >
                              {inner}
                            </a>
                          ) : (
                            <button
                              type="button"
                              title={compact && labelText ? labelText : undefined}
                              aria-label={compact && labelText ? labelText : undefined}
                              className={rowClasses}
                              onClick={() => {
                                onNavigate(item);
                                setMobileOpen(false);
                              }}
                            >
                              {inner}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })
        )}
      </nav>
    );
  };

  return (
    <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Persistent Left Sidebar (Desktop) */}
      <aside
        aria-label="Portal sidebar"
        className={`hidden shrink-0 flex-col bg-gradient-to-b from-[#1E1B4B] via-[#312E81] to-[#4C1D95] text-[#EEF0FF] transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-hidden ${
          collapsed ? 'w-[72px]' : 'w-[220px]'
        }`}
      >
        {renderBrandHeader(false)}
        {renderFilter(false)}
        {renderNav(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <aside className="relative flex h-full w-[240px] max-w-[85vw] flex-col bg-gradient-to-b from-[#1E1B4B] via-[#312E81] to-[#4C1D95] text-[#EEF0FF] shadow-xl">
            {renderBrandHeader(true)}
            {renderFilter(true)}
            {renderNav(true)}
          </aside>
          <div className="flex-1 bg-[#0D0D2B]/50 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
        </div>
      ) : null}

      {/* Main Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Context Bar */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--card)] px-3 sm:h-14 sm:gap-4 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] transition-colors duration-150 hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] lg:hidden"
            >
              <MenuIcon className="h-[18px] w-[18px]" />
            </button>

            {/* Desktop Sidebar Collapse Toggle */}
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] transition-colors duration-150 hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] lg:inline-flex"
            >
              <SidebarToggleIcon collapsed={collapsed} className="h-[18px] w-[18px]" />
            </button>

            {/* Mobile Brand Lockup */}
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#004AC6] text-white sm:hidden">
                <GraduationCapIcon className="h-4 w-4" />
              </div>
              <span className="truncate font-heading text-sm font-bold text-[var(--foreground)] sm:hidden">
                Mana Education
              </span>
            </div>

            {/* Desktop / Tablet Institution Switcher */}
            {institutions.length > 0 ? (
              <div className="hidden min-w-0 max-w-md flex-1 items-center gap-2 sm:flex">
                <label htmlFor="header-institution-switcher" className="sr-only">
                  Selected institution
                </label>
                <div className="relative flex min-w-0 flex-1 items-center">
                  <span className="pointer-events-none absolute left-3 text-[var(--primary)]">
                    <BuildingIcon className="h-4 w-4" />
                  </span>
                  <select
                    id="header-institution-switcher"
                    aria-label="Selected institution"
                    disabled={!canSwitchInstitution || !onSelectInstitution || institutions.length <= 1}
                    value={selectedInstitutionId ?? ''}
                    onChange={(event) => {
                      const nextId = Number(event.target.value);
                      if (nextId && onSelectInstitution) onSelectInstitution(nextId);
                    }}
                    className="min-h-9 w-full truncate rounded-lg border border-[var(--border)] bg-[var(--edu-surface-low)] py-1 pl-9 pr-8 text-xs font-semibold text-[var(--foreground)] transition-colors duration-150 focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] disabled:cursor-default disabled:opacity-90"
                  >
                    {institutions.map((inst) => (
                      <option key={String(inst.id)} value={Number(inst.id)}>
                        {institutionDisplayName(inst)}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedInstitution ? (
                  <span className="hidden xl:inline-flex">
                    <StatusPill tone={isVerified ? 'success' : 'warning'}>
                      {isVerified ? 'Verified' : instStatus ? instStatus.replaceAll('_', ' ') : 'Pending'}
                    </StatusPill>
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {planBadge ? <div className="hidden sm:flex">{planBadge}</div> : null}
            {mobilePlanBadge ? <div className="flex sm:hidden">{mobilePlanBadge}</div> : null}
            {userMenu}
          </div>
        </header>

        {/* Main Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-3 pb-10 pt-3 sm:px-4 lg:px-6 safe-area-bottom">
          {children}
        </main>
      </div>
    </div>
  );
}
