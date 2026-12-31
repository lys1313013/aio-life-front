import { EXERCISE_ICON_PRESETS } from './dict-category';

interface DictIconPreset {
  icon: string;
  label: string;
}

const DEFAULT_ICONS: DictIconPreset[] = [
  { icon: 'mdi:tag', label: '标签' },
  { icon: 'mdi:folder', label: '分类' },
  { icon: 'mdi:star', label: '星标' },
  { icon: 'mdi:bookmark', label: '收藏' },
];

const DICT_ICON_PRESETS: Record<string, DictIconPreset[]> = {
  exercise_type: EXERCISE_ICON_PRESETS,
  device_type: [
    { icon: 'svg:device-smartphone', label: '手机' },
    { icon: 'svg:device-laptop', label: '电脑' },
    { icon: 'svg:ipad', label: '平板电脑' },
    { icon: 'solar:watch-round-line-duotone', label: '手表' },
    { icon: 'svg:device-monitor', label: '显示器' },
    { icon: 'solar:mouse-line-duotone', label: '鼠标' },
    { icon: 'solar:keyboard-line-duotone', label: '键盘' },
    { icon: 'solar:headphones-round-sound-line-duotone', label: '耳机' },
    { icon: 'solar:devices-line-duotone', label: '其他' },
    { icon: 'solar:speaker-minimalistic-line-duotone', label: '音箱' },
    { icon: 'solar:camera-line-duotone', label: '相机' },
    {
      icon: 'solar:book-bookmark-minimalistic-line-duotone',
      label: '电子阅读器',
    },
    { icon: 'solar:gamepad-minimalistic-line-duotone', label: '游戏主机' },
    { icon: 'solar:gameboy-line-duotone', label: '游戏掌机' },
    { icon: 'solar:gamepad-line-duotone', label: '游戏手柄' },
    { icon: 'svg:device-vr-headset', label: 'VR / AR 设备' },
    { icon: 'solar:wi-fi-router-line-duotone', label: '路由器' },
    { icon: 'solar:flash-drive-line-duotone', label: 'U 盘' },
    { icon: 'solar:tv-line-duotone', label: '电视' },
    { icon: 'solar:projector-line-duotone', label: '投影仪' },
    { icon: 'solar:remote-controller-2-line-duotone', label: '电视盒子' },
    { icon: 'solar:plug-circle-line-duotone', label: '充电器' },
    { icon: 'solar:battery-charge-minimalistic-line-duotone', label: '充电宝' },
  ],
  exp_type: [
    { icon: 'mdi:food', label: '餐饮' },
    { icon: 'mdi:cart', label: '购物' },
    { icon: 'mdi:bus', label: '公共交通' },
    { icon: 'mdi:car', label: '用车' },
    { icon: 'mdi:home', label: '住房' },
    { icon: 'mdi:medical-bag', label: '医疗' },
    { icon: 'mdi:school', label: '教育' },
    { icon: 'mdi:movie', label: '娱乐' },
    { icon: 'mdi:airplane', label: '旅行' },
    { icon: 'mdi:tshirt-crew', label: '服饰' },
    { icon: 'mdi:phone', label: '通信' },
    { icon: 'mdi:gift', label: '礼物' },
    { icon: 'mdi:paw', label: '宠物' },
    { icon: 'mdi:lightning-bolt', label: '电费' },
    { icon: 'mdi:water', label: '水费' },
    { icon: 'mdi:tools', label: '维修' },
  ],
  income_type: [
    { icon: 'mdi:briefcase', label: '工资' },
    { icon: 'mdi:medal', label: '奖金' },
    { icon: 'mdi:laptop', label: '兼职' },
    { icon: 'mdi:chart-line', label: '投资收益' },
    { icon: 'mdi:bank', label: '利息' },
    { icon: 'mdi:gift', label: '红包' },
    { icon: 'mdi:cash-refund', label: '退款' },
    { icon: 'mdi:home', label: '租金收入' },
    { icon: 'mdi:store', label: '经营收入' },
    { icon: 'mdi:hand-coin', label: '补贴' },
    { icon: 'mdi:copyright', label: '稿费版权' },
    { icon: 'mdi:cash-plus', label: '其他收入' },
  ],
  pay_type: [
    { icon: 'mdi:cash', label: '现金' },
    { icon: 'mdi:bank', label: '银行账户' },
    { icon: 'mdi:credit-card-outline', label: '银行卡' },
    { icon: 'mdi:credit-card', label: '信用卡' },
    { icon: 'mdi:wallet', label: '钱包' },
    { icon: 'mdi:cellphone-nfc', label: '手机支付' },
    { icon: 'mdi:qrcode-scan', label: '扫码支付' },
    { icon: 'mdi:bank-transfer', label: '银行转账' },
    { icon: 'ant-design:alipay-outlined', label: '支付宝' },
    { icon: 'ant-design:wechat-outlined', label: '微信支付' },
    { icon: 'svg:cloud-quickpass', label: '云闪付' },
  ],
};

export function getDictIconPresets(dictType: string): DictIconPreset[] {
  return Object.hasOwn(DICT_ICON_PRESETS, dictType)
    ? DICT_ICON_PRESETS[dictType]!
    : DEFAULT_ICONS;
}
