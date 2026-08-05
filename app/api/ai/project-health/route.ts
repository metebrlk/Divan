import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { GoogleGenAI } from '@google/genai';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { projectId, userId } = body;

    if (!projectId || !userId) {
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

    let taskDetails = project.tasks.map(t => {
      const assignees = t.assignees.map(a => a.user.name).join(', ') || 'Atanmamış';
      return `- [${t.status.toUpperCase()}] ${t.title} (Atanan: ${assignees}) - Son Tarih: ${t.due_date ? new Date(t.due_date).toLocaleDateString() : 'Yok'}`;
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

Lütfen bu projeyi analiz et ve aşağıdaki HTML formatında şık bir "Proje Sağlık Raporu" oluştur:
- Genel Durum Özeti (İyi gidiyor, riskli vs.)
- Darboğazlar ve Gecikmeler (Overdue görevlere dikkat çek)
- Ekip Yükü Dağılımı (Kimde çok iş var, kim boşta)
- Öneriler (Aksiyon alınması gereken 2-3 madde)

HTML tagleri kullan (<br>, <strong>, <ul>, <li>, <h3> vs.). Rapor dilini profesyonel ve Türkçe yap. Markdown işaretleri KULLANMA, sadece saf HTML text dön.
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

    return NextResponse.json({ success: true, report });

  } catch (error: any) {
    console.error('AI Project Health error:', error);
    if (error.message?.includes('API key not valid')) {
      return NextResponse.json({ error: 'Girdiğiniz API Anahtarı geçersiz. Lütfen ayarlardan kontrol edin.' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Yapay zeka işlemi sırasında bir hata oluştu.' }, { status: 500 });
  }
}
