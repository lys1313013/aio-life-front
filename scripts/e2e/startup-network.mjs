import assert from 'node:assert/strict';

// 在导航开始前对每个独立浏览器上下文设置相同的 HTTP/1.1 测试条件。
async function prepare(page, scene) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 60,
    downloadThroughput: 1_000_000,
    uploadThroughput: 250_000,
  });
  await page.addInitScript((scene) => {
    function visible(element) {
      if (
        !element?.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        })
      )
        return false;
      const rect = element.getBoundingClientRect();
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < innerHeight
      );
    }
    function contentReady() {
      if (scene === 'login') {
        return (
          visible(document.querySelector('input[type=password]')) &&
          visible(document.querySelector('button[aria-label=login]:enabled'))
        );
      }
      const thought = document.querySelector(
        '[data-card-key="section.thoughts"] .line-clamp-3',
      );
      if (!visible(thought) || !thought.textContent.includes('首屏测试闪念'))
        return false;
      if (scene === 'home') return true;
      const canvas = document.querySelector('.time-day-page-active canvas');
      if (
        !visible(canvas) ||
        !visible(
          document.querySelector('.time-day-page-active [title="模拟分类"]'),
        )
      )
        return false;
      // 要求图表已经绘出模拟分类的蓝色扇区，不能只等画布挂载。
      const pixels = canvas
        .getContext('2d')
        .getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 2] > 225 && pixels[i] < 80 && pixels[i + 3] > 180)
          return true;
      }
      return false;
    }
    function frame() {
      if (!window.contentAt && contentReady())
        window.contentAt = Math.round(performance.now());
      if (
        window.contentAt &&
        !visible(document.querySelector('#__app-loading__'))
      ) {
        requestAnimationFrame(() => {
          window.visibleAt = Math.round(performance.now());
        });
      } else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }, scene);
}

async function sample(page) {
  await page.waitForFunction(() => window.visibleAt > 0, undefined, {
    timeout: 35_000,
  });
  await page.waitForLoadState('networkidle');
  return page.evaluate(() => {
    const [nav] = performance.getEntriesByType('navigation');
    const files = performance
      .getEntriesByType('resource')
      .filter(
        (r) =>
          r.name.startsWith(`${location.origin}/`) &&
          /\.(?:js|css)$/.test(new URL(r.name).pathname),
      );
    return {
      visible: window.visibleAt,
      content: window.contentAt,
      protocol: nav.nextHopProtocol,
      ttfb: Math.round(nav.responseStart),
      bytes: files.reduce((n, e) => n + e.encodedBodySize, 0),
      count: files.length,
      lastAsset: Math.round(Math.max(...files.map((e) => e.responseEnd))),
    };
  });
}

// 每轮轮换构建顺序。中位数和离散程度可从逐轮 JSON 复算。
export async function compareStartup({
  rounds,
  targets,
  open,
  fixtures,
  state,
}) {
  assert.ok(Number.isSafeInteger(rounds) && rounds > 0);
  const thoughts = fixtures['/home/cards'];
  const time = {
    cardKey: 'section.time',
    title: '时迹',
    icon: 'mdi:clock-outline',
    group: 'section',
    sortOrder: 1,
    isEnabled: 1,
  };
  const categoryId = '9007199254740995';
  fixtures['/timeTrackerCategory/all'] = [
    {
      id: categoryId,
      name: '模拟分类',
      color: '#1680ff',
      icon: 'mdi:clock-outline',
      isTrackTime: 1,
      isEnabled: 1,
    },
  ];
  fixtures['/timeRecord/queryByDateRange'] = [
    {
      id: '9007199254740996',
      categoryId,
      date: new Intl.DateTimeFormat('sv-SE').format(new Date()),
      startMinute: 60,
      endMinute: 119,
      durationMinutes: 60,
      title: '模拟时迹',
      isManual: 1,
    },
  ];
  for (let round = 0; round < rounds; round++) {
    for (const scene of ['login', 'home', 'chart']) {
      for (let pos = 0; pos < targets.length; pos++) {
        const index = (pos + round) % targets.length;
        fixtures['/home/cards'] =
          scene === 'chart' ? [...thoughts, time] : thoughts;
        const page = await open(
          scene === 'login' ? undefined : state,
          targets[index],
          (page) => prepare(page, scene),
        );
        const timings = await sample(page);
        assert.equal(timings.protocol, 'http/1.1');
        assert.ok(timings.ttfb >= 50, '时延限制未生效');
        console.log(JSON.stringify({ round, scene, index, ...timings }));
        await page.context().close();
      }
    }
  }
}
