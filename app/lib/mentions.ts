// Yorumlarda @bahsetme. Metinde `@[Ad Soyad](kullanıcıId)` olarak saklanır; ekranda isim rozeti olarak çizilir.

const MENTION_RE = /@\[([^\]\n]{1,80})\]\((\d{1,9})\)/g;
export const MAX_MENTIONS = 10;

/** Metindeki bahsedilen kullanıcı id'leri (tekrarsız, en fazla MAX_MENTIONS). */
export function parseMentionIds(content: string): number[] {
  const ids = new Set<number>();
  for (const m of content.matchAll(MENTION_RE)) {
    ids.add(Number(m[2]));
    if (ids.size >= MAX_MENTIONS) break;
  }
  return [...ids];
}

/** Yazarken seçilen kişilerin `@Ad Soyad` yazımlarını saklama biçimine çevirir (uzun adlar önce). */
export function encodeMentions(text: string, chosen: { id: number; name: string }[]): string {
  const people = [...new Map(chosen.map((p) => [p.id, p])).values()].sort((a, b) => b.name.length - a.name.length);
  let out = text;
  for (const p of people) {
    const name = p.name.replace(/[\]\n]/g, '').slice(0, 80);
    const escaped = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Zaten çevrilmiş olanlara (`@[`) dokunma; adın ardından harf gelmesin
    out = out.replace(new RegExp(`@${escaped}(?![\\p{L}\\p{N}])`, 'gu'), `@[${name}](${p.id})`);
  }
  return out;
}

export type MentionSegment = { text: string } | { mention: string; userId: number };

/** Ekranda çizmek için metni düz parçalara ve bahsetmelere böler. */
export function splitMentions(content: string): MentionSegment[] {
  const out: MentionSegment[] = [];
  let last = 0;
  for (const m of content.matchAll(MENTION_RE)) {
    if (m.index! > last) out.push({ text: content.slice(last, m.index) });
    out.push({ mention: m[1], userId: Number(m[2]) });
    last = m.index! + m[0].length;
  }
  if (last < content.length) out.push({ text: content.slice(last) });
  return out;
}

/** İmlecin hemen önündeki `@sorgu`; yoksa null. */
export function mentionQuery(beforeCaret: string): string | null {
  const m = /(?:^|\s)@([^\s@[\]]{0,30})$/u.exec(beforeCaret);
  return m ? m[1] : null;
}
