import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

export async function POST(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const userId = authUser.userId;

    const body = await request.json();
    const { meetingId } = body;

    if (!meetingId) {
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

    // 2. Toplantıyı, Notları ve Proje Üyelerini getir
    const meeting = await prisma.meeting.findUnique({
      where: { id: Number(meetingId) },
      include: {
        project: {
          include: {
            members: {
              include: { user: true }
            }
          }
        },
        personal_notes: true
      }
    });

    if (!meeting) {
      return NextResponse.json({ error: 'Toplantı bulunamadı' }, { status: 404 });
    }
    if (!meeting.project || !meeting.project_id) {
      return NextResponse.json({ error: 'Bu toplantı herhangi bir projeye bağlı olmadığı için görev oluşturulamaz.' }, { status: 400 });
    }

    const notesText = meeting.personal_notes.map(n => `Başlık: ${n.title}\nİçerik: ${n.content}`).join('\n\n');
    
    if (!notesText.trim()) {
      return NextResponse.json({ error: 'Bu toplantı için hiç not bulunamadı. Yapay zeka analiz edemez.' }, { status: 400 });
    }

    const membersList = meeting.project.members.map(m => `- ${m.user.name} (ID: ${m.user.id})`).join('\n');

    // 3. Prompt Hazırla
    const prompt = `Aşağıdaki notlar "${meeting.title}" isimli toplantıdan alınmıştır.
Bu projedeki ekip üyeleri şunlardır:
${membersList}

Görevin, bu notları okuyarak kararlaştırılan "Aksiyon Maddelerini" (yapılacak işleri) bulmak ve bir JSON array olarak dönmektir.

Notlar:
---
${notesText}
---`;

    const responseSchema: Schema = {
      type: Type.ARRAY,
      description: "List of tasks extracted from the meeting notes.",
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: "Kısa görev başlığı" },
          description: { type: Type.STRING, description: "Görev detayı" },
          assignee_id: { type: Type.INTEGER, nullable: true, description: "Görevin atandığı kişinin User ID'si. Eğer bir kişi adı belirtilmemişse veya ekip üyeleri arasında yoksa null yapın." },
        },
        required: ["title", "description", "assignee_id"],
      },
    };

    // 4. Gemini API Çağrısı (Structured Output kullanıyoruz ki JSON dönsün)
    const ai = new GoogleGenAI({ apiKey: (user as any).gemini_api_key });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
      }
    });

    const textOutput = response.text;
    if (!textOutput) {
       return NextResponse.json({ error: 'Yapay zeka yanıt üretemedi.' }, { status: 500 });
    }

    let tasks: any[] = [];
    try {
      tasks = JSON.parse(textOutput);
    } catch(e) {
      return NextResponse.json({ error: 'Yapay zeka geçerli bir format dönemedi.' }, { status: 500 });
    }

    if (!tasks || tasks.length === 0) {
      return NextResponse.json({ error: 'Bu notlarda herhangi bir aksiyon maddesi (görev) bulunamadı.' }, { status: 400 });
    }

    // 5. Bulunan Görevleri Veritabanına Kaydet
    const createdTasks = [];
    for (const t of tasks) {
      const task = await prisma.task.create({
        data: {
          project_id: meeting.project_id,
          created_by: Number(userId),
          title: t.title,
          description: t.description,
          status: 'todo',
        }
      });
      createdTasks.push(task);

      // Atama yap
      if (t.assignee_id) {
        // assign the user if they exist in the project
        const isMember = meeting.project.members.find(m => m.user_id === t.assignee_id);
        if (isMember) {
          await prisma.taskAssignee.create({
            data: {
              task_id: task.id,
              user_id: t.assignee_id
            }
          });
        }
      }
    }

    return NextResponse.json({ success: true, count: tasks.length });

  } catch (error: any) {
    console.error('AI Meeting Tasks error:', error);
    // Hata apiKey geçersizliğinden kaynaklanıyorsa
    if (error.message?.includes('API key not valid')) {
      return NextResponse.json({ error: 'Girdiğiniz API Anahtarı geçersiz. Lütfen ayarlardan kontrol edin.' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Yapay zeka işlemi sırasında bir hata oluştu.' }, { status: 500 });
  }
}
