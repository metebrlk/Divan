'use client';

import { useMemo, useRef, useState } from 'react';
import Avatar from './Avatar';
import { mentionQuery } from '@/app/lib/mentions';
import styles from './MentionInput.module.css';

export interface MentionPerson {
  id: number;
  name: string;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Seçilen kişiler; gönderirken `encodeMentions` ile metne işlenir. */
  onMention: (person: MentionPerson) => void;
  people: MentionPerson[];
  placeholder?: string;
  maxLength?: number;
  ariaLabel?: string;
}

/** `@` yazınca proje üyelerini öneren tek satırlık giriş. ↑/↓ ile seçilir, Enter ya da Tab ile eklenir. */
export default function MentionInput({ value, onChange, onMention, people, placeholder, maxLength, ariaLabel }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    if (query === null) return [];
    const q = query.toLocaleLowerCase('tr');
    return people
      .filter((p) => p.name.toLocaleLowerCase('tr').split(/\s+/).some((part) => part.startsWith(q)) || p.name.toLocaleLowerCase('tr').startsWith(q))
      .slice(0, 6);
  }, [people, query]);
  const open = matches.length > 0;

  const sync = (el: HTMLInputElement) => {
    setQuery(mentionQuery(el.value.slice(0, el.selectionStart ?? el.value.length)));
    setActive(0);
  };

  const pick = (person: MentionPerson) => {
    const el = ref.current;
    if (!el) return;
    const caret = el.selectionStart ?? value.length;
    const before = value.slice(0, caret).replace(/@[^\s@[\]]*$/u, `@${person.name} `);
    const next = before + value.slice(caret);
    onChange(next);
    onMention(person);
    setQuery(null);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(before.length, before.length);
    });
  };

  return (
    <div className={styles.wrap}>
      <input
        ref={ref}
        className="input"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-label={ariaLabel}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls="mention-list"
        aria-activedescendant={open ? `mention-${matches[active]?.id}` : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          sync(e.target);
        }}
        onClick={(e) => sync(e.currentTarget)}
        onBlur={() => setTimeout(() => setQuery(null), 120)}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
          } else if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            pick(matches[active]);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setQuery(null);
          }
        }}
      />
      {open && (
        <ul id="mention-list" role="listbox" className={styles.list}>
          {matches.map((p, i) => (
            <li
              key={p.id}
              id={`mention-${p.id}`}
              role="option"
              aria-selected={i === active}
              className={styles.option}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <Avatar user={p} size={22} />
              <span>{p.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
