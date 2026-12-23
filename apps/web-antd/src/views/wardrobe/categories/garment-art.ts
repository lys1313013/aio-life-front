// 与移动端 garment-preview.ts 共用同一套衣物款式与配色，仅匹配未改图标的预设。
export function garmentPreview(name: string, icon: null | string, root: boolean) {
  const designs: Record<string, Garment> = root ? headings : garments;
  const design = Object.hasOwn(designs, name) ? designs[name] : undefined;
  if (!design || icon !== design[0]) return '';
  const [, tone, drawing] = design;
  const [light, shade, edge] = fabric[tone];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
    <defs><linearGradient id="cloth" x2=".7" y2="1">
      <stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${shade}"/>
    </linearGradient></defs>
    <g fill="url(#cloth)" stroke="${edge}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${drawing}</g>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// 每块面料的亮面、暗面和滚边。图案采用同一 48 × 48 画布，不随界面深浅换色。
const fabric = {
  blue: ['#a6d3ff', '#619bea', '#477fc9'],
  denim: ['#799ed2', '#456da9', '#365b91'],
  sky: ['#e0f2ff', '#a9cdeb', '#789fc7'],
  navy: ['#7a8da8', '#43536c', '#37465d'],
  slate: ['#d4dce6', '#95a4bc', '#71839d'],
  oat: ['#fff2dd', '#e6cdb0', '#c09e7b'],
  tan: ['#eac59d', '#bf8a60', '#a36e4a'],
  saffron: ['#ffe8a5', '#f3b75e', '#d4913f'],
  clay: ['#ffb596', '#df7960', '#c2634e'],
  rose: ['#ffd3da', '#ed99a9', '#cc7689'],
  berry: ['#e79ca8', '#bc5b72', '#99445e'],
  lilac: ['#ded2ff', '#aa94dc', '#8873bf'],
  sage: ['#c9d4b6', '#90a37b', '#708363'],
  teal: ['#a8decc', '#60b4a1', '#479584'],
};

type Garment = [icon: string, tone: keyof typeof fabric, drawing: string];

function cut(path: string) {
  return `<path d="${path}"/>`;
}
function panel(path: string, fill = '#35415b', opacity = .15) {
  return `<path d="${path}" fill="${fill}" opacity="${opacity}" stroke="none"/>`;
}
function seam(path: string, width = 1, opacity = .8) {
  return `<path d="${path}" fill="none" stroke-width="${width}" opacity="${opacity}"/>`;
}
function trim(path: string, width = 1.6, opacity = .8) {
  return `<path d="${path}" fill="none" stroke="#fff" stroke-width="${width}" opacity="${opacity}"/>`;
}

// 上装共用衣身，在领口、袖口、门襟上区分版型。
const shortSleeve = cut('M17 6 9 9Q7 10 6 12L2 21 10 25 13 20 12 41Q24 43 36 41L35 20 38 25 46 21 42 12Q41 10 39 9L31 6Q24 10 17 6Z')
  + panel('M13 13 9 24 10 25 13 20 12 41 16 41Z M35 13 39 24 38 25 35 20 36 41 33 41Z')
  + seam('M13 39Q24 41 35 39M3 19 11 23M37 23 45 19');
const longSleeve = cut('M17 6 10 9Q7 10 6 16L3 38 10 40 13 23 12 42Q24 44 36 42L35 23 38 40 45 38 42 16Q41 10 38 9L31 6Q24 9 17 6Z')
  + panel('M13 14 8 39 10 40 13 23 12 42 16 42Z M35 14 40 39 38 40 35 23 36 42 32 42Z')
  + seam('M4 34 10 36M38 36 44 34M13 39Q24 41 35 39');
const crew = panel('M17 6Q24 10 31 6Q24 18 17 6Z', '#26354a', .28) + seam('M16 7Q24 20 32 7', 1.5);
const collar = panel('M17 6 20 4H28L31 6 24 14Z', '#32405d', .36)
  + cut('M17 6 20 4 24 12 18 15Z M31 6 28 4 24 12 30 15Z');
const buttons = trim('M24 17v.1m0 6v.1m0 6v.1m0 6v.1', 2.3, .95);
const pocket = panel('M27 17H33V22L30 24 27 22Z', '#fff', .35) + seam('M27 17H33V22L30 24 27 22Z');
const hood = cut('M15 9Q14 2 24 2T33 9L24 16Z')
  + panel('M17 9Q24 3 31 9L24 15Z', '#30435e', .35) + seam('M16 10 24 15 32 10')
  + trim('M21 14V22M27 14V20');
const hoodie = longSleeve + hood + panel('M18 27H30L34 34V36H14V34Z', '#fff', .22)
  + seam('M15 34 18 27H30L33 34M15 36H33');
const vest = cut('M16 5H19Q19 15 24 15T29 5H33L34 14Q35 18 38 19L36 42Q24 44 12 42L10 19Q15 17 15 5Z')
  + seam('M17 6Q17 17 24 17T31 6M12 39Q24 41 36 39')
  + panel('M11 20 15 24 16 42H12Z M37 20 33 24 32 42H36Z');
const camisole = seam('M13 19 16 6Q17 4 18 6L19 15M35 19 32 6Q31 4 30 6L29 15', 2, 1)
  + cut('M13 15 18 12Q24 18 30 12L35 15 34 25 38 41Q24 45 10 41L14 25Z')
  + panel('M14 23 11 41 17 42Z M34 23 37 41 31 42Z') + trim('M18 14Q24 20 30 14');
const knit = seam('M16 18V37M20 18V37M24 18V37M28 18V37M32 18V37', 1, .4);
const pullover = longSleeve + crew + trim('M13 18 17 21 20 18 24 21 28 18 31 21 35 18M14 24H34', 2.4)
  + seam('M14 27H34M8 21 11 22M37 22 40 21', 1.5);
const cardigan = longSleeve + panel('M17 6 24 23 31 6Q24 9 17 6Z', '#fff', .8)
  + seam('M17 6 24 23 31 6M24 23V42', 2) + trim('M24 26v.1m0 5v.1m0 5v.1', 2.4)
  + seam('M15 28H21V34Q18 36 15 34Z M27 28H33V34Q30 36 27 34Z');
const blouse = cut('M17 6Q6 8 3 17L6 27 13 25 14 30 11 41Q24 44 37 41L34 30 35 25 42 27 45 17Q42 8 31 6Q24 15 17 6Z')
  + panel('M14 13 7 26 13 25 14 30 11 41 17 42Z M34 13 41 26 35 25 34 30 37 41 31 42Z')
  + trim('M17 8Q24 18 31 8M15 30H33')
  + cut('M24 13Q15 6 17 16L24 13 31 16Q33 6 24 13Z') + seam('M24 13 21 22M24 13 27 20');
const bandeau = cut('M7 14Q15 10 24 16Q33 10 41 14L38 34Q24 37 10 34Z')
  + panel('M8 16 23 21 10 19Z M40 16 25 21 38 19Z M9 27 23 25 10 30Z M39 27 25 25 38 30Z')
  + seam('M24 17Q22 22 24 27M10 31Q24 34 38 31');

// 下装的裤长、裤脚宽度和腰头分别绘制。
const waistband = seam('M12 9H36M24 9V18M21 9V15L24 17') + trim('M24 6v.1', 2.4);
const jeans = cut('M12 4H36L37 15 35 44H26L24 20 22 44H13L11 15Z') + waistband
  + panel('M24 19 18 44H22Z M24 19 30 44H26Z')
  + trim('M12 15Q18 15 18 10M30 10Q30 15 36 15M14 40H21M27 40H34', 1.5)
  + seam('M16 4V9M32 4V9M14 17 15 38M34 17 33 38');
const chinos = cut('M12 5H36L38 16 34 44 26 43 24 19 22 43 14 44 10 16Z') + waistband
  + seam('M18 9 11 18M30 9 37 18M17 18 18 40M31 18 30 40')
  + panel('M24 19 18 43H22Z M24 19 30 43H26Z');
const skirt = cut('M14 7H34L36 16 44 37Q24 45 4 37L12 16Z') + seam('M13 12H35M6 34Q24 41 42 34')
  + panel('M16 14 10 39 16 40Z M32 14 38 39 32 40Z M23 13 21 41H26Z')
  + trim('M19 15 17 36M29 15 31 36', 1.5, .55);
const shorts = cut('M9 8H39L43 38 27 40 24 26 21 40 5 38Z')
  + panel('M24 25 16 39 21 40Z M24 25 32 39 27 40Z')
  + seam('M9 13H39M16 14 8 22M32 14 40 22M6 35 21 37M27 37 42 35')
  + trim('M24 13 20 20M24 13 27 18');
const trousers = cut('M12 4H36L38 44H26L24 19 22 44H10Z') + waistband
  + panel('M18 12 22 44H18Z M30 12 26 44H30Z') + seam('M17 12 16 42M31 12 32 42');
const joggers = cut('M12 4H36L38 18 34 39 33 44H26L25 39 24 20 23 39 22 44H15L14 39 10 18Z')
  + seam('M12 9H36M18 12 12 18M30 12 36 18M14 39H23M25 39H34')
  + trim('M23 10 20 17M25 10 27 15') + panel('M24 20 19 39H23Z M24 20 29 39H25Z');
const loungePants = cut('M11 4H37L39 43H26L24 21 22 43H9Z')
  + trim('M16 10V42M32 10V42M11 18H37M10 27H23M25 27H38M10 36H22M26 36H38', 2, .58)
  + seam('M11 9H37M24 9 20 15M24 9 27 14M10 40H22M26 40H38', 1.4);
const cargo = trousers + cut('M9 19H18V29H9Z M30 19H39V29H30Z') + seam('M9 22H18M30 22H39');
const leggings = cut('M13 4H35L37 13 33 28 32 44H26L24 17 22 44H16L15 28 11 13Z') + seam('M12 10Q24 13 36 10')
  + panel('M12 12 16 29 17 44H20L17 14Z M36 12 32 29 31 44H28L31 14Z');
const wide = cut('M12 4H36L42 43Q34 45 25 44L24 22 23 44Q14 45 6 43Z') + waistband
  + panel('M17 10 11 44H16Z M31 10 37 44H32Z') + seam('M20 11 18 39M28 11 30 39');
const overalls = cut('M13 2H17L18 11H30L31 2H35V15L38 18 36 45H26L24 26 22 45H12L10 18 13 15Z')
  + seam('M11 21H37M20 13H28V18L24 20 20 18Z')
  + trim('M16 13v.1M32 13v.1M13 42H21M27 42H35', 2);
const culottes = cut('M12 7H36L43 38 26 41 24 28 22 41 5 38Z') + seam('M12 12H36M24 12V25')
  + panel('M17 13 11 39 17 40Z M31 13 37 39 31 40Z');
const cropped = cut('M12 5H36L37 14 35 38H26L24 19 22 38H13L11 14Z') + waistband
  + trim('M14 35H21M27 35H34', 3) + seam('M17 10 12 16M31 10 36 16');

// 鞋履以侧面区分鞋帮、鞋底和后跟。
const trainer = cut('M6 13Q11 19 18 16L21 10 32 21Q34 23 41 24Q46 25 45 33L38 36H5Q2 35 3 30Z')
  + panel('M4 26 7 17 16 24 26 21 33 27 39 24 45 28 44 33H4Z')
  + trim('M5 31Q37 35 44 30', 4, .95)
  + seam('M4 28Q36 32 45 27M15 29 24 21 31 29')
  + trim('M19 15 23 13M22 18 26 16M25 21 29 19');
const oxford = cut('M5 16Q12 20 17 18L22 14 30 22Q34 24 41 25 46 26 45 34H5Q2 26 5 16Z')
  + panel('M4 30H45V34H18L15 36H4Z', '#36384c', .75)
  + seam('M11 19Q14 29 24 29M34 24 32 30M5 28H13') + trim('M20 18 24 17M22 21 26 20M24 24 28 23', 1.2);
const mule = cut('M4 30Q12 31 18 26L21 18Q25 12 34 20Q46 22 45 32L39 35H6Q2 34 4 30Z')
  + panel('M17 27 21 18Q28 15 30 29Z') + trim('M5 31Q35 34 44 30', 2.5) + seam('M25 16Q32 16 34 28');
const flatShoe = cut('M5 18Q12 27 23 26L32 22Q45 22 45 31 41 35 5 34 1 29 5 18Z')
  + seam('M4 31Q34 33 44 30') + trim('M32 24Q31 28 37 26', 2);
const boot = cut('M10 4H30Q27 16 29 25L33 30 41 33Q45 35 44 42H22L17 40 16 43H7L8 33Q14 17 10 4Z')
  + panel('M11 4 15 25 9 35 11 4Z M8 37 43 39 44 42H22L17 40 16 43H7Z', '#26354a', .4)
  + seam('M11 9H29M10 29 30 26M16 29Q17 36 24 38');
const canvasShoe = cut('M5 12H19L29 22 40 25Q46 27 45 35H4Z') + trim('M6 32H43', 4)
  + panel('M32 23Q46 24 44 30H28Z', '#fff', .84)
  + trim('M18 15 21 14M20 18 24 17M23 21 27 20M26 24 30 23', 1.3)
  + seam('M5 29H44M10 16V27');
const heels = cut('M4 14 10 9Q16 29 29 29L36 23 45 35Q43 39 29 38 23 38 18 29 14 22 10 22L8 38H5Z')
  + panel('M5 17 11 11 14 19 10 21 8 38H5Z') + trim('M25 35H39');
const sandals = cut('M3 28 10 28 17 30 44 30 44 35H4Z M5 16 20 18 24 29H19L16 22 5 20Z M29 22Q34 19 38 22L40 30H34Z')
  + panel('M4 32H44V35H4Z') + seam('M5 20 10 28', 2) + trim('M12 19H14M33 23H35');
const hiker = cut('M6 8H21L26 20 32 25 42 28Q46 31 45 40H5Z')
  + panel('M6 9H21L23 15H6Z M5 25 22 34H45V40H5Z', '#2d3943', .52)
  + trim('M17 18 24 15M19 21 25 18M22 24 28 21M25 27 31 24')
  + seam('M8 39V36M14 39V36M20 39V36M26 39V36M32 39V36M38 39V36', 2);

// 配饰
const cap = cut('M4 29Q5 9 22 9 36 9 37 25L46 32Q40 38 26 34L19 31Z')
  + seam('M22 9Q14 15 16 29M22 9Q30 15 29 26M4 29 37 25M20 27 27 34')
  + panel('M20 27 37 25 45 32Q40 37 27 34Z') + trim('M20 9H24', 3);
const scarf = cut('M11 17 21 20 13 43 4 39Z M22 19 32 13 43 38 33 43Z')
  + cut('M5 10Q24 1 42 10L39 21Q23 28 7 20Z')
  + seam('M6 12Q24 19 41 10M10 21Q32 19 37 8M7 39 5 43M10 41 9 45M36 42 37 45M40 40 42 43', 1.7)
  + trim('M8 32 14 35M32 35 39 32', 2.4);
const watch = cut('M17 3H31L32 17 31 45H17L16 17Z')
  + panel('M17 3H31V45H17Z', '#293349', .26)
  + cut('M24 10a14 14 0 1 1-.01 0Z') + panel('M24 13a11 11 0 1 1-.01 0Z', '#fff', .9)
  + seam('M24 16V24L30 27M39 21V25', 2);
const belt = cut('M4 18Q17 6 37 13L44 17V31Q22 41 4 31Z')
  + seam('M4 18Q25 26 44 17M25 22V35')
  + trim('M10 24v.1M15 25v.1M20 26v.1', 2)
  + cut('M26 20 39 17V32L26 35Z') + trim('M28 22 37 20V30L28 32Z M24 27H32', 2.2);
const glove = cut('M13 35 6 23Q4 17 9 18L13 22 11 10Q12 6 16 9L18 18 17 6Q19 1 22 6L23 17 24 5Q26 2 29 6V18L32 9Q36 7 37 11L35 23Q35 32 30 35V43H13Z')
  + seam('M13 35H30M17 36V42M21 36V42M25 36V42') + trim('M17 28 21 25 25 28 30 25');
const bow = cut('M22 20Q7 10 4 15V33Q7 38 22 28H26Q41 38 44 33V15Q41 10 26 20Z')
  + panel('M10 20 21 22V26L10 28 17 24Z M38 20 27 22V26L38 28 31 24Z')
  + cut('M20 19H28V29H20Z');
const glasses = cut('M3 18Q7 14 20 18V24Q19 33 10 32 3 31 3 18Z M45 18Q41 14 28 18V24Q29 33 38 32 45 31 45 18Z')
  + seam('M20 21Q24 17 28 21M2 18H4M44 18H46', 2)
  + trim('M7 23 10 19M10 27 15 20M31 24 35 19M35 27 40 20', 1.7, .65);

// 外套、套装、家居服
const zipper = seam('M24 9V42', 2.4) + trim('M24 11V41M25 15V18', 1.1);
const sidePockets = seam('M15 34 20 28M33 34 28 28', 2);
const jacket = longSleeve + cut('M17 5H31V10L24 14 17 10Z') + zipper + sidePockets;
const coat = cut('M17 4 8 8 3 33 9 35 13 19 10 44H38L35 19 39 35 45 33 40 8 31 4Z')
  + panel('M17 4H31L23 24Z', '#fff', .86)
  + cut('M17 4 12 13 17 14 15 18 24 25Z M31 4 36 13 31 14 33 18 23 25Z')
  + seam('M23 24V44M13 31 18 29M35 31 30 29') + trim('M26 27v.1m0 6v.1', 2.5);
const puffer = longSleeve + cut('M16 4H32V11Q24 14 16 11Z')
  + seam('M12 16H36M12 23H36M12 30H36M12 37H36M6 18 12 19M5 25 12 26M4 32 11 33M42 18 36 19M43 25 36 26M44 32 37 33')
  + trim('M15 18H33M15 25H33M15 32H33', 1.8, .35) + zipper;
const suit = longSleeve + panel('M17 6H31L24 30Z', '#fff', .95)
  + cut('M17 6 13 14 18 15 16 20 24 30Z M31 6 35 14 30 15 32 20 24 30Z')
  + seam('M24 30 22 42M14 31H20M28 31H34') + trim('M25 32v.1m0 5v.1M29 21H33', 2);
const waist = seam('M13 24H35M13 27H35') + trim('M14 25.5H34', 1.7);
const dress = cut('M16 4H19Q24 14 29 4H32L36 14 31 21Q33 28 43 40Q24 48 5 40Q15 28 17 21L12 14Z')
  + seam('M17 20H31M8 38Q24 44 40 38')
  + panel('M20 22 11 42 17 43Z M28 22 37 42 31 43Z') + trim('M17 22H31', 2);
const romper = cut('M17 4Q24 12 31 4L39 11 34 17 32 15 33 23 38 43H27L24 28 21 43H10L15 23 16 15 14 17 9 11Z')
  + seam('M24 9V21M16 20H32M16 23H32') + trim('M27 22 30 29M27 22 24 27');
const robe = coat + waist + seam('M24 25 19 37M24 25 27 35', 2);
const pajamas = longSleeve + collar + seam('M24 12V42') + buttons + pocket
  + trim('M4 35 10 37M38 37 44 35M13 39H35', 2);
function outfit(top: string, bottom: string) {
  return `<g transform="translate(18 15) scale(.68)">${bottom}</g><g transform="scale(.68)">${top}</g>`;
}

// 运动服与内搭
const trainingTop = shortSleeve + crew
  + panel('M16 7 9 10 3 20 10 24 13 19Z M32 7 39 10 45 20 38 24 35 19Z', '#593447', .48)
  + panel('M13 20Q21 27 16 41L12 40Z M35 20Q27 27 32 41L36 40Z')
  + trim('M16 8 13 18M32 8 35 18M15 20 24 24 33 20', 1.7);
const runningVest = vest + trim('M16 7Q16 18 24 18T32 7M12 21 14 38M36 21 34 38', 1.8)
  + panel('M16 22H32V34H16Z', '#fff', .96)
  + seam('M19 26Q21 23 23 26L19 31H23M26 27 29 25V31', 1.8, 1);
const racingStripe = trim('M10 10 6 35M38 10 42 35', 2);
const trackTop = jacket + racingStripe;
const trackPants = joggers + trim('M13 11 15 28 17 38M35 11 33 28 31 38', 2);
const tracksuit = outfit(trackTop + trim('M12 15 24 21 36 15', 3), `<g fill="#364f77">${trackPants}</g>`);
const swimsuit = cut('M12 5H16Q24 22 32 5H36L37 17 34 23 37 31Q28 34 27 43H21Q20 34 11 31L14 23 11 17Z')
  + panel('M12 18 24 25 36 18 34 23 24 30 14 23Z', '#fff', .75);
const boxer = cut('M7 10H41L44 37 27 39 24 29 21 39 4 37Z')
  + seam('M7 15H41M17 15 20 27 24 29 28 27 31 15') + trim('M9 12H39', 2.2);
const bra = cut('M7 14Q17 12 24 21 31 12 41 14L44 32Q34 39 24 32 14 39 4 32Z')
  + seam('M9 15 13 5M39 15 35 5M6 21Q14 36 24 26 34 36 42 21', 2);
const sportsBra = cut('M13 7H18Q24 21 30 7H35L37 18 42 22 39 38H9L6 22 11 18Z')
  + panel('M7 24Q24 35 41 24L39 36H9Z') + trim('M11 34H37', 2.5);
const yogaSet = outfit(sportsBra + trim('M16 9Q24 24 32 9', 2),
  `<g fill="#967ac7">${leggings}</g>` + trim('M13 11 24 15 35 11M15 26 19 31M33 26 29 31', 2.5));
const slip = cut('M17 6Q24 16 31 6L36 14 32 23 37 41Q24 44 11 41L16 23 12 14Z')
  + seam('M15 17 24 20 33 17') + trim('M13 39Q24 42 35 39M18 8Q24 18 30 8');

// 袜子与包袋
function sock(top: number) {
  return cut(`M9 ${top}H25V24L39 31Q46 35 40 42Q37 45 31 43L10 34Q7 33 8 28Z`)
    + seam(`M9 ${top + 5}H25M8 25Q16 24 17 36M37 31Q30 34 31 42`)
    + trim(`M11 ${top + 2.5}H23`, 2);
}
const shopper = cut('M9 14H39L43 43H5Z') + panel('M9 14 13 41H6Z M39 14 35 41H42Z')
  + seam('M16 20V12Q16 3 24 3T32 12V20', 2.4, 1) + trim('M16 20v.1M32 20v.1', 3);
const bag = cut('M7 16H41Q44 16 44 19V38Q44 41 41 41H7Q4 41 4 38V19Q4 16 7 16Z')
  + seam('M4 20Q24 34 44 20') + panel('M5 21Q24 35 43 21V24Q24 38 5 24Z') + cut('M21 24H27V31H21Z')
  + trim('M23 27H25', 2.5);
const satchel = bag + seam('M17 16V12Q17 9 20 9H28Q31 9 31 12V16', 2.7, 1);
const backpack = cut('M8 18Q8 6 24 6T40 18L42 39Q42 44 36 44H12Q6 44 6 39Z')
  + seam('M18 7Q24 0 30 7M14 13H34M30 14V19', 2)
  + cut('M13 28Q13 24 17 24H31Q35 24 35 28V39H13Z')
  + trim('M15 29H33M19 29V33', 1.5);
const duffel = cut('M4 25Q4 16 12 16H36Q44 16 44 25L46 37Q46 41 42 41H6Q2 41 2 37Z')
  + seam('M16 40V16Q16 6 24 6T32 16V40M7 22H41', 2)
  + panel('M3 34H45V40H3Z');
const pouch = cut('M3 14Q24 10 45 14L38 32Q24 42 10 32Z')
  + seam('M4 18Q24 15 44 18M14 18V23', 2) + trim('M13 28Q24 32 35 28');

// 首饰与特色服饰
const chain = 'M5 5C7 15 13 26 24 32 35 26 41 15 43 5';
const solitaire = seam(chain, 2.45, 1) + trim(chain, .66, .54)
  + cut('M18 35 21 32H27L30 35 24 43Z') + trim('M19 35H29M22 33 24 41 26 33', 1, .86);
const gem = cut('M14 19 19 13H29L34 19 24 32Z')
  + trim('M16 19H32M20 15 24 29 28 15', 1.4, .8);
const heart = cut('M24 27C14 17 6 30 24 42 42 30 34 17 24 27Z') + trim('M18 30Q18 27 21 28');
const earring = seam('M13 7V19M35 7V19', 2)
  + cut('M13 5a3 3 0 1 1-.01 0Z M35 5a3 3 0 1 1-.01 0Z M13 17Q-2 39 13 41 28 39 13 17Z M35 17Q20 39 35 41 50 39 35 17Z')
  + trim('M9 34 12 25M31 34 34 25');
const bangle = seam('M24 9a19 15 0 1 1-.01 0Z', 5, 1) + trim('M24 9a19 15 0 1 1-.01 0Z', 1.5, .68);
const pearl = cut('M13 13a10 10 0 1 1-.01 0Z M35 13a10 10 0 1 1-.01 0Z') + trim('M7 22Q8 17 12 17M29 22Q30 17 34 17', 2.3);
const flower = cut('M24 15C10 0 2 19 16 24 0 33 15 45 24 33 34 45 48 33 32 24 46 19 38 0 24 15Z')
  + panel('M24 18a6 6 0 1 1-.01 0Z', '#fff', .88);
const gala = dress + panel('M17 21 6 40 11 42 21 21Z M31 21 42 40 37 42 27 21Z', '#fff', .36)
  + trim('M18 8 24 15 30 8M19 26 14 37M29 26 34 37', 1.5);
const qipao = cut('M20 3H28V6L36 10 41 18 35 21 31 16 30 23Q36 34 34 44H14Q12 34 18 23L17 16 13 21 7 18 12 10 20 6Z')
  + trim('M20 7H28M24 7Q24 15 32 14M29 18H32M16 36V43') + seam('M27 30 31 34M31 30 27 34', 2.4);
const hanfu = cut('M18 4 9 8 2 29 12 33 16 20 9 43H39L32 20 36 33 46 29 39 8 30 4Z')
  + panel('M16 21H32L39 43H9Z', '#fff', .52) + seam('M16 21 17 43M32 21 31 43M24 21V43')
  + trim('M18 6 24 14M30 6 19 20M17 19H31M6 26 12 29M42 26 36 29', 2.5);

const garments = {
  T恤: ['shirt', 'blue', shortSleeve + crew + pocket],
  衬衫: ['shirt', 'sky', longSleeve + collar + seam('M24 13V42') + buttons + pocket],
  卫衣: ['shirt', 'lilac', hoodie],
  Polo衫: ['lucide-lab:shirt-folded-buttons', 'teal', shortSleeve + collar + seam('M24 13V22', 2) + trim('M24 16v.1m0 4v.1', 2)],
  打底衫: ['lucide-lab:shirt-long-sleeve', 'oat', longSleeve + cut('M18 4H30V10Q24 12 18 10Z')],
  背心: ['lucide-lab:vest', 'sage', vest],
  吊带衫: ['lucide-lab:vest', 'rose', camisole],
  薄针织衫: ['lucide-lab:sweater', 'saffron', longSleeve + crew + knit],
  套头毛衣: ['lucide-lab:sweater', 'clay', pullover],
  开衫: ['icon-park-outline:clothes-cardigan', 'denim', cardigan],
  雪纺衫: ['lucide-lab:shirt-folded-buttons', 'rose', blouse],
  抹胸: ['lucide-lab:vest', 'lilac', bandeau],
  牛仔裤: ['pants', 'denim', jeans],
  休闲裤: ['pants', 'oat', chinos],
  裙子: ['skirt', 'berry', skirt],
  短裤: ['lucide-lab:shorts', 'teal', shorts],
  西裤: ['lucide-lab:trousers', 'navy', trousers],
  卫裤: ['icon-park-outline:clothes-pants-sweat', 'slate', joggers],
  工装裤: ['lucide-lab:trousers', 'sage', cargo],
  打底裤: ['lucide-lab:trousers', 'lilac', leggings],
  阔腿裤: ['lucide-lab:trousers', 'tan', wide],
  背带裤: ['lucide-lab:trousers', 'blue', overalls],
  裙裤: ['lucide-lab:skirt', 'rose', culottes],
  九分裤: ['lucide-lab:trousers', 'denim', cropped],
  运动鞋: ['shoe', 'blue', trainer],
  皮鞋: ['shoe', 'tan', oxford],
  拖鞋: ['shoe', 'saffron', mule],
  休闲鞋: ['lucide-lab:sneaker', 'sage', trainer + trim('M19 27 26 24 31 27')],
  帆布鞋: ['lucide-lab:sneaker', 'clay', canvasShoe],
  乐福鞋: ['mdi:shoe-formal', 'tan', flatShoe + cut('M17 24 28 19 33 24 21 28Z') + trim('M23 24 27 23')],
  平底鞋: ['mdi:shoe-formal', 'rose', flatShoe],
  高跟鞋: ['lucide-lab:high-heel', 'berry', heels],
  凉鞋: ['icon-park-outline:sandals', 'oat', sandals],
  靴子: ['icon-park-outline:boots', 'tan', boot],
  雨鞋: ['icon-park-outline:boots', 'saffron', boot + trim('M12 7H28', 3)],
  登山鞋: ['icon-park-outline:boots', 'sage', hiker],
  跑鞋: ['lucide-lab:sneaker', 'teal', trainer + trim('M11 22 19 26 32 22', 2.5)],
  篮球鞋: ['lucide-lab:sneaker', 'denim', hiker + trim('M7 35H43', 3)],
  板鞋: ['lucide-lab:sneaker', 'slate', canvasShoe + trim('M9 18 18 27M15 18 24 27')],
  帽子: ['hat', 'blue', cap],
  围巾: ['scarf', 'clay', scarf],
  手表: ['watch', 'tan', watch],
  腰带: ['lucide-lab:belt', 'tan', belt],
  手套: ['icon-park-outline:clothes-gloves', 'lilac', glove],
  丝巾: ['lucide-lab:scarf', 'rose', cut('M4 6 24 19 44 6 37 24 28 26 36 42 24 36 13 43 19 26 11 24Z') + seam('M13 14 22 23 17 36M35 14 26 23 29 34') + cut('M20 20H28V28H20Z')],
  披肩: ['lucide-lab:scarf', 'oat', cut('M15 6Q24 14 33 6L45 30 24 43 3 30Z') + trim('M7 29 24 39 41 29', 2.5) + seam('M15 6 24 22 33 6M24 22V41')],
  领带: ['lucide-lab:tie', 'denim', cut('M17 4H31L28 13 32 36 24 45 16 36 20 13Z') + seam('M20 13H28') + trim('M20 24 28 19M19 31 29 25M20 37 30 31', 2)],
  领结: ['lucide-lab:tie', 'berry', bow],
  眼镜: ['solar:glasses-line-duotone', 'sky', glasses],
  太阳镜: ['lucide-lab:glasses-sun', 'navy', glasses + seam('M3 16H45', 2)],
  发饰: ['lucide:sparkle', 'rose', cut('M24 22 10 39 18 38 21 43 24 29 28 43 31 38 38 39Z') + bow],
  夹克: ['jacket', 'sage', jacket],
  大衣: ['coat', 'tan', coat],
  羽绒服: ['down', 'sky', puffer],
  风衣: ['icon-park-outline:women-coat', 'oat', coat + waist + seam('M26 25 31 34', 2)],
  西装外套: ['icon-park-outline:clothes-suit', 'navy', suit],
  棉服: ['lucide-lab:jacket', 'rose', jacket + seam('M13 18H35M13 26H35')],
  皮衣: ['lucide-lab:jacket', 'tan', longSleeve + collar + seam('M16 9 30 24V42', 2) + sidePockets],
  牛仔外套: ['lucide-lab:jacket', 'denim', jacket + pocket + trim('M13 17H34M15 17V22L18 24 21 22V17')],
  外穿马甲: ['lucide-lab:vest', 'saffron', vest + zipper + sidePockets],
  防晒衣: ['lucide-lab:jacket-sports', 'lilac', longSleeve + zipper + hood],
  冲锋衣: ['lucide-lab:jacket-sports', 'teal', jacket + panel('M6 15 24 21 42 15 43 23 24 29 5 23Z') + hood],
  抓绒衣: ['lucide-lab:jacket', 'clay', jacket + pocket + trim('M13 25H34')],
  雨衣: ['icon-park-outline:women-coat', 'saffron', coat + hood + buttons],
  连衣裙: ['lucide-lab:dress', 'rose', dress],
  连体裤: ['lucide-lab:trousers', 'denim', romper],
  连体衣: ['lucide-lab:coat-hanger', 'teal', romper + collar],
  西装套装: ['icon-park-outline:clothes-suit', 'navy', outfit(suit, trousers)],
  套裙: ['lucide-lab:skirt', 'lilac', outfit(cardigan, skirt)],
  休闲套装: ['lucide-lab:coat-hanger', 'sage', outfit(shortSleeve + crew, chinos)],
  睡衣: ['icon-park-outline:clothes-cardigan', 'sky', pajamas],
  睡裤: ['icon-park-outline:clothes-pants-sweat', 'rose', wide + trim('M12 38H22M26 38H36', 2)],
  睡裙: ['lucide-lab:dress', 'lilac', dress + trim('M13 34Q24 39 35 34')],
  睡袍: ['icon-park-outline:clothes-cardigan', 'teal', robe],
  浴袍: ['lucide:bath', 'oat', robe + trim('M17 5 23 23 31 5', 3)],
  家居上衣: ['icon-park-outline:clothes-cardigan', 'sage', longSleeve + crew + pocket],
  家居裤: ['icon-park-outline:clothes-pants-sweat', 'sage', loungePants],
  家居套装: ['icon-park-outline:clothes-cardigan', 'clay', outfit(pajamas, wide)],
  健身服: ['lucide-lab:vest', 'clay', trainingTop],
  瑜伽服: ['lucide-lab:shirt-long-sleeve', 'lilac', yogaSet],
  跑步服: ['lucide-lab:jacket-sports', 'teal', runningVest],
  运动套装: ['lucide-lab:jacket-sports', 'blue', tracksuit],
  运动T恤: ['lucide-lab:shirt-t', 'sage', shortSleeve + crew + trim('M14 10 7 18M34 10 41 18', 2)],
  运动背心: ['lucide-lab:vest', 'sky', vest + trim('M14 24 18 40M34 24 30 40', 2.5)],
  运动裤: ['icon-park-outline:clothes-pants-sweat', 'navy', trackPants],
  运动短裤: ['lucide-lab:shorts', 'clay', shorts + trim('M11 13 8 36M37 13 40 36', 2)],
  运动外套: ['lucide-lab:jacket-sports', 'saffron', trackTop + hood],
  球衣: ['lucide-lab:shirt-t', 'denim', shortSleeve + crew + trim('M20 20H28L22 32', 3)],
  骑行服: ['mdi:bike', 'teal', shortSleeve + zipper + trim('M14 20 34 26M14 25 34 31', 2.5)],
  滑雪服: ['mdi:ski', 'blue', puffer + hood],
  泳衣: ['mdi:swim', 'rose', swimsuit],
  泳裤: ['lucide-lab:shorts', 'navy', boxer + trim('M8 34 18 35M30 35 40 34')],
  文胸: ['lucide-lab:vest', 'rose', bra],
  内裤: ['lucide-lab:shorts-boxer', 'sky', boxer],
  运动内衣: ['lucide-lab:vest', 'teal', sportsBra],
  保暖内衣: ['lucide-lab:shirt-long-sleeve', 'oat', outfit(longSleeve + crew, leggings)],
  秋衣: ['lucide-lab:shirt-long-sleeve', 'lilac', longSleeve + crew + knit],
  秋裤: ['lucide-lab:trousers', 'slate', leggings + seam('M16 40H22M26 40H32')],
  塑身衣: ['lucide-lab:vest', 'tan', swimsuit + seam('M18 15 20 33M30 15 28 33')],
  安全裤: ['lucide-lab:shorts-boxer', 'oat', boxer + trim('M7 34 19 35M29 35 41 34', 2)],
  衬裙: ['lucide-lab:skirt', 'rose', slip],
  短袜: ['lucide-lab:socks', 'sky', sock(16)],
  中筒袜: ['lucide-lab:socks', 'saffron', sock(9)],
  长筒袜: ['lucide-lab:socks', 'clay', sock(3)],
  船袜: ['lucide-lab:socks', 'teal', cut('M4 17Q8 28 22 27L28 21 40 24Q46 26 44 33 41 38 29 36L8 32Q2 30 4 17Z') + seam('M34 24 30 36')],
  运动袜: ['lucide-lab:socks', 'denim', sock(8) + trim('M11 16H23M11 20H23', 2)],
  五指袜: ['lucide-lab:socks', 'rose', sock(14) + seam('M37 34 42 36M35 37 41 40M33 40 38 43')],
  丝袜: ['lucide-lab:socks', 'oat', sock(3) + trim('M15 10V22L24 30', 2.5, .6)],
  连裤袜: ['lucide-lab:socks', 'slate', leggings + cut('M16 39H22V45H11Q9 43 16 39Z M26 39H32Q39 43 37 45H26Z')],
  打底袜: ['lucide-lab:socks', 'navy', sock(4) + trim('M11 13H23')],
  双肩包: ['icon-park-outline:backpack', 'teal', backpack],
  单肩包: ['lucide-lab:bag-hand', 'tan', bag + seam('M9 16Q24-10 39 16', 2.4)],
  斜挎包: ['lucide-lab:bag-hand', 'rose', bag + seam('M8 16 34 3Q40 4 40 16', 2.4)],
  手提包: ['lucide-lab:bag-hand', 'berry', shopper],
  托特包: ['lucide:shopping-bag', 'oat', shopper + cut('M16 24H32V36H16Z')],
  腰包: ['lucide-lab:bag-hand', 'denim', pouch],
  胸包: ['lucide-lab:bag-hand', 'sage', cut('M15 4 34 12 39 34Q40 42 31 44L15 40Q8 38 11 29Z') + seam('M15 13 34 19M13 23 35 30M18 25 16 30', 2)],
  手拿包: ['lucide-lab:bag-hand', 'lilac', bag],
  公文包: ['lucide:briefcase', 'tan', satchel],
  钱包: ['mdi:wallet', 'clay', cut('M6 11H39V16H42V39H6Q3 39 3 36V14Q3 11 6 11Z') + seam('M4 16H39') + cut('M30 22H45V32H30Q24 27 30 22Z') + trim('M32 27h.1', 3)],
  旅行包: ['lucide:briefcase', 'navy', duffel],
  运动包: ['icon-park-outline:backpack', 'blue', duffel + trim('M12 20 10 39M36 20 38 39', 2)],
  项链: ['lucide:heart', 'sky', solitaire],
  耳环: ['lucide:sparkle', 'teal', earring],
  耳钉: ['lucide:sparkle', 'rose', pearl],
  手链: ['lucide:heart', 'lilac', bangle + heart],
  手镯: ['lucide:circle', 'teal', bangle],
  戒指: ['lucide:circle', 'blue', seam('M24 16a13 13 0 1 1-.01 0Z', 4) + '<g transform="translate(0 -9)">' + gem + '</g>'],
  吊坠: ['lucide:heart', 'berry', seam('M11 4 24 20 37 4', 2) + '<g transform="translate(0 8)">' + gem + '</g>'],
  胸针: ['lucide:star', 'clay', flower],
  脚链: ['lucide:sparkle', 'saffron', seam('M24 10a20 13 0 1 1-.01 0Z', 2) + cut('M12 31V40L17 35Z M24 35V44L29 39Z M36 31V40L41 35Z')],
  汉服: ['lucide-lab:dress', 'teal', hanfu],
  旗袍: ['lucide-lab:dress', 'berry', qipao],
  唐装: ['lucide-lab:shirt-folded-buttons', 'clay', longSleeve + cut('M18 4H30V10H18Z') + seam('M24 10V42') + trim('M20 15H28M20 21H28M20 27H28M20 33H28', 2)],
  礼服: ['lucide-lab:dress', 'lilac', gala],
  婚纱: ['lucide-lab:dress', 'oat', gala + trim('M10 37Q24 42 38 37M13 32Q24 37 35 32', 2)],
  校服: ['icon-park-outline:clothes-suit', 'denim', outfit(suit, skirt)],
  工作服: ['lucide-lab:jacket', 'sage', outfit(jacket + pocket, cargo)],
  舞蹈服: ['lucide-lab:dress', 'rose', dress + trim('M14 28Q24 32 34 28M12 33Q24 37 36 33', 2.5)],
  演出服: ['lucide-lab:coat-hanger', 'navy', suit + '<g transform="translate(14 2) scale(.42)">' + bow + '</g>'],
} satisfies Record<string, Garment>;

// 分组标题复用款式图，同时单独核对大类图标，保留用户自定义图标。
function heading(icon: string, example: keyof typeof garments): Garment {
  const [, tone, drawing] = garments[example];
  return [icon, tone, drawing];
}
const headings: Record<string, Garment> = {
  上衣: garments.T恤,
  下装: garments.牛仔裤,
  鞋子: garments.运动鞋,
  配饰: heading('accessory', '帽子'),
  外套: garments.夹克,
  套装: garments.西装套装,
  家居服: garments.睡衣,
  运动装: garments.运动套装,
  内衣: garments.内裤,
  袜子: garments.短袜,
  包袋: garments.单肩包,
  首饰: heading('lucide:crown', '项链'),
  特色服饰: heading('lucide-lab:coat-hanger', '汉服'),
};
