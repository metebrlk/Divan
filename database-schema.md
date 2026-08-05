# İş Akışı Platformu — Veritabanı Şeması

> Bu doküman bir AI coding agent'ın (Claude Code, Cursor, vb.) bu veritabanı üzerinde kod üretebilmesi için hazırlanmıştır. Hedef DB: **SQL Server**. ORM: **Entity Framework Core** (Code First).

## Genel kurallar (agent bunlara uysun)

- Her tabloda `id INT IDENTITY(1,1) PRIMARY KEY` vardır (junction tablolar hariç — onlarda composite PK kullanılır).
- Soft delete kullanılır: kayıt fiziksel silinmez, `deleted_at` NULL değilse kayıt "silinmiş" sayılır. Sorgularda varsayılan olarak `WHERE deleted_at IS NULL` filtresi uygulanmalı (EF Core'da global query filter olarak tanımlanabilir).
- `created_at` her tabloda zorunlu, `updated_at` değişebilir tablolarda vardır (junction/log tablolarında yoktur).
- Foreign key isimlendirmesi: `{referans_tablo_tekil}_id` şeklindedir (örn. `user_id`, `project_id`).
- Rol/izin ataması hiçbir zaman `Users` tablosuna doğrudan yazılmaz — her zaman ilişki tablosu (`Team_Members`, `Project_Members`) üzerinden, `role_id` ile yapılır. Bir kullanıcı farklı takım/projelerde farklı role sahip olabilir.
- `entity_type` + `entity_id` çifti kullanan tablolar (`Attachments`, `Activity_Logs`, `Approvals`, `Scheduled_Reminders`) polimorfik ilişkidir — tek bir FK yerine "hangi tablo + hangi id" bilgisini tutar, çünkü birden fazla tabloya bağlanabilirler. EF Core'da bu klasik FK olarak modellenemez, uygulama katmanında yönetilir.

---

## Tablolar

### Users

Sistemdeki her kullanıcı (rol fark etmeksizin).

| Kolon | Tip | Açıklama |
| --- | --- | --- |
| id | INT PK | |
| ad_soyad | NVARCHAR(150) | |
| email | NVARCHAR(255) UNIQUE | |
| telefon | NVARCHAR(20) NULL | |
| password_hash | NVARCHAR(255) | bcrypt/argon2, düz metin asla |
| email_verified_at | DATETIME2 NULL | NULL ise hesap doğrulanmamış |
| last_login_at | DATETIME2 NULL | |
| created_at | DATETIME2 | |
| updated_at | DATETIME2 NULL | |
| deleted_at | DATETIME2 NULL | soft delete |

### Roles

Rol tanımları (Admin, Proje Yöneticisi, Üye...). Sabit/lookup tablo.

| Kolon | Tip |
|---|---|
| id | INT PK |
| rol_adi | NVARCHAR(50) |

### Permissions

İzin tanımları (izin-bazlı yetkilendirme için).

| Kolon | Tip | Örnek değer |
| --- | --- | --- |
| id | INT PK | |
| permission_key | NVARCHAR(100) UNIQUE | `task.create`, `task.delete`, `project.delete`, `member.invite` |

### Role_Permissions (junction)

Bir rolün hangi izinlere sahip olduğu.

| Kolon | Tip |
| --- | --- |
| role_id | INT FK -> Roles.id |
| permission_id | INT FK -> Permissions.id |

PK: (role_id, permission_id)

### Teams

Kullanıcıların oluşturduğu ekipler (workspace sınırı).

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| ekip_adi | NVARCHAR(150) |
| created_by | INT FK -> Users.id |
| created_at / updated_at / deleted_at | |

### Team_Members (junction)

Bir kullanıcının bir ekipteki üyeliği ve rolü.

| Kolon | Tip |
| --- | --- |
| team_id | INT FK -> Teams.id |
| user_id | INT FK -> Users.id |
| role_id | INT FK -> Roles.id |
| joined_at | DATETIME2 |

PK: (team_id, user_id)

### Invitations

Ekibe email ile davet — davet edilen kişi henüz sistemde kayıtlı olmayabilir.

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| team_id | INT FK -> Teams.id |
| invited_email | NVARCHAR(255) |
| invited_by | INT FK -> Users.id |
| role_id | INT FK -> Roles.id | kabul edilince atanacak rol |
| token | NVARCHAR(255) UNIQUE | davet linki |
| status | NVARCHAR(20) | pending / accepted / expired / revoked |
| expires_at | DATETIME2 |
| created_at | DATETIME2 |

### Projects

Bir ekibin altındaki projeler.

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| team_id | INT FK -> Teams.id |
| proje_adi | NVARCHAR(150) |
| aciklama | NVARCHAR(MAX) NULL |
| created_by | INT FK -> Users.id |
| created_at / updated_at / deleted_at | |

### Project_Members (junction)

Bir kullanıcının bir projedeki üyeliği ve rolü (takımdaki rolünden bağımsız olabilir).

| Kolon | Tip |
| --- | --- |
| project_id | INT FK -> Projects.id |
| user_id | INT FK -> Users.id |
| role_id | INT FK -> Roles.id |
| joined_at | DATETIME2 |

PK: (project_id, user_id)

### Tasks

Görevler. Kendine referans ile alt görev (subtask) destekler.

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| project_id | INT FK -> Projects.id |
| parent_task_id | INT NULL FK -> Tasks.id | self-referencing, subtask için |
| baslik | NVARCHAR(200) |
| aciklama | NVARCHAR(MAX) NULL |
| assigned_to | INT NULL FK -> Users.id |
| durum | NVARCHAR(30) | todo / in_progress / done |
| oncelik | NVARCHAR(20) NULL | low / medium / high |
| due_date | DATETIME2 NULL |
| created_by | INT FK -> Users.id |
| created_at / updated_at / deleted_at | |

### Task_Comments

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| task_id | INT FK -> Tasks.id |
| user_id | INT FK -> Users.id |
| yorum | NVARCHAR(MAX) |
| created_at | DATETIME2 |

### Attachments (polimorfik)

Görev, toplantı veya projeye eklenen dosyalar.

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| entity_type | NVARCHAR(30) | 'task' / 'meeting' / 'project' |
| entity_id | INT | ilgili tablonun id'si |
| file_url | NVARCHAR(500) |
| uploaded_by | INT FK -> Users.id |
| uploaded_at | DATETIME2 |

### Labels

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| etiket_adi | NVARCHAR(50) |
| project_id | INT NULL FK -> Projects.id | NULL ise global etiket |

### Task_Labels (junction)

| Kolon | Tip |
| --- | --- |
| task_id | INT FK -> Tasks.id |
| label_id | INT FK -> Labels.id |

PK: (task_id, label_id)

### Meetings

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| project_id | INT FK -> Projects.id |
| baslik | NVARCHAR(200) |
| aciklama | NVARCHAR(MAX) NULL |
| tarih | DATETIME2 |
| created_by | INT FK -> Users.id |
| created_at | DATETIME2 |

### Meeting_Participants (junction)

| Kolon | Tip |
| --- | --- |
| meeting_id | INT FK -> Meetings.id |
| user_id | INT FK -> Users.id |
| katildi_mi | BIT |

PK: (meeting_id, user_id)

### Meeting_Comments

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| meeting_id | INT FK -> Meetings.id |
| user_id | INT FK -> Users.id |
| yorum | NVARCHAR(MAX) |
| created_at | DATETIME2 |

### Conversations

Mesajlaşma oturumu (bire-bir veya grup).

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| grup_mu | BIT |
| created_at | DATETIME2 |

### Conversation_Participants (junction)

| Kolon | Tip |
| --- | --- |
| conversation_id | INT FK -> Conversations.id |
| user_id | INT FK -> Users.id |

PK: (conversation_id, user_id)

### Messages

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| conversation_id | INT FK -> Conversations.id |
| sender_id | INT FK -> Users.id |
| mesaj | NVARCHAR(MAX) |
| gonderim_zamani | DATETIME2 |
| okundu_mu | BIT |

### Notifications

Uygulama içi bildirimler. Mail gönderimi ayrı bir background job/servis tarafından yönetilir; burada sadece durumu tutulur.

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| user_id | INT FK -> Users.id |
| icerik | NVARCHAR(MAX) |
| type | NVARCHAR(30) |
| okundu_mu | BIT |
| mail_gonderildi_mi | BIT |
| related_entity_type | NVARCHAR(30) NULL |
| related_entity_id | INT NULL |
| created_at | DATETIME2 |

### Personal_Notes

Kullanıcının kendine özel notları. Genel not olabilir ya da bir proje/toplantıya bağlı olabilir (nullable FK).

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| user_id | INT FK -> Users.id |
| baslik | NVARCHAR(150) |
| icerik | NVARCHAR(MAX) |
| related_project_id | INT NULL FK -> Projects.id |
| related_meeting_id | INT NULL FK -> Meetings.id |
| created_at / updated_at | |

### Activity_Logs (polimorfik)

Genel işlem kayıtları — "kim, neyi, ne zaman değiştirdi".

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| user_id | INT FK -> Users.id |
| entity_type | NVARCHAR(30) | 'team' / 'project' / 'task' / 'meeting' |
| entity_id | INT |
| aksiyon | NVARCHAR(50) | 'created' / 'updated' / 'deleted' / 'status_changed' |
| created_at | DATETIME2 |

### Approvals (polimorfik)

Onay gerektiren aksiyonlar için (örn. proje silme, görev tamamlama onayı).

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| entity_type | NVARCHAR(30) |
| entity_id | INT |
| requested_by | INT FK -> Users.id |
| approver_id | INT FK -> Users.id |
| status | NVARCHAR(20) | pending / approved / rejected |
| comment | NVARCHAR(MAX) NULL |
| requested_at | DATETIME2 |
| decided_at | DATETIME2 NULL |

### Scheduled_Reminders (polimorfik)

Zamanlı hatırlatmalar (deadline, toplantı öncesi vb). Bir background servis periyodik tarar.

| Kolon | Tip |
| --- | --- |
| id | INT PK |
| entity_type | NVARCHAR(30) |
| entity_id | INT |
| remind_at | DATETIME2 |
| is_sent | BIT |
| created_at | DATETIME2 |

---

## İlişki listesi (cardinality)

```
Users (1) -- (N) Team_Members -- (1) Teams
Users (1) -- (N) Project_Members -- (1) Projects
Roles (1) -- (N) Team_Members
Roles (1) -- (N) Project_Members
Roles (1) -- (N) Role_Permissions -- (N) Permissions
Teams (1) -- (N) Projects
Teams (1) -- (N) Invitations
Users (1) -- (N) Invitations [invited_by]
Roles (1) -- (N) Invitations
Projects (1) -- (N) Tasks
Tasks (1) -- (N) Tasks [parent_task_id, self-referencing subtask]
Users (1) -- (N) Tasks [assigned_to]
Tasks (1) -- (N) Task_Comments
Tasks (1) -- (N) Task_Labels -- (N) Labels
Projects (1) -- (N) Meetings
Meetings (1) -- (N) Meeting_Participants -- (N) Users
Meetings (1) -- (N) Meeting_Comments
Conversations (1) -- (N) Conversation_Participants -- (N) Users
Conversations (1) -- (N) Messages
Users (1) -- (N) Messages [sender_id]
Users (1) -- (N) Notifications
Users (1) -- (N) Personal_Notes
Projects (0..1) -- (N) Personal_Notes
Meetings (0..1) -- (N) Personal_Notes
Users (1) -- (N) Activity_Logs
Users (1) -- (N) Approvals [requested_by, approver_id]
[polimorfik] Attachments -- Tasks / Meetings / Projects
[polimorfik] Activity_Logs -- Teams / Projects / Tasks / Meetings
[polimorfik] Approvals -- herhangi bir entity
[polimorfik] Scheduled_Reminders -- herhangi bir entity
```

---

## Geliştirme fazları (agent bu sırayla migration üretmeli)

1. **Faz 1 — Çekirdek:** Users, Roles, Permissions, Role_Permissions, Teams, Team_Members, Projects, Project_Members
2. **Faz 2 — Görev yönetimi:** Tasks, Task_Comments, Attachments, Labels, Task_Labels
3. **Faz 3 — Davet & onay:** Invitations, Approvals
4. **Faz 4 — Toplantı:** Meetings, Meeting_Participants, Meeting_Comments
5. **Faz 5 — İletişim:**to Conversations, Conversation_Participants, Messages, Notifications
6. **Faz 6 — Kişisel & sistem:** Personal_Notes, Activity_Logs, Scheduled_Reminders

Her faz kendi başına deploy edilebilir olmalı; sonraki faz bir öncekinin tablolarına FK ile bağlanır ama önceki fazı bozmaz.
