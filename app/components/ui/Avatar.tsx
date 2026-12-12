import { avatarColor, initials } from '@/app/lib/client/format';

interface AvatarProps {
  user: { id?: number; name?: string | null } | null | undefined;
  size?: number;
  title?: string;
}

export default function Avatar({ user, size = 32, title }: AvatarProps) {
  return (
    <span
      title={title ?? user?.name ?? undefined}
      style={{
        width: size,
        height: size,
        minWidth: size,
        borderRadius: '50%',
        background: avatarColor(user?.id ?? user?.name ?? ''),
        color: '#fff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.max(10, Math.round(size * 0.38)),
        fontWeight: 600,
        border: '2px solid var(--bg-secondary)',
      }}
    >
      {initials(user?.name)}
    </span>
  );
}
