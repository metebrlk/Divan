import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import * as bcrypt from 'bcryptjs';
import { createToken, getAuthCookieHeader } from '@/app/lib/auth';

// POST /api/auth/login
export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        team_memberships: {
          include: {
            team: { select: { id: true, name: true } },
            role: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    // Check password
    const passwordValid = await bcrypt.compare(password, user.password_hash);
    if (!passwordValid) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    // Update last_login_at
    await prisma.user.update({
      where: { id: user.id },
      data: { last_login_at: new Date() },
    });

    // JWT token oluştur
    const token = await createToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const userData = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      teams: user.team_memberships.map(m => ({
        team_id: m.team.id,
        name: m.team.name,
        role: m.role.name,
      })),
    };

    // Response ile birlikte HttpOnly cookie set et
    const response = NextResponse.json(userData);
    response.headers.set('Set-Cookie', getAuthCookieHeader(token));
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Error occurred during login.' },
      { status: 500 }
    );
  }
}
