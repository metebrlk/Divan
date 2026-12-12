import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { GoogleGenAI } from '@google/genai';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

export async function POST(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const userId = authUser.userId;

    const body = await request.json();
    const { projectId } = body;

    if (!projectId) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 });
    }

    // 1. Kullanıcının API Anahtarını al
    const user = await prisma.user.findUnique({
      where: { id: Number(userId) }
    });

    const userObj = user as any;
    if (!userObj || !userObj.gemini_api_key) {
      return NextResponse.json({ error: 'Ayarlar sayfasından Gemini API anahtarınızı girmelisiniz.' }, { status: 403 });
    }

    // 2. Projeyi, Görevleri ve Üyeleri Getir
    const project = await prisma.project.findUnique({
      where: { id: Number(projectId) },
      include: {
        members: {
          include: { user: true }
        },
        tasks: {
          include: {
            assignees: { include: { user: true } }
          }
        }
      }
    });

    if (!project) {
      return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });
    }

    // Proje İstatistiklerini Hazırla
    const totalTasks = project.tasks.length;
    const completedTasks = project.tasks.filter(t => t.status === 'done').length;
    const todoTasks = project.tasks.filter(t => t.status === 'todo').length;
    const inProgressTasks = project.tasks.filter(t => t.status === 'in_progress').length;

    // Geciken görevler
    const now = new Date();
    const overdueTasks = project.tasks.filter(t => t.due_date && new Date(t.due_date) < now && t.status !== 'done');

    const membersList = project.members.map(m => m.user.name).join(', ');

    // Convert internal status to Turkish for the AI to understand better
    const statusMap: Record<string, string> = {
      'todo': 'Yapılacak',
      'in_progress': 'Devam Eden',
      'review': 'İncelemede',
      'done': 'Tamamlandı'
    };

    let taskDetails = project.tasks.map(t => {
      const assignees = t.assignees.map(a => a.user.name).join(', ') || 'Atanmamış';
      const trStatus = statusMap[t.status] || t.status;
      return `- [${trStatus}] ${t.title} (Atanan: ${assignees}) - Son Tarih: ${t.due_date ? new Date(t.due_date).toLocaleDateString() : 'Yok'}`;
    }).join('\n');

    // Eğer çok fazla görev varsa promptu şişirmemek için kesebiliriz
    if (taskDetails.length > 30000) {
      taskDetails = taskDetails.substring(0, 30000) + '\n... (Çok fazla görev var, liste kesildi)';
    }

    // 3. Prompt Hazırla
    const prompt = `Sen uzman bir Proje Yöneticisisin. Aşağıda "${project.name}" projesinin güncel durumu ve görev listesi verilmiştir.

Ekip Üyeleri: ${membersList}
Toplam Görev: ${totalTasks}
Tamamlanan: ${completedTasks}
Devam Eden: ${inProgressTasks}
Yapılacak: ${todoTasks}
Gecikmiş Görev Sayısı: ${overdueTasks.length}

Görev Listesi:
${taskDetails}

Lütfen bu projeyi analiz et ve aşağıdaki bilgileri içeren şık bir "Proje Sağlık Raporu" oluştur:
- Genel Durum Özeti (İyi gidiyor, riskli vs.)
- Darboğazlar ve Gecikmeler (Geciken görevlere dikkat çek)
- Ekip Yükü Dağılımı (Kimde çok iş var, kim boşta)
- Öneriler (Aksiyon alınması gereken 2-3 madde)

ÖNEMLİ KURALLAR:
1. KESİNLİKLE HTML etiketleri (<br>, <strong>, vs.) KULLANMA. Sadece temiz Markdown formatı kullan (## Başlık, **Kalın**, - Liste).
2. Yanıtın başına veya sonuna \`\`\`markdown veya \`\`\`html gibi kod blokları EKLEME. Direkt metni ver.
3. Rapor dilini profesyonel ve tamamen Türkçe yap. Gereksiz veya aşırı boşluklar bırakma.
`;

    // 4. Gemini API Çağrısı
    const ai = new GoogleGenAI({ apiKey: (user as any).gemini_api_key });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const report = response.text;
    if (!report) {
      return NextResponse.json({ error: 'Yapay zeka yanıt üretemedi.' }, { status: 500 });
    }

    // Save report to database
    const savedReport = await prisma.aIReport.create({
      data: {
        project_id: Number(projectId),
        created_by: Number(userId),
        content: report
      }
    });

    return NextResponse.json({ success: true, report: savedReport });

  } catch (error: any) {
    console.error('AI Project Health error:', error);
    if (error.message?.includes('API key not valid')) {
      return NextResponse.json({ error: 'Girdiğiniz API Anahtarı geçersiz. Lütfen ayarlardan kontrol edin.' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Yapay zeka işlemi sırasında bir hata oluştu.' }, { status: 500 });
  }
}
