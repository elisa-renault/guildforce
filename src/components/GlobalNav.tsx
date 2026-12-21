import { ChevronDown, Crown, LogOut, Undo2, User } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';


import { CosmicButton } from '@/components/CosmicButton';
import { DiscordIcon } from '@/components/DiscordIcon';
import { PageContainer } from '@/components/layout/PageContainer';
import { GuildSwitcher } from '@/components/navigation/GuildSwitcher';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { demoGuildSession, isDemoPath } from '@/demo/demoSession';
import { CommandPaletteTrigger } from '@/features/command-palette';
import { useIsAdmin } from '@/hooks/useAdmin';
import { interpolateMessage } from '@/i18n/format';
import { resolveSemanticMessage } from '@/i18n/semantic';
import { navItemClass } from '@/lib/nav-styles';
import { getRouteMeta } from '@/routes';

const DISCORD_INVITE_URL = 'https://discord.gg/b3AZKC8qHd';

const menuCopyByLanguage: Partial<Record<ReturnType<typeof useLanguage>['language'], { account: string; adminTools: string }>> = {
  fr: {
    account: 'Compte',
    adminTools: 'Administration',
  },
  'zh-TW': {
    account: '帳號',
    adminTools: '管理工具',
  },
};

const getMenuCopy = (language: ReturnType<typeof useLanguage>['language']) => menuCopyByLanguage[language] ?? {
  account: 'Account',
  adminTools: 'Admin tools',
};

export const GlobalNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, language } = useLanguage();
  const { user, profile, signOut, isImpersonating, impersonationTarget, restoreAdminSession } = useAuth();
  const { isAdmin } = useIsAdmin();
  const headerRef = useRef<HTMLElement | null>(null);
  const routeMeta = getRouteMeta(location.pathname);
  const hideGlobalNav = routeMeta?.hideGlobalNav;
  const sm = (key: Parameters<typeof resolveSemanticMessage>[0]['key']) =>
    resolveSemanticMessage({ key, language, translations: t });
  const menuCopy = getMenuCopy(language);
  const isDemoRoute = isDemoPath(location.pathname);
  const showDemoUser = isDemoRoute && !user;
  const showAuthenticatedChrome = Boolean(user || isDemoRoute);

  useLayoutEffect(() => {
    if (hideGlobalNav) {
      document.documentElement.style.setProperty('--global-nav-extra-offset', '0px');
      return;
    }

    const headerEl = headerRef.current;
    if (!headerEl) return;

    const baseNavHeight = 56;
    const updateOffset = () => {
      const measuredHeight = Math.ceil(headerEl.getBoundingClientRect().height);
      const extraOffset = Math.max(measuredHeight - baseNavHeight, 0);
      document.documentElement.style.setProperty('--global-nav-extra-offset', `${extraOffset}px`);
    };

    updateOffset();

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updateOffset)
      : null;

    resizeObserver?.observe(headerEl);
    window.addEventListener('resize', updateOffset);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateOffset);
      document.documentElement.style.setProperty('--global-nav-extra-offset', '0px');
    };
  }, [hideGlobalNav, isImpersonating, impersonationTarget?.username]);

  if (hideGlobalNav) return null;

  const handleRestoreAdmin = async () => {
    try {
      const restorePath = await restoreAdminSession('/admin?section=users');
      navigate(restorePath);
    } catch {
      toast.error(sm('globalnav.impersonation.restore_error'));
    }
  };

  const handleSignOut = () => {
    if (showDemoUser) {
      navigate('/auth');
      return;
    }

    void signOut();
  };

  const account = showDemoUser ? demoGuildSession.user : profile;
  const userBattletag = account?.battletag;
  const userLabel = account?.username || userBattletag || t.profile.title;

  return (
    <header ref={headerRef} data-global-nav className="fixed top-0 left-0 right-0 z-50 glass-header" role="banner">
      {isImpersonating && (
        <div className="border-b border-status-warning/30 bg-status-warning/10">
          <PageContainer className="flex min-h-11 items-center justify-between gap-3 py-2" width="app">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-status-warning">
                {sm('globalnav.impersonation.badge')}
              </p>
              <p className="truncate text-sm text-foreground">
                {interpolateMessage(sm('globalnav.impersonation.banner'), {
                  username: impersonationTarget?.username || 'user',
                })}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 border-status-warning/40 bg-background/70"
              onClick={handleRestoreAdmin}
            >
              <Undo2 className="mr-1.5 h-4 w-4" />
              {sm('globalnav.impersonation.return_to_admin')}
            </Button>
          </PageContainer>
        </div>
      )}

      <PageContainer className="relative flex h-14 items-center gap-3 md:gap-5" width="app">
        <div className="flex shrink-0 items-center gap-2.5 lg:mr-1">
          <button
            onClick={() => navigate('/')}
            className="group inline-flex shrink-0 items-center gap-2 rounded px-1 font-display text-base text-foreground/90 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label={sm('globalnav.home.aria_label')}
          >
            <img
              src="/logos/logo-white.svg"
              alt=""
              className="h-5 w-5 opacity-90 transition-opacity group-hover:opacity-100"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Guildforce</span>
          </button>
          <span className="hidden rounded border border-primary/35 bg-primary/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-foreground sm:inline-flex">
            Alpha
          </span>
        </div>

        {showAuthenticatedChrome ? (
          <>
          <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-4 lg:gap-6">
            <div className="flex min-w-0 items-center gap-2 md:gap-3">
              {showDemoUser ? (
                <button
                  type="button"
                  onClick={() => navigate('/demo')}
                  className={navItemClass({
                    hover: 'accent',
                    className: 'h-9 max-w-[196px] justify-between bg-background/35 px-3 sm:max-w-[280px] lg:max-w-[340px]',
                  })}
                >
                  <span className="min-w-0 truncate text-sm font-medium">{demoGuildSession.guild.name}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                </button>
              ) : (
                <GuildSwitcher className="max-w-[196px] sm:max-w-[280px] lg:max-w-[340px]" />
              )}
            </div>
          </div>
          <div className="pointer-events-none absolute left-1/2 top-1/2 hidden w-[min(400px,32vw)] -translate-x-1/2 -translate-y-1/2 lg:flex">
            <CommandPaletteTrigger className="pointer-events-auto max-w-none" />
          </div>
          </>
        ) : (
          <div className="flex-1" />
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1.5" role="group" aria-label={sm('globalnav.auth.aria_label')}>
          {showAuthenticatedChrome ? (
            <>
              <CommandPaletteTrigger variant="icon" className="lg:hidden" />
              <a
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={navItemClass({
                  hover: 'accent',
                  className: 'h-8 bg-transparent px-2.5',
                })}
                aria-label={t.common.joinDiscord}
              >
                <DiscordIcon className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">{t.common.joinDiscord}</span>
              </a>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={navItemClass({
                      hover: 'accent',
                      className: 'h-8 max-w-[180px] bg-transparent px-2.5',
                    })}
                    aria-label={menuCopy.account}
                  >
                    <User className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <span className="hidden min-w-0 truncate sm:inline">{userLabel}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 border-border/50 bg-background/95 backdrop-blur-xl">
                  <DropdownMenuLabel className="min-w-0">
                    <span className="block truncate text-sm">{userLabel}</span>
                    {(userBattletag) ? (
                      <span className="block truncate text-xs font-normal text-muted-foreground">
                        {userBattletag}
                      </span>
                    ) : null}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/profile')}>
                    <User className="mr-2 h-4 w-4" strokeWidth={1.5} />
                    {t.profile.title}
                  </DropdownMenuItem>
                  {isAdmin ? (
                    <DropdownMenuItem onClick={() => navigate('/admin')}>
                      <Crown className="mr-2 h-4 w-4" strokeWidth={1.5} />
                      {menuCopy.adminTools}
                    </DropdownMenuItem>
                  ) : null}
                  {isImpersonating ? (
                    <DropdownMenuItem onClick={handleRestoreAdmin}>
                      <Undo2 className="mr-2 h-4 w-4" strokeWidth={1.5} />
                      {sm('globalnav.impersonation.return_to_admin')}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut}>
                    <LogOut className="mr-2 h-4 w-4" strokeWidth={1.5} />
                    {t.common.logout}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <CosmicButton onClick={() => navigate('/auth')} size="sm">
              {t.common.login}
            </CosmicButton>
          )}
        </div>
      </PageContainer>
    </header>
  );
};
