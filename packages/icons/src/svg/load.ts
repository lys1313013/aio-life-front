import type { IconifyIconStructure } from '@vben-core/icons';

import { addIcon, localIconLoaders } from '@vben-core/icons';

import keypadBackspaceSvg from './icons/keypad-backspace.svg?raw';
import keypadConfirmSvg from './icons/keypad-confirm.svg?raw';
import pecDeckSvg from './icons/pec-deck.svg?raw';
import wereadSvg from './icons/weread.svg?raw';

loadSvgIcons();

function parseSvg(svgData: string): IconifyIconStructure {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(svgData, 'image/svg+xml');
  const svgElement = xmlDoc.documentElement;

  // 提取 SVG 根元素的关键样式属性
  const getAttrs = (el: Element, attrs: string[]) =>
    attrs
      .map((attr) =>
        el.hasAttribute(attr) ? `${attr}="${el.getAttribute(attr)}"` : '',
      )
      .filter(Boolean)
      .join(' ');

  const rootAttrs = getAttrs(svgElement, [
    'fill',
    'stroke',
    'fill-rule',
    'stroke-width',
  ]);

  const svgContent = [...svgElement.childNodes]
    .filter((node) => node.nodeType === Node.ELEMENT_NODE)
    .map((node) => new XMLSerializer().serializeToString(node))
    .join('');
  // 若根有属性，用一个 g 标签包裹内容并继承属性
  const body = rootAttrs ? `<g ${rootAttrs}>${svgContent}</g>` : svgContent;

  const viewBoxValue = svgElement.getAttribute('viewBox') || '';
  const [left, top, width, height] = viewBoxValue.split(' ').map((val) => {
    const num = Number(val);
    return Number.isNaN(num) ? undefined : num;
  });

  return {
    body,
    height,
    left,
    top,
    width,
  };
}

/**
 * 自定义的svg图片转化为组件
 * @example ./svg/avatar.svg
 * <Icon icon="svg:avatar"></Icon>
 */
function loadSvgIcons() {
  // 显式依赖保证新增品牌图标在开发服务器的 glob 缓存中也能加载。
  addIcon('svg:weread', parseSvg(wereadSvg));
  addIcon('svg:keypad-backspace', parseSvg(keypadBackspaceSvg));
  addIcon('svg:keypad-confirm', parseSvg(keypadConfirmSvg));
  addIcon('svg:pec-deck', parseSvg(pecDeckSvg));

  // 头像仅在工作台等视图出现，按需下载和解析。业务图标仍同步注册。
  const avatars = import.meta.glob<string>('./icons/avatar-*.svg', {
    import: 'default',
    query: '?raw',
  });
  for (const [path, load] of Object.entries(avatars)) {
    const icon = `svg:${path.slice('./icons/'.length, -4)}`;
    localIconLoaders.set(icon, async () => {
      addIcon(icon, parseSvg(await load()));
    });
  }

  const icons = import.meta.glob<string>(
    [
      './icons/*.svg',
      '!./icons/avatar-*.svg',
      '!./icons/{keypad-backspace,keypad-confirm,pec-deck,weread}.svg',
    ],
    { eager: true, import: 'default', query: '?raw' },
  );
  for (const [path, svg] of Object.entries(icons)) {
    addIcon(`svg:${path.slice('./icons/'.length, -4)}`, parseSvg(svg));
  }
}
