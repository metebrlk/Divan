import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { teamId, projectId, invitedBy, roleId, maxUses } = body;

    if (!teamId || !invitedBy || !roleId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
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
        invited_by: parseInt(invitedBy),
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
