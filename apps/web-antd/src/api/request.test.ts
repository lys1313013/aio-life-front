import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBusinessSection } from '#/composables/useBusinessSection';

import { requestClient } from './request';
import { readStorageObject } from './system/storage';

const mocks = vi.hoisted(() => ({
  accessToken: 'fixture-token',
  isAccessChecked: false,
  error: vi.fn(),
  logout: vi.fn(),
  setAccessToken: vi.fn(),
  setLoginExpired: vi.fn(),
  triggerUnlock: vi.fn(),
}));

vi.mock('@vben/hooks', () => ({ useAppConfig: () => ({ apiURL: '/api' }) }));
vi.mock('@vben/locales', () => ({ $t: (key: string) => key }));
vi.mock('@vben/preferences', () => ({
  preferences: {
    app: {
      enableRefreshToken: false,
      locale: 'zh-CN',
      loginExpiredMode: 'modal',
    },
  },
}));
vi.mock('@vben/stores', () => ({
  useUserStore: () => ({ userInfo: { id: '1' } }),
  useAccessStore: () => ({
    accessMenus: [{ path: '/record/memo', menuId: '1' }],
    get accessToken() {
      return mocks.accessToken;
    },
    isAccessChecked: mocks.isAccessChecked,
    setAccessToken: mocks.setAccessToken,
    setLoginExpired: mocks.setLoginExpired,
  }),
}));
vi.mock('ant-design-vue', () => ({ message: { error: mocks.error } }));
vi.mock('#/store', () => ({ useAuthStore: () => ({ logout: mocks.logout }) }));
vi.mock('#/store/secondary-lock', () => ({
  useSecondaryLockStore: () => ({
    loaded: true,
    loadLockedMenus: vi.fn(),
    isMenuLocked: () => false,
    unlockedPaths: new Set<string>(),
    triggerUnlock: mocks.triggerUnlock,
  }),
}));
vi.mock('#/store/menu-visuals', () => ({
  useMenuVisualsStore: () => ({
    cardMenu: () => ({ menuId: '1' }),
    load: vi.fn(),
  }),
}));
vi.mock('./core/auth', () => ({ refreshTokenApi: vi.fn() }));

function respond(data: unknown, status = 200) {
  requestClient.instance.defaults.adapter = async (config) => {
    const response = { config, data, headers: {}, status, statusText: '' };
    if (status >= 400) {
      throw Object.assign(new Error('HTTP request failed'), {
        config,
        response,
      });
    }
    return response;
  };
}

describe('统一响应协议', () => {
  beforeEach(() => vi.clearAllMocks());

  it('数字 0 解包业务数据，保留长 ID 和空响应', async () => {
    const data = { id: '9223372036854775807' };
    respond({ code: 0, message: null, data });
    expect(await requestClient.get('/record')).toEqual(data);
    respond({ code: 0, message: null, data: null });
    expect(await requestClient.post('/save')).toBeNull();
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it('业务失败在 HTTP 200 和 HTTP 400 时都读取 message', async () => {
    for (const status of [200, 400]) {
      respond({ code: 100_400, message: '参数错误', data: null }, status);
      await expect(requestClient.post('/save')).rejects.toBeDefined();
      expect(mocks.error).toHaveBeenLastCalledWith({
        content: '参数错误',
        key: 'global-request-error',
      });
    }
  });

  it('数字二级锁触发解锁并避免重复错误提示', async () => {
    respond({
      code: 2001,
      message: '需要二级密码验证',
      data: { menuPath: '/finance' },
    });
    await expect(requestClient.get('/finance/query')).rejects.toBeDefined();
    expect(mocks.triggerUnlock).toHaveBeenCalledExactlyOnceWith(
      '/finance',
      false,
    );
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it('HTTP 拒绝保留原始 JSON 异常契约', async () => {
    const body = { code: 100_400, message: '无权访问', data: null };
    respond(body, 403);
    await expect(requestClient.get('/home/sections/memo')).rejects.toBe(body);
  });

  it.each(['403', 'empty403', '2001', 'timeout'])(
    '首页已有内容经业务客户端刷新后处理 %s',
    async (failure) => {
      const data = { items: [{ title: '已显示' }], refreshInterval: 0 };
      respond({ code: 0, message: null, data });
      let card!: ReturnType<typeof useBusinessSection<'memo'>>;
      const wrapper = mount(
        defineComponent({
          setup() {
            card = useBusinessSection('memo');
            return () => null;
          },
        }),
      );
      try {
        await flushPromises();
        expect(card.data.value).toEqual(data);
        if (failure === '403') {
          respond({ code: 100_400, message: '无权访问', data: null }, 403);
        } else if (failure === 'empty403') {
          respond('', 403);
        } else if (failure === '2001') {
          respond({ code: 2001, data: { menuPath: '/record' } });
        } else {
          requestClient.instance.defaults.adapter = async () => {
            throw new Error('timeout');
          };
        }
        await card.load();
        if (failure === 'timeout') {
          expect(card.data.value).toEqual(data);
          expect(card.failed.value).toBe(true);
          respond({ code: 0, data: { items: [], refreshInterval: 0 } });
          await card.load();
          expect(card.data.value?.items).toEqual([]);
        } else {
          expect(card.data.value).toBeNull();
          expect(card.available.value).toBe(failure === '2001');
          expect(card.locked.value).toBe(failure === '2001');
          if (failure === '2001') {
            expect(mocks.triggerUnlock).toHaveBeenCalledExactlyOnceWith(
              '/record',
              false,
            );
          }
        }
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('字符串码和旧协议不能被当成成功', async () => {
    for (const body of [
      { code: '0', data: {} },
      { rscode: '0', result: null, data: {} },
    ]) {
      respond(body);
      await expect(requestClient.post('/save')).rejects.toBeDefined();
    }
  });

  it('会话过期的 JSON 401 继续触发重新登录', async () => {
    respond({ code: 401, message: '登录已过期，请重新登录', data: null }, 401);
    await expect(requestClient.get('/user/info')).rejects.toBeDefined();
    expect(mocks.setAccessToken).toHaveBeenCalledWith(null);
    expect(mocks.logout).toHaveBeenCalledOnce();
  });
});

describe('管理员存储预览', () => {
  const fetchImage = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.accessToken = 'fixture-token';
    mocks.isAccessChecked = true;
    fetchImage.mockReset();
    vi.stubGlobal('fetch', fetchImage);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('只请求内部图片接口，不带 Cookie，不跟随重定向', async () => {
    const key = 'https://external.example/a b&c.png';
    fetchImage.mockResolvedValueOnce(
      new Response('image', { headers: { 'Content-Type': 'image/png' } }),
    );
    await expect(readStorageObject(key)).resolves.toMatchObject({
      type: 'image/png',
    });
    expect(fetchImage).toHaveBeenCalledOnce();
    const request = fetchImage.mock.calls[0]![0] as Request;
    const url = new URL(request.url);
    expect(url.origin).toBe(window.location.origin);
    expect(url.pathname).toBe('/api/system/storage/preview');
    expect([...url.searchParams]).toEqual([['key', key]]);
    expect(request.headers.get('Authorization')).toBe('Bearer fixture-token');
    expect(request.credentials).toBe('omit');
    expect(request.redirect).toBe('error');
    expect(request.referrerPolicy).toBe('no-referrer');
    expect(mocks.logout).not.toHaveBeenCalled();
  });

  it('当前会话的 HTTP 401 触发统一重新登录弹窗', async () => {
    fetchImage.mockResolvedValueOnce(
      new Response('登录已过期', { status: 401 }),
    );
    await expect(readStorageObject('assets/a.png')).rejects.toBeDefined();
    expect(mocks.setAccessToken).toHaveBeenCalledExactlyOnceWith(null);
    expect(mocks.setLoginExpired).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('切换账号后才收到的旧 401 不会退出当前账号', async () => {
    fetchImage.mockImplementationOnce(async () => {
      mocks.accessToken = 'next-account';
      return new Response(null, { status: 401 });
    });
    await expect(readStorageObject('assets/a.png')).rejects.toThrow(
      '登录状态已变化',
    );
    expect(mocks.setAccessToken).not.toHaveBeenCalled();
    expect(mocks.setLoginExpired).not.toHaveBeenCalled();
    expect(mocks.logout).not.toHaveBeenCalled();
  });
});
