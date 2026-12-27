export function exerciseOptions(
  extraData?: null | string,
): null | Record<string, unknown> {
  if (!extraData) return {};
  try {
    const value = JSON.parse(extraData);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

export function measuresMinutes(extraData?: null | string) {
  return exerciseOptions(extraData)?.measureInMinutes === true;
}

/** 个人编辑只读预设时仅提交开关。管理员编辑基础值时保留其他扩展属性。 */
export function exerciseMinutePatch(
  original: null | { extraData?: null | string; isReadonly?: number },
  measureInMinutes: boolean,
  scope: 'personal' | 'preset' = 'personal',
) {
  if (measuresMinutes(original?.extraData) === measureInMinutes) return {};
  const options =
    scope === 'personal' && original?.isReadonly === 1
      ? {}
      : exerciseOptions(original?.extraData);
  if (!options) throw new SyntaxError('运动分类扩展配置格式错误');
  return { extraData: JSON.stringify({ ...options, measureInMinutes }) };
}
