import { describe, expect, it } from 'vitest';
import { encodeMentions, mentionQuery, parseMentionIds, splitMentions } from '@/app/lib/mentions';

describe('yorumda bahsetme', () => {
  it('seçilen kişileri saklama biçimine çevirir, benzer adları karıştırmaz', () => {
    const text = '@Ali Can ve @Ali bakabilir mi? @Alim değil';
    const out = encodeMentions(text, [
      { id: 1, name: 'Ali' },
      { id: 2, name: 'Ali Can' },
    ]);
    expect(out).toBe('@[Ali Can](2) ve @[Ali](1) bakabilir mi? @Alim değil');
    expect(parseMentionIds(out)).toEqual([2, 1]);
  });

  it('metni parçalara böler', () => {
    expect(splitMentions('Selam @[Zeynep Kaya](4)!')).toEqual([{ text: 'Selam ' }, { mention: 'Zeynep Kaya', userId: 4 }, { text: '!' }]);
    expect(splitMentions('düz metin')).toEqual([{ text: 'düz metin' }]);
  });

  it('imleç önündeki sorguyu bulur', () => {
    expect(mentionQuery('merhaba @zey')).toBe('zey');
    expect(mentionQuery('@')).toBe('');
    expect(mentionQuery('e-posta a@b')).toBeNull();
    expect(mentionQuery('@zey nasılsın')).toBeNull();
  });

  it('en fazla 10 kişi', () => {
    const many = Array.from({ length: 15 }, (_, i) => `@[K${i}](${i + 1})`).join(' ');
    expect(parseMentionIds(many)).toHaveLength(10);
  });
});
