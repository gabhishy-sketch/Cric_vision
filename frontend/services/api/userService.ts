import api from '@/services/api';

export const userService = {
  searchUsers: (query: string) => api.get(`/api/users/search?q=${query}`)
};
