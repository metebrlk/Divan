import { api } from './api';

/** Proje sayfasının veri adresleri: önbellekten okumak ve önceden ısıtmak için tek yer. */
export const projectUrls = (id: string | number) => ({
  project: `/api/projects/${id}`,
  tasks: `/api/projects/${id}/tasks`,
  labels: `/api/projects/${id}/labels`,
  members: `/api/projects/${id}/members`,
  teams: `/api/projects/${id}/teams`,
});

/** Proje kartının üstüne gelinince verisini önceden çeker; tıklayınca sayfa beklemeden açılır. */
export function prefetchProject(id: string | number) {
  api.prefetch(...Object.values(projectUrls(id)));
}
