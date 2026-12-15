'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft, KeyRound, RotateCcw, Sparkles, X } from 'lucide-react';
import Modal from '@/app/components/ui/Modal';
import { api, errorMessage } from '@/app/lib/client/api';
import { PRIORITY_LABELS } from '@/app/lib/client/format';
import type { Task } from '@/app/lib/client/types';
import { PLAN_LIMITS, type PlannedTask } from '@/app/lib/ai-plan';
import styles from './ai-plan.module.css';

interface Status {
  available: boolean;
  source: 'own' | 'shared' | null;
  remaining: number | null;
  dailyLimit: number | null;
}

type Row = PlannedTask & { keep: boolean };

// Sunucu Gemini denemelerini 50 sn içinde bitirir; istemci biraz daha bekleyip vazgeçer, sonsuza dek dönmez.
const AI_TIMEOUT_MS = 70_000;

const EXAMPLES = ['Mobil uygulamaya karanlık tema ekle', 'Ürün lansmanı için iki haftalık pazarlama planı', 'Kullanıcı girişine iki adımlı doğrulama getir'];

/** Hedef yaz → yapay zekâ plan önersin → düzenle, seç → projeye ekle. */
export default function AiPlanModal({
  projectId,
  onCreated,
  onClose,
}: {
  projectId: number;
  onCreated: (tasks: Task[]) => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [goal, setGoal] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  // Beklerken geçen süreyi göster: kullanıcı işin takılmadığını görsün
  useEffect(() => {
    if (!generating) return;
    setElapsed(0);
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [generating]);

  const refreshStatus = () =>
    api
      .get<Status>('/api/ai/task-plan')
      .then(setStatus)
      .catch(() => setStatus({ available: false, source: null, remaining: null, dailyLimit: null }));

  useEffect(() => {
    refreshStatus();
  }, []);

  const generate = async () => {
    setGenerating(true);
    try {
      const { tasks } = await api.post<{ tasks: PlannedTask[] }>('/api/ai/task-plan', { projectId, goal }, { timeoutMs: AI_TIMEOUT_MS });
      setRows(tasks.map((t) => ({ ...t, keep: true })));
    } catch (err) {
      toast.error(errorMessage(err), { duration: 7000 });
    } finally {
      setGenerating(false);
      refreshStatus();
    }
  };

  const update = (i: number, patch: Partial<Row>) => setRows((prev) => prev!.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const chosen = rows?.filter((r) => r.keep && r.title.trim()) ?? [];

  const save = async () => {
    setSaving(true);
    try {
      const { tasks } = await api.post<{ tasks: Task[] }>('/api/ai/task-plan/create', {
        projectId,
        tasks: chosen.map((r) => ({ title: r.title, description: r.description, priority: r.priority, subtasks: r.subtasks })),
      });
      onCreated(tasks);
      toast.success(`${chosen.length} görev "Yapılacak" sütununa eklendi`);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const outOfQuota = status?.source === 'shared' && status.remaining === 0;

  const sourceNote =
    status?.source === 'own'
      ? 'Kendi Gemini anahtarınız kullanılıyor.'
      : status?.source === 'shared'
        ? `Ortak anahtar · bugün ${status.remaining}/${status.dailyLimit} hakkınız kaldı.`
        : null;

  return (
    <Modal
      title={
        <span className={styles.title}>
          <Sparkles size={18} /> Yapay zekâ ile görev oluştur
        </span>
      }
      onClose={onClose}
      width={720}
    >
      {status === null ? (
        <p className="text-secondary">Yükleniyor…</p>
      ) : !status.available ? (
        <div className={styles.locked}>
          <KeyRound size={28} />
          <p>
            Bu özellik Google Gemini ile çalışır. Ayarlar sayfasından kendi Gemini API anahtarınızı ekleyince buton hazır olur.
          </p>
          <Link href="/settings" className="btn btn-primary btn-sm">Ayarlara git</Link>
        </div>
      ) : rows === null || generating ? (
        <>
          <label className="input-label" htmlFor="ai-goal">Ne yapılmasını istiyorsunuz?</label>
          <textarea
            id="ai-goal"
            className={`input textarea ${styles.goal}`}
            autoFocus
            maxLength={PLAN_LIMITS.goal}
            placeholder="Hedefi bir iki cümleyle yazın. Ne kadar somut olursa plan o kadar iyi olur."
            value={goal}
            disabled={generating}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && goal.trim().length >= 8 && generate()}
          />
          {!goal && !generating && (
            <div className={styles.examples}>
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" className={styles.example} onClick={() => setGoal(ex)}>
                  {ex}
                </button>
              ))}
            </div>
          )}

          {generating && (
            <div className={styles.skeleton} aria-busy="true" aria-label="Plan hazırlanıyor">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={styles.skeletonRow} style={{ animationDelay: `${i * 120}ms` }} />
              ))}
              <p className={styles.note} role="status">
                Genelde 10-30 saniye sürer{elapsed >= 5 ? ` · ${elapsed} sn` : ''}. 70 saniyede yanıt gelmezse iptal edilir.
              </p>
            </div>
          )}

          <div className={styles.footer}>
            <span className={styles.note}>{sourceNote}</span>
            <button className="btn btn-primary" onClick={generate} disabled={generating || outOfQuota || goal.trim().length < 8}>
              <Sparkles size={14} className={generating ? 'spin' : undefined} /> {generating ? 'Plan çıkarılıyor…' : 'Plan çıkar'}
            </button>
          </div>
          {outOfQuota && (
            <p className={styles.note}>
              Bugünkü ortak hakkınız bitti. Sınırsız kullanım için <Link href="/settings">Ayarlar</Link>&apos;dan kendi anahtarınızı ekleyin.
            </p>
          )}
        </>
      ) : (
        <>
          <p className={styles.lead}>
            Yapay zekânın önerisi. Başlıkları düzeltebilir, önceliği değiştirebilir, istemediğiniz görevin işaretini kaldırabilirsiniz.
          </p>
          <ol className={styles.plan}>
            {rows.map((r, i) => (
              <li key={i} className={`${styles.item} ${styles['pr_' + r.priority]} ${r.keep ? '' : styles.itemOff}`}>
                <span className={styles.num}>{i + 1}</span>
                <div className={styles.body}>
                  <div className={styles.head}>
                    <input
                      type="checkbox"
                      className={styles.check}
                      checked={r.keep}
                      onChange={(e) => update(i, { keep: e.target.checked })}
                      aria-label={`${r.title} görevini ekle`}
                    />
                    <input
                      className={styles.titleInput}
                      value={r.title}
                      maxLength={PLAN_LIMITS.title}
                      onChange={(e) => update(i, { title: e.target.value })}
                      aria-label="Görev başlığı"
                    />
                    <select
                      className={`select select-sm ${styles.prio}`}
                      value={r.priority}
                      onChange={(e) => update(i, { priority: e.target.value as Row['priority'] })}
                      aria-label="Öncelik"
                    >
                      {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>{l}</option>
                      ))}
                    </select>
                  </div>
                  {r.description && <p className={styles.desc}>{r.description}</p>}
                  {r.subtasks.length > 0 && (
                    <ul className={styles.subs}>
                      {r.subtasks.map((s, k) => (
                        <li key={k}>
                          <span>{s}</span>
                          <button
                            type="button"
                            className={styles.subRemove}
                            onClick={() => update(i, { subtasks: r.subtasks.filter((_, n) => n !== k) })}
                            aria-label={`"${s}" alt görevini çıkar`}
                          >
                            <X size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <div className={styles.footer}>
            <div className={styles.footerLeft}>
              <button className="btn btn-ghost btn-sm" onClick={() => setRows(null)} disabled={saving}>
                <ArrowLeft size={14} /> Hedefi düzenle
              </button>
              <button className="btn btn-ghost btn-sm" onClick={generate} disabled={saving || outOfQuota}>
                <RotateCcw size={14} /> Yeniden öner
              </button>
            </div>
            <button className="btn btn-primary" onClick={save} disabled={saving || chosen.length === 0}>
              {saving ? 'Ekleniyor…' : `${chosen.length} görevi ekle`}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
