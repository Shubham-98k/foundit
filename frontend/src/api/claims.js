import api from './axios';

export const createClaim = async ({ item, message }) => {
  const response = await api.post('/claims', { item, message });
  return response.data;
};

export const getClaimsByItem = async (itemId) => {
  const response = await api.get(`/claims/item/${itemId}`);
  return response.data;
};

export const getMyClaims = async () => {
  const response = await api.get('/claims/me');
  return response.data;
};

export const updateClaimStatus = async (id, status) => {
  const response = await api.put(`/claims/${id}`, { status });
  return response.data;
};
