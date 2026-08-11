# 🏗️ Kimlik Doğrulama ve İletişim Mimarisi Planları

Projenin güvenliği ve mail gönderim altyapısı için önümüzde iki ana yol bulunmaktadır. Aşağıda bu yolların teknik detayları, avantajları ve dezavantajları projelendirilmiştir. Lütfen inceleyip hangi yoldan ilerleyeceğimize karar verin.

---

## 🔵 PLAN 1: Microsoft SSO (Outlook ile Giriş)

Bu planda, şifre tutma, şifre sıfırlama ve mail onaylama gibi işlemler yapılmaz. Güvenlik tamamen Microsoft'a devredilir.

### Senaryo A: Kurumsal (IT Destekli & Önerilen)
Uygulama, şirketin IT departmanı tarafından Azure paneline (Single-Tenant olarak) kaydedilir.
- **Kullanıcı Girişi:** Sadece `@makelsan.com.tr` uzantılı aktif personeller girebilir. Dışarıdan hiç kimse sisteme sızamaz. İşten çıkanın erişimi anında kesilir.
- **Mail Gönderimi (Graph API):** IT onay verdiği için kullanıcılardan `Mail.Send` (Adıma mail at) yetkisi alınabilir.
- **Sonuç:** Bir kullanıcı görev oluşturduğunda, mail **kendi Outlook hesabı üzerinden** (kendi adıyla) diğer çalışana gider. Merkezi bir mail servisine (Sendgrid vb.) ihtiyaç kalmaz. Kusursuz bir kurumsal mimaridir.

### Senaryo B: Bireysel (IT Desteği Olmadan)
IT ile iletişime geçilmez. Kendi şahsi Microsoft hesabınızla Azure'da bireysel bir uygulama (Multi-Tenant) açarsınız.
- **Kullanıcı Girişi:** Dünyadaki tüm Microsoft hesapları giriş yapabilir, ancak biz yazılım (Backend) tarafında `if (!email.endsWith('@makelsan'))` koduyla dışarıdan gelenleri engelleriz.
- **Mail Gönderimi (Graph API) Sorunu:** Kullanıcılardan "Adıma mail at" (`Mail.Send`) yetkisi istediğimizde, IT departmanının varsayılan güvenlik kalkanına çarpma ihtimalimiz **çok yüksektir**. IT onaysız bir uygulamanın mail atmasına genelde Microsoft izin vermez ve kullanıcılar giriş yaparken hata alır.
- **Sonuç:** Bu yolu seçersek büyük ihtimalle "Kullanıcının kendi hesabından mail atma" hayalinden vazgeçip, sadece giriş için SSO kullanmak ve mailleri yine merkezi bir sistemden (Plan 2'deki gibi) atmak zorunda kalabiliriz.

---

## 🟠 PLAN 2: Kendi Doğrulama Sistemimiz (Custom Auth)

Microsoft veya SSO ile hiçbir bağlantı kurulmaz. Sistem tamamen izole ve bağımsız çalışır.

- **Kayıt (Register):** Kullanıcı şifresini kendisi belirler (Büyük, küçük harf, özel karakter zorunluluğu). API sadece `@makelsan.com.tr` maillerinin kaydına izin verir.
- **Doğrulama (Verification):** Kayıt olunca içeri alınmaz. Sistem (Nodemailer ile) kullanıcının mailine bir onay linki atar. Tıklayana kadar hesabı pasif kalır.
- **Güvenlik (Brute-Force):** Üst üste 5 yanlış şifre girişinde IP veya hesap 15 dakika kilitlenir. "Şifremi Unuttum" akışı sıfırdan yazılır.
- **Mail Gönderimi:** Kullanıcıların kendi Outlook hesaplarından mail **ATILAMAZ** (çünkü Outlook şifrelerini veya token'larını bilmiyoruz). Mailler sistem tarafından (örn: `noreply@taskflow.com`) merkezi bir SMTP servisi (Resend, SendGrid veya firmanın SMTP sunucusu) aracılığıyla atılır.
- **Sonuç:** IT'ye hiçbir şekilde bağımlı olmazsınız, tüm kontrol sizde olur ancak yazılım yükü ve güvenlik sorumluluğu (şifrelerin şifrelenmesi, kaba kuvvet saldırıları) tamamen projenin (bizim) omuzlarındadır.

---

> [!IMPORTANT]
> **Karar Aşaması**
> 
> Lütfen hangi plandan ilerlemek istediğinizi belirtin:
> - **"Plan 1-A (SSO Kurumsal)"**: IT ile konuşup yetkileri alabilirim, kusursuz sistem yapalım.
> - **"Plan 1-B (SSO Bireysel)"**: IT'ye bulaşmayalım, SSO olsun ama Graph API (kendi hesabından mail atma) çalışmazsa vazgeçeriz.
> - **"Plan 2 (Custom Auth)"**: Hiç SSO'ya girmeyelim, kendi şifre ve mail sistemimizi kuralım.
