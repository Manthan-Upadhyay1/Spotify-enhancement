import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';

export function useLibrary() {
  return useQuery({
    queryKey: ['library'],
    queryFn: async () => (await api.get('/library')).data,
  });
}
