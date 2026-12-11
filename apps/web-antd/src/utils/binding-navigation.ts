import { ref } from 'vue';

export const accountBindingWriteRevision = ref(0);
export const accountBindingNavigationRevision = ref(0);
export const accountBindingLocation = {
  path: '/profile',
  query: { tab: 'bind' },
  replace: true,
};

export function isAccountBindingWrite(url?: string, method?: string) {
  const path = url?.split('?')[0];
  return (
    ['delete', 'post', 'put'].includes(method?.toLowerCase() ?? '') &&
    (path === '/userbinds' ||
      /^\/userbinds\/\d+$/.test(path ?? '') ||
      path === '/weread/connection' ||
      path === '/weread/disconnect')
  );
}
