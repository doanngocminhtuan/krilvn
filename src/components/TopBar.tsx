import { ScreenMode } from '../types';

interface TopBarProps {
  screen: ScreenMode;
  onNavigate: (target: ScreenMode) => void;
  onStartDaily: () => void;
  hasCompletedToday: boolean;
  isPlaying: boolean;
}

export function TopBar({
  screen,
  onNavigate,
  onStartDaily,
  hasCompletedToday,
  isPlaying,
}: TopBarProps) {
  const navItems: Array<{ id: ScreenMode; label: string }> = [
    { id: 'TITLE_MENU', label: 'Hôm nay' },
    { id: 'CUSTOM_SETUP', label: 'Tự do' },
    { id: 'ARCHIVE', label: 'Kho lưu trữ' },
    { id: 'HOW_TO_PLAY', label: 'Cách chơi' },
  ];

  const primaryLabel = isPlaying
    ? 'Về trang chính'
    : hasCompletedToday
      ? 'Xem kết quả'
      : 'Bắt đầu lặn';

  return (
    <header className="w-full border-b border-sky-200/10 bg-[#081829]/70 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('TITLE_MENU')}
          className="font-display text-xl font-bold tracking-tight text-white hover:text-[#ff8370] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f05a46] rounded-md"
        >
          Vực Sâu
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          {navItems.map((item) => {
            const active =
              screen === item.id ||
              (item.id === 'TITLE_MENU' &&
                (screen === 'PLAYING' ||
                  screen === 'EVALUATING' ||
                  screen === 'ROUND_SUMMARY' ||
                  screen === 'GAME_OVER'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f05a46] rounded ${
                  active ? 'text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#f05a46]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => (isPlaying ? onNavigate('TITLE_MENU') : onStartDaily())}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f05a46] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081829] ${
              isPlaying
                ? 'bg-slate-800/90 text-slate-100 border border-sky-200/20 hover:bg-slate-700'
                : 'bg-[#f05a46] text-white hover:bg-[#ff6e5a]'
            }`}
          >
            {primaryLabel}
          </button>
        </div>
      </div>

      {/* Mobile compact nav row only when not actively playing */}
      {!isPlaying && (
        <nav
          aria-label="Điều hướng di động"
          className="flex md:hidden items-center justify-around border-t border-sky-200/10 px-2 h-11 text-xs font-medium text-slate-300"
        >
          {navItems.map((item) => {
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`px-2 py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-white font-semibold underline underline-offset-4 decoration-[#f05a46] decoration-2' : 'text-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
