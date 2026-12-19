import icons from './anniversary-icons.json';
import { createAnniversaryPicker } from './anniversary-picker';

export const anniversaryIconPresets = icons.base.filter((item) => item.quick);
export const defaultAnniversaryIcon = anniversaryIconPresets[0]!.icon;
export const anniversaryPicker = createAnniversaryPicker(icons);

export function anniversaryOption(icon?: string) {
  return anniversaryPicker.byValue.get(icon || defaultAnniversaryIcon);
}
