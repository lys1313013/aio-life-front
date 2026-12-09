export function deviceTypeVisual(icon?: null | string, color?: null | string) {
  return {
    icon: icon?.trim() || 'solar:devices-line-duotone',
    color: color && /^#[\da-f]{6}$/i.test(color) ? color : undefined,
  };
}
