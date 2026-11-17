import { Search, ArrowRight, CornerDownLeft, Sparkles, Plus, ExternalLink } from 'lucide-react';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/card';
import { useAuth } from '@/store/auth';
import { NAV_SECTIONS, type NavItem } from './nav';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const groups = useMemo(() => {
    if (!user) return [];
    return NAV_SECTIONS[user.role] ?? [];
  }, [user]);

  const items = useMemo(() => {
    const list: (NavItem & { section: string })[] = [];
    for (const group of groups) {
      for (const item of group.items) {
        list.push({ ...item, section: group.section });
      }
    }
    if (!q.trim()) return list;
    const query = q.toLowerCase();
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(query) ||
        item.section.toLowerCase().includes(query) ||
        item.to.toLowerCase().includes(query)
    );
  }, [groups, q]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [q]);

  const handleSelect = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (items.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + items.length) % (items.length || 1));
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      handleSelect(items[selectedIndex].to);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title=""
      size="md"
      className="p-0 overflow-hidden max-w-xl border-border/80 shadow-modal"
    >
      <div className="flex items-center gap-2.5 border-b border-border/70 px-3.5 py-3 bg-card">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search modules, pages, or commands... (↑↓ to navigate, Enter to select)"
          className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 outline-none"
        />
        <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border bg-muted/60 px-1.5 py-0.5 text-2xs font-mono text-muted-foreground">
          ESC
        </kbd>
      </div>

      <div className="max-h-80 overflow-y-auto p-2 space-y-1">
        {items.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            No matching destinations or commands found for "{q}".
          </div>
        ) : (
          items.map((item, index) => {
            const Icon = item.icon;
            const isSelected = index === selectedIndex;
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleSelect(item.to)}
                onMouseEnter={() => setSelectedIndex(index)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-accent text-accent-foreground font-medium shadow-subtle'
                    : 'text-foreground hover:bg-muted/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-accent-foreground' : 'text-muted-foreground'}`} />
                  <span className="truncate">{item.label}</span>
                  <span className={`text-2xs truncate ${isSelected ? 'text-accent-foreground/75' : 'text-muted-foreground'}`}>
                    · {item.section}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  <kbd className={`rounded px-1.5 py-0.5 text-2xs font-mono ${isSelected ? 'bg-accent-foreground/20 text-accent-foreground' : 'bg-muted text-muted-foreground'}`}>
                    ↵
                  </kbd>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border/60 bg-muted/30 px-3.5 py-2 text-2xs text-muted-foreground">
        <span>CareerOS Command Palette</span>
        <span className="flex items-center gap-2">
          <span>Navigate <kbd className="font-mono">↑</kbd><kbd className="font-mono">↓</kbd></span>
          <span>Open <kbd className="font-mono">↵</kbd></span>
        </span>
      </div>
    </Modal>
  );
}
