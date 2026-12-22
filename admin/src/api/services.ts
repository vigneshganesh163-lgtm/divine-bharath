import { adminApiRequest } from './client';

export type ServiceStatus = 'ACTIVE' | 'ENQUIRY_ONLY' | 'COMING_SOON' | 'HIDDEN';

export interface AdminServiceItem {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  introContent: string | null;
  status: ServiceStatus;
  enquiryEnabled: boolean;
  isPubliclyVisible: boolean;
  isRelease1Functional: boolean;
  publicExperienceType: string;
  externalPagePath: string | null;
  displayOrder: number;
  offeringsCount: number;
  enquiriesCount: number;
  updatedAt: string;
}

export interface UpdateServicePayload {
  shortDescription?: string;
  introContent?: string | null;
  status?: ServiceStatus;
  enquiryEnabled?: boolean;
  displayOrder?: number;
}

export async function fetchAdminServices(
  accessToken: string,
  signal?: AbortSignal
): Promise<AdminServiceItem[]> {
  return adminApiRequest<AdminServiceItem[]>('/admin/services', {
    accessToken,
    signal
  });
}

export async function updateAdminService(
  accessToken: string,
  id: string,
  payload: UpdateServicePayload
): Promise<AdminServiceItem> {
  return adminApiRequest<AdminServiceItem>(`/admin/services/${id}`, {
    method: 'PATCH',
    accessToken,
    body: payload
  });
}

export async function reorderAdminServices(
  accessToken: string,
  items: { id: string; displayOrder: number }[]
): Promise<AdminServiceItem[]> {
  return adminApiRequest<AdminServiceItem[]>('/admin/services/reorder', {
    method: 'PUT',
    accessToken,
    body: { items }
  });
}
