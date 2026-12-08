import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      className={`relative inline-flex items-center h-8 w-15 rounded-full p-1 transition-all duration-300 focus:outline-none cursor-pointer border ${
        isDark
          ? 'bg-[#180a0c] border-red-500/40 shadow-[0_0_12px_rgba(225,29,72,0.35)]'
          : 'bg-slate-100/90 border-slate-300/80 shadow-inner'
      } ${className}`}
    >
      <span className="sr-only">Toggle theme</span>
      {/* Background Icons */}
      <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] pointer-events-none select-none">
        <Sun
          size={12}
          className={`transition-opacity duration-200 ${
            isDark ? 'opacity-20 text-slate-500' : 'opacity-100 text-amber-500'
          }`}
        />
        <Moon
          size={11}
          className={`transition-opacity duration-200 ${
            isDark ? 'opacity-100 text-rose-400' : 'opacity-20 text-slate-400'
          }`}
        />
      </div>

      {/* Animated Sliding Thumb */}
      <span
        className={`relative z-10 flex h-6 w-6 transform items-center justify-center rounded-full transition-all duration-300 ${
          isDark
            ? 'translate-x-7 bg-gradient-to-tr from-rose-600 to-red-500 text-white shadow-[0_2px_8px_rgba(225,29,72,0.6)]'
            : 'translate-x-0 bg-white text-amber-500 shadow-md'
        }`}
      >
        {isDark ? (
          <Moon size={12} className="stroke-[2.5]" />
        ) : (
          <Sun size={12} className="stroke-[2.5]" />
        )}
      </span>
    </button>
  );
};
