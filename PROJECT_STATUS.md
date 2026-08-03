# Proje Durumu ve Yol Haritası (PROJECT_STATUS.md)

> **Single Source of Truth**: Tüm geliştiriciler ve AI Ajanları bu dosyayı referans alarak güncellemeleri takip eder.

---

## 📌 Mevcut Durum (Current Branch: `feature/faz-2-gorevler`)

- [x] **Faz 1 — Çekirdek Yapı (Tamamlandı)**:
  - Users, Roles, Permissions, Role_Permissions, Teams, Team_Members, Projects, Project_Members modelleri aktif.
  - Yerel SQLite veritabanı kuruldu ve seed verileri yüklendi.
  - Ana sayfa (`/dashboard`) ve temel navigasyon çalışıyor.

- [x] **Faz 2 — Görev Yönetimi (Tamamlandı)**:
  - [x] Tasks (Görevler, Alt Görevler) API ve UI
  - [x] Task_Comments (Görev Yorumları)
  - [x] Labels & Task_Labels (Etiket Yapısı)
  - [x] Attachments (Görev Dosya Ekleri)
  - [x] Kanban Board / Liste Görünümü

- [x] **Faz 3 — Davet & Onay Yapısı (Tamamlandı)**
  - [x] Ekip İçi Yetki Yönetimi (Admin, Üye, İzleyici)
  - [x] Proje İçi Hiyerarşi (Ekip üyelerinin projelerde yetkilendirilmesi)
- [ ] **Faz 4 — Toplantı Modülü**
- [x] **Faz 5 — İletişim & Bildirimler (Tamamlandı)**
- [ ] **Faz 6 — Kişisel Notlar & Aktivite Logları**

---

## 🛠 Çalışma Kuralları

1. **Main Dalını Koru**: Doğrudan `main` dalına commit atılmaz. Tüm güncellemeler `feature/*` dallarından Pull Request (PR) ile birleştirilir.
2. **Şema Değişiklikleri**: `schema.prisma` güncellendiğinde sırasıyla şu komutlar çalıştırılır:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
3. **Modüler Dağılım**: Faz 2 görevleri `app/(main)/tasks` ve `app/api/tasks` altında izole geliştirilecektir.
