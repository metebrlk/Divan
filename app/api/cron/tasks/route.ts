import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { sendTaskReminderEmail, sendTaskOverdueEmail } from '@/app/lib/email';

// Vercel Cron gibi servisler için GET isteği
export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    // Eğer projeyi cron-job.org vs ile dışarıdan tetikleyecekseniz basit bir token kontrolü yapabilirsiniz
    // if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    //   return new NextResponse('Unauthorized', { status: 401 });
    // }

    const now = new Date();
    // 30 dakika sonrası
    const thirtyMinsFromNow = new Date(now.getTime() + 30 * 60000);

    // 1. Hatırlatıcı (Reminder) Gönderilecek Görevler
    // Süresine 30 dk veya daha az kalmış, bitmemiş ve henüz maili atılmamış
    const tasksToRemind = await prisma.task.findMany({
      where: {
        due_date: {
          not: null,
          gt: now, // Henüz süresi geçmemiş
          lte: thirtyMinsFromNow // Ama 30 dk'dan az kalmış
        },
        status: { not: 'done' },
        is_reminder_notified: false
      },
      include: {
        project: true,
        assignees: { include: { user: true } }
      }
    });

    for (const task of tasksToRemind) {
      const dateStr = task.due_date ? task.due_date.toLocaleString('tr-TR') : '';
      
      // Her atanmış kullanıcıya mail at
      for (const assignee of task.assignees) {
        if (assignee.user.email) {
          await sendTaskReminderEmail(assignee.user.email, task.title, task.project.name, dateStr);
        }
      }

      // Görevi güncelliyoruz ki aynı mail tekrar gitmesin
      await prisma.task.update({
        where: { id: task.id },
        data: { is_reminder_notified: true }
      });
    }

    // 2. Geciken (Overdue) Görevler
    // Süresi geçmiş, bitmemiş ve henüz gecikme maili atılmamış
    const overdueTasks = await prisma.task.findMany({
      where: {
        due_date: {
          not: null,
          lt: now // Süresi geçmiş
        },
        status: { not: 'done' },
        is_overdue_notified: false
      },
      include: {
        project: true,
        assignees: { include: { user: true } }
      }
    });

    for (const task of overdueTasks) {
      const dateStr = task.due_date ? task.due_date.toLocaleString('tr-TR') : '';
      
      // Her atanmış kullanıcıya mail at
      for (const assignee of task.assignees) {
        if (assignee.user.email) {
          await sendTaskOverdueEmail(assignee.user.email, task.title, task.project.name, dateStr);
        }
      }

      // Görevi güncelliyoruz ve ActivityLog düşüyoruz
      await prisma.task.update({
        where: { id: task.id },
        data: { is_overdue_notified: true }
      });

      // Aktivite Kaydı oluştur
      await prisma.activityLog.create({
        data: {
          project_id: task.project_id,
          action_type: 'DEADLINE_MISSED',
          details: `Sistem, "${task.title}" görevinin süresinin dolduğunu bildirdi.`
          // user_id eklemiyoruz çünkü bu sistem tarafından tetiklendi
        }
      });
    }

    return NextResponse.json({
      success: true,
      remindersSent: tasksToRemind.length,
      overdueSent: overdueTasks.length
    });

  } catch (error) {
    console.error('Cron job error:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
