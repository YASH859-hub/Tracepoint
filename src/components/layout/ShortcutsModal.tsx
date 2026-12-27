import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useTracepointStore } from '../../store/useTracepointStore';

const SHORTCUTS = [
  ['Ctrl+K / Cmd+K', 'Open command palette & global search'],
  ['1', 'Go to Command Center'],
  ['2', 'Go to Event Stream'],
  ['3', 'Go to Attack Paths'],
  ['4', 'Go to Defensive Simulator'],
  ['[', 'Toggle sidebar collapse'],
  ['Space', 'Play / pause Attack Paths replay'],
  ['?', 'Open or close keyboard shortcuts'],
  ['Esc', 'Close active drawer or modal'],
];

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen } = useTracepointStore();

  useEffect(() => {
    if (!shortcutsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShortcutsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutsOpen, setShortcutsOpen]);

  return (
    <AnimatePresence>
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShortcutsOpen(false)}
            className="absolute inset-0 bg-black/70"
          />
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-md border border-[#26262B] bg-[#111114] text-[#E9E9EC]"
          >
            <div className="flex items-center justify-between border-b border-[#26262B] px-4 py-3">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.06em]">
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close shortcuts"
                className="flex h-7 w-7 items-center justify-center border border-[#26262B] text-[#8E8E96] hover:border-[#FF4A0A] hover:text-[#E9E9EC]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="divide-y divide-[#26262B]">
              {SHORTCUTS.map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                  <span className="text-[#8E8E96]">{desc}</span>
                  <kbd className="shrink-0 border border-[#26262B] bg-[#08080A] px-2 py-0.5 font-mono text-[10px] text-[#E9E9EC]">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
