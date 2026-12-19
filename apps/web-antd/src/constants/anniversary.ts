import icons from './anniversary-icons.json';

export const anniversaryIconPresets = icons.presets;
export const defaultAnniversaryIcon = anniversaryIconPresets[0]!.icon;

// 已选图标继续回显，编辑器只展示精选项。
const names = new Map(
  [...icons.presets, ...icons.displayOnly].map(({ icon, name }) => [
    icon,
    name,
  ]),
);

export function anniversaryIconName(icon?: string) {
  return names.get(icon || defaultAnniversaryIcon);
}
