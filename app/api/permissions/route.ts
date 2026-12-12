import { PERMISSIONS } from '@/app/lib/roles';

// GET /api/permissions — tanımlı yetki anahtarları ve Türkçe etiketleri
export function GET() {
  return Response.json(Object.entries(PERMISSIONS).map(([permission_key, label]) => ({ permission_key, label })));
}
