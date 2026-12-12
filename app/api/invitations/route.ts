import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasTeamPermission, hasProjectPermission } from '@/app/lib/permissions';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const invitedBy = authUser.userId;

    const body = await request.json();
    const { teamId, projectId, roleId, maxUses } = body;

    if (!teamId || !roleId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // Davet bağlantısı oluşturmak için ekipte (veya projede) member.invite yetkisi gerekir
    const canInvite =
      (await hasTeamPermission(invitedBy, parseInt(teamId), 'member.invite')) ||
      (projectId ? await hasProjectPermission(invitedBy, parseInt(projectId), 'member.invite') : false);
    if (!canInvite) {
      return NextResponse.json({ error: 'Davet oluşturma yetkiniz yok' }, { status: 403 });
    }

    // Generate a unique token
    const token = crypto.randomBytes(32).toString('hex');

    // Token expires in 7 days
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Save invitation
    const invitation = await prisma.invitation.create({
      data: {
        team_id: parseInt(teamId),
        project_id: projectId ? parseInt(projectId) : null,
        invited_by: invitedBy,
        role_id: parseInt(roleId),
        max_uses: maxUses ? parseInt(maxUses) : 1,
        token,
        expires_at: expiresAt,
      },
    });

    // Construct the invite URL dynamically based on the current request host
    const host = request.headers.get('host') || 'localhost:3000';
    const protocol = request.headers.get('x-forwarded-proto') || 'http';
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${protocol}://${host}`;
    const inviteUrl = `${baseUrl}/invite/${token}`;

    return NextResponse.json({ ...invitation, inviteUrl }, { status: 201 });
  } catch (error) {
    console.error('Error creating invitation:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
