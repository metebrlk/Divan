'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare, CornerDownLeft, FolderKanban, LogOut, Moon, Search, Settings, User, type LucideIcon } from 'lucide-react';
import { api } from '@/app/lib/client/api';
import { logout } from '@/app/lib/client/user';
import type { ProjectListItem } from '@/app/lib/client/types';
import { NAV_ITEMS } from '../nav';
import styles from './CommandPalette.module.css';

interface SearchResult {
  type: 'project' | 'task' | 'user';
  id: number;
  title: string;
  subtitle: string;
  url: string;
}

interface Item {
  key: string;
  group: string;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  hint?: string;
  run: () => void;
}

const RESULT_ICON: Record<SearchResult['type'], LucideIcon> = { project: FolderKanban, task: CheckSquare, user: User };
const RESULT_GROUP: Record<SearchResult['type'], string> = { project: 'Projeler', task: 'Görevler', user: 'Kişiler' };

const norm = (s: string) => s.toLocaleLowerCase('tr');

/**
 * Ctrl+K / ⌘K ile açılan komut paleti: sayfalara git, proje / görev / kişi ara, tema ve hesap eylemleri.
 * Boşken son projeleri ve eylemleri gösterir; iki harften sonra sunucuda arar.
 */
export default function CommandPalette({ onClose, onToggleTheme }: { onClose: () => void; onToggleTheme: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const [projects, setProjects] = useState<ProjectListItem[]>(() => api.peek<ProjectListItem[]>('/api/projects') ?? []);

  useEffect(() => {
    inputRef.current?.focus();
    api.get<ProjectListItem[]>('/api/projects').then(setProjects).catch(() => undefined);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        setResults(await api.get<SearchResult[]>(`/api/search?q=${encodeURIComponent(q)}`));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const go = (url: string) => {
    onClose();
    router.push(url);
  };

  const items = useMemo<Item[]>(() => {
    const q = norm(query.trim());
    const actions: Item[] = [
      ...NAV_ITEMS.map((n) => ({ key: `nav${n.href}`, group: 'Git', title: n.label, icon: n.icon, run: () => go(n.href) })),
      { key: 'settings', group: 'Git', title: 'Hesap ayarları', icon: Settings, run: () => go('/settings') },
      { key: 'theme', group: 'Eylemler', title: 'Temayı değiştir', icon: Moon, run: () => (onToggleTheme(), onClose()) },
      { key: 'logout', group: 'Eylemler', title: 'Çıkış yap', icon: LogOut, run: () => (onClose(), logout()) },
    ];
    const projectItems: Item[] = projects.map((p) => ({
      key: `p${p.id}`,
      group: 'Projeler',
      title: p.name,
      subtitle: p.team.name,
      icon: FolderKanban,
      run: () => go(`/projects/${p.id}`),
    }));
    if (!q) return [...projectItems.slice(0, 5), ...actions];

    const found: Item[] = results.map((r) => ({
      key: `${r.type}${r.id}`,
      group: RESULT_GROUP[r.type],
      title: r.title,
      subtitle: r.subtitle,
      icon: RESULT_ICON[r.type],
      run: () => go(r.url),
    }));
    const matching = actions.filter((a) => norm(a.title).includes(q));
    // Sunucu sonucu gelene kadar yerel proje listesinden eşleşenler gösterilir
    const local = results.length ? [] : projectItems.filter((p) => norm(p.title).includes(q)).slice(0, 5);
    return [...found, ...local, ...matching];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, results, projects]);

  useEffect(() => setActive(0), [items.length, query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      items[active]?.run();
    }
  };

  let lastGroup = '';
  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.palette} role="dialog" aria-modal="true" aria-label="Komut paleti">
        <div className={styles.inputRow}>
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Proje, görev, kişi ya da komut ara"
            aria-label="Komut ya da arama"
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `palette-${items[active].key}` : undefined}
          />
          <kbd>Esc</kbd>
        </div>

        <div className={styles.list} id="palette-list" role="listbox" ref={listRef}>
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const Icon = item.icon;
            return (
              <div key={item.key}>
                {header && <div className={styles.group}>{header}</div>}
                <div
                  id={`palette-${item.key}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  className={styles.item}
                  onMouseMove={() => active !== i && setActive(i)}
                  onClick={item.run}
                >
                  <span className={styles.icon}>
                    <Icon size={16} />
                  </span>
                  <span className={styles.text}>
                    <span className={styles.title}>{item.title}</span>
                    {item.subtitle && <span className={styles.subtitle}>{item.subtitle}</span>}
                  </span>
                  {i === active && <CornerDownLeft size={14} className={styles.enter} />}
                </div>
              </div>
            );
          })}
          {items.length === 0 && <div className={styles.empty}>{searching ? 'Aranıyor…' : 'Sonuç yok'}</div>}
        </div>

        <div className={styles.footer}>
          <span><kbd>↑</kbd><kbd>↓</kbd> seç</span>
          <span><kbd>Enter</kbd> aç</span>
          <span><kbd>Ctrl</kbd><kbd>K</kbd> ya da <kbd>/</kbd> paleti aç</span>
          <span><kbd>N</kbd> projede yeni görev</span>
        </div>
      </div>
    </div>
  );
}
