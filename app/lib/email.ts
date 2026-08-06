import nodemailer from 'nodemailer';

// Create a transporter using Ethereal (a fake SMTP service for testing)
// In a real production environment, you would use your own SMTP credentials (e.g. SendGrid, Gmail, AWS SES).
// We use dynamic creation of test accounts to ensure it always works without requiring manual setup.
let transporter: nodemailer.Transporter | null = null;

async function getTransporter() {
  if (transporter) return transporter;

  // If real SMTP credentials are provided, use them
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true' || false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    console.log('📧 Real SMTP mailer ready.');
    return transporter;
  }

  // Fallback: Generate a test account on the fly for development
  const testAccount = await nodemailer.createTestAccount();
  
  transporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });

  console.log('📧 Ethereal test mailer ready. User:', testAccount.user);
  return transporter;
}

export async function sendInvitationEmail(to: string, inviterName: string, teamName: string, inviteUrl: string) {
  const mailer = await getTransporter();

  const info = await mailer.sendMail({
    from: process.env.SMTP_FROM || '"Divan" <noreply@divan.com>',
    to,
    subject: `${inviterName} sizi ${teamName} ekibine davet etti!`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #1e293b;">Ekip Daveti</h2>
        <p>Merhaba,</p>
        <p><strong>${inviterName}</strong> sizi Divan uygulamasındaki <strong>${teamName}</strong> ekibine katılmaya davet ediyor.</p>
        <p>Aşağıdaki butona tıklayarak daveti kabul edebilir ve ekibe hemen katılabilirsiniz:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${inviteUrl}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Daveti Kabul Et</a>
        </div>
        <p style="color: #64748b; font-size: 12px;">Bu davet kısa bir süre sonra zaman aşımına uğrayacaktır.</p>
      </div>
    `,
  });

  console.log(`[Email Sent] Davet maili gönderildi: ${to}`);
  console.log(`[Preview URL] E-postayı görüntülemek için buraya tıklayın: ${nodemailer.getTestMessageUrl(info)}`);
}

export async function sendTaskAssignmentEmail(to: string, taskTitle: string, projectName: string, assignedByName: string) {
  const mailer = await getTransporter();

  const info = await mailer.sendMail({
    from: process.env.SMTP_FROM || '"Divan" <noreply@divan.com>',
    to,
    subject: `Yeni Görev Ataması: ${taskTitle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #1e293b;">Yeni Görev Atandı</h2>
        <p>Merhaba,</p>
        <p><strong>${assignedByName}</strong> adlı kullanıcı size <strong>${projectName}</strong> projesinde yeni bir görev atadı:</p>
        <div style="background-color: #f8fafc; padding: 15px; border-left: 4px solid #6366f1; margin: 20px 0;">
          <h3 style="margin: 0; color: #334155;">${taskTitle}</h3>
        </div>
        <p>Görev detaylarını incelemek için sisteme giriş yapabilirsiniz.</p>
      </div>
    `,
  });

  console.log(`[Email Sent] Görev maili gönderildi: ${to}`);
  if (!process.env.SMTP_USER) {
    console.log(`[Preview URL] E-postayı görüntülemek için buraya tıklayın: ${nodemailer.getTestMessageUrl(info)}`);
  }
}

export async function sendMeetingInviteEmail(to: string, meetingTitle: string, createdByName: string, startTime: string) {
  const mailer = await getTransporter();

  const dateStr = new Date(startTime).toLocaleString('tr-TR');

  const info = await mailer.sendMail({
    from: process.env.SMTP_FROM || '"Divan" <noreply@divan.com>',
    to,
    subject: `Toplantı Daveti: ${meetingTitle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #1e293b;">Toplantı Daveti</h2>
        <p>Merhaba,</p>
        <p><strong>${createdByName}</strong> adlı kullanıcı sizi yeni bir toplantıya davet etti.</p>
        <div style="background-color: #f8fafc; padding: 15px; border-left: 4px solid #14b8a6; margin: 20px 0;">
          <h3 style="margin: 0 0 10px 0; color: #334155;">${meetingTitle}</h3>
          <p style="margin: 0; color: #475569;"><strong>Tarih:</strong> ${dateStr}</p>
        </div>
        <p>Toplantı detaylarını ve bağlantı linkini sistem üzerinden görebilirsiniz.</p>
      </div>
    `,
  });

  console.log(`[Email Sent] Toplantı maili gönderildi: ${to}`);
  if (!process.env.SMTP_USER) {
    console.log(`[Preview URL] E-postayı görüntülemek için buraya tıklayın: ${nodemailer.getTestMessageUrl(info)}`);
  }
}

export async function sendTaskReminderEmail(to: string, taskTitle: string, projectName: string, dueDateStr: string) {
  const mailer = await getTransporter();

  const info = await mailer.sendMail({
    from: process.env.SMTP_FROM || '"Divan" <noreply@divan.com>',
    to,
    subject: `Hatırlatma: ${taskTitle} Görevinin Süresi Yaklaşıyor!`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #d97706;">Görev Hatırlatması</h2>
        <p>Merhaba,</p>
        <p><strong>${projectName}</strong> projesindeki bir görevinizin teslim süresine <strong>30 dakikadan az</strong> kaldı!</p>
        <div style="background-color: #fef3c7; padding: 15px; border-left: 4px solid #f59e0b; margin: 20px 0;">
          <h3 style="margin: 0 0 10px 0; color: #92400e;">${taskTitle}</h3>
          <p style="margin: 0; color: #92400e;"><strong>Teslim Tarihi:</strong> ${dueDateStr}</p>
        </div>
        <p>Lütfen görevinizi süresi dolmadan tamamlamayı unutmayın.</p>
      </div>
    `,
  });

  console.log(`[Email Sent] Reminder maili gönderildi: ${to}`);
  if (!process.env.SMTP_USER) {
    console.log(`[Preview URL] ${nodemailer.getTestMessageUrl(info)}`);
  }
}

export async function sendTaskOverdueEmail(to: string, taskTitle: string, projectName: string, dueDateStr: string) {
  const mailer = await getTransporter();

  const info = await mailer.sendMail({
    from: process.env.SMTP_FROM || '"Divan" <noreply@divan.com>',
    to,
    subject: `Gecikme: ${taskTitle} Görevinin Süresi Doldu!`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #dc2626;">Görev Süresi Doldu</h2>
        <p>Merhaba,</p>
        <p><strong>${projectName}</strong> projesindeki bir görevinizin teslim süresi geçti ve görev henüz tamamlanmadı.</p>
        <div style="background-color: #fee2e2; padding: 15px; border-left: 4px solid #ef4444; margin: 20px 0;">
          <h3 style="margin: 0 0 10px 0; color: #991b1b;">${taskTitle}</h3>
          <p style="margin: 0; color: #991b1b;"><strong>Teslim Tarihi:</strong> ${dueDateStr}</p>
        </div>
        <p>Lütfen en kısa sürede görevinizi tamamlayınız.</p>
      </div>
    `,
  });

  console.log(`[Email Sent] Overdue maili gönderildi: ${to}`);
  if (!process.env.SMTP_USER) {
    console.log(`[Preview URL] ${nodemailer.getTestMessageUrl(info)}`);
  }
}
