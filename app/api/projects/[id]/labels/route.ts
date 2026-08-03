import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET /api/projects/[id]/labels — Fetch labels for a project
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    if (!projectId) return NextResponse.json({ error: 'Geçersiz proje ID' }, { status: 400 });

    const labels = await prisma.label.findMany({
      where: { project_id: projectId },
      orderBy: { name: 'asc' }
    });

    return NextResponse.json(labels);
  } catch (error) {
    console.error('Etiketleri getirirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// POST /api/projects/[id]/labels — Create a new label for a project
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    if (!projectId) return NextResponse.json({ error: 'Geçersiz proje ID' }, { status: 400 });

    const body = await request.json();
    const { name, color } = body;

    if (!name) {
      return NextResponse.json({ error: 'Etiket adı zorunludur' }, { status: 400 });
    }

    const label = await prisma.label.create({
      data: {
        project_id: projectId,
        name,
        color: color || '#6366f1',
      },
    });

    return NextResponse.json(label, { status: 201 });
  } catch (error) {
    console.error('Etiket oluştururken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
