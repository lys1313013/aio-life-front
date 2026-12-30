import type { Ref } from 'vue';

import type { CbtiTestResult } from '#/api/core/cbti';

import { computed, onScopeDispose, ref, watch } from 'vue';

import { message } from 'ant-design-vue';
import QRCode from 'qrcode';

import { createPublicImage } from '#/utils/public-image';

export function useResultSharing(result: Ref<CbtiTestResult | null>) {
  let revision = 0;
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  const shareCopied = ref(false);
  const posterGenerating = ref(false);
  const posterVisible = ref(false);
  const posterUrl = ref<null | string>(null);

  const getSiteUrl = () => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/profile?tab=cbti`;
  };

  const buildShareText = (r: CbtiTestResult) => {
    const p = r.personality;
    const url = getSiteUrl();
    const sitePart = url ? `\n\n你是 SUDO 还是 NULL？来测测 👉 ${url}` : '';
    return `我在 CBTI 程序员人格测试中测出了【${p.code} · ${p.name}】！\n「${p.motto}」\n匹配度 ${r.similarity}%${sitePart}`;
  };

  const shareText = computed(() =>
    result.value ? buildShareText(result.value) : '',
  );

  const copyShareText = async () => {
    const request = revision;
    const text = shareText.value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (request !== revision) return;
    clearTimeout(copiedTimer);
    shareCopied.value = true;
    message.success('已复制文案');
    copiedTimer = setTimeout(() => {
      shareCopied.value = false;
    }, 2000);
  };

  const downloadPoster = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  const savePoster = () => {
    if (!posterUrl.value || !result.value) return;
    downloadPoster(
      posterUrl.value,
      `CBTI-${result.value.personality.code}.png`,
    );
  };

  const loadImage = async (src: string, publicImage = false) => {
    const source = publicImage
      ? createPublicImage(src, true)
      : { image: new Image(), url: src };
    if (!source) throw new Error('图片地址无效');
    const img = source.image;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image load failed'));
      img.src = source.url;
    });
    return img;
  };

  const drawRoundRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => {
    const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  };

  const generatePoster = async () => {
    if (!result.value || posterGenerating.value) return;
    const request = revision;
    posterGenerating.value = true;
    try {
      const r = result.value;
      const p = r.personality;
      const siteUrl = getSiteUrl();

      const S = 3;
      const W = 750 * S;
      const H = 1334 * S;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas context');
      const f = (v: number) => v * S;

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#fff7ed');
      bg.addColorStop(1, '#fffbf5');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const bar = ctx.createLinearGradient(0, 0, W, 0);
      bar.addColorStop(0, '#f97316');
      bar.addColorStop(1, '#fbbf24');
      ctx.fillStyle = bar;
      ctx.fillRect(0, 0, W, f(8));

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f97316';
      ctx.font = `900 ${f(28)}px system-ui, sans-serif`;
      ctx.fillText('CBTI · 程序员行为类型测试', W / 2, f(55));

      try {
        if (p.imageUrl) {
          const charImg = await loadImage(p.imageUrl, true);
          const imgH = f(300);
          const imgW = imgH * (charImg.width / charImg.height);
          ctx.drawImage(charImg, (W - imgW) / 2, f(110), imgW, imgH);
        }
      } catch {}

      ctx.fillStyle = p.color || '#f97316';
      ctx.font = `900 ${f(88)}px ui-monospace, monospace`;
      ctx.fillText(p.code, W / 2, f(475));

      ctx.fillStyle = '#1c1917';
      ctx.font = `900 ${f(44)}px system-ui, sans-serif`;
      ctx.fillText(p.name, W / 2, f(530));

      ctx.fillStyle = '#78716c';
      ctx.font = `${f(22)}px system-ui, sans-serif`;
      ctx.fillText(`「${p.motto}」`, W / 2, f(570));

      ctx.fillStyle = p.color || '#f97316';
      ctx.font = `900 ${f(64)}px system-ui, sans-serif`;
      ctx.fillText(`${r.similarity}%`, W / 2, f(650));
      ctx.fillStyle = '#a8a29e';
      ctx.font = `${f(20)}px system-ui, sans-serif`;
      ctx.fillText('匹配度', W / 2, f(680));

      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = f(2);
      ctx.beginPath();
      ctx.moveTo(f(60), f(710));
      ctx.lineTo(W - f(60), f(710));
      ctx.stroke();

      ctx.fillStyle = '#57534e';
      ctx.font = `${f(21)}px system-ui, sans-serif`;
      ctx.textAlign = 'left';
      const maxTW = W - f(120);
      const description =
        (p.description || '').slice(0, 180) +
        ((p.description || '').length > 180 ? '...' : '');
      let line = '';
      let ty = f(750);
      for (const char of description) {
        const test = line + char;
        if (ctx.measureText(test).width > maxTW) {
          ctx.fillText(line, f(60), ty);
          line = char;
          ty += f(32);
          if (ty > f(900)) {
            ctx.fillText(`${line}...`, f(60), ty);
            line = '';
            break;
          }
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, f(60), ty);

      const strengths = (p.strengths ?? []).slice(0, 3);
      const weaknesses = (p.weaknesses ?? []).slice(0, 3);

      ctx.fillStyle = '#f97316';
      ctx.font = `900 ${f(24)}px system-ui, sans-serif`;
      ctx.fillText('优势', f(60), f(960));
      ctx.fillStyle = '#57534e';
      ctx.font = `${f(20)}px system-ui, sans-serif`;
      strengths.forEach((s, i) => {
        ctx.fillText(`✓  ${s}`, f(85), f(995 + i * 34));
      });

      ctx.fillStyle = '#d97706';
      ctx.font = `900 ${f(24)}px system-ui, sans-serif`;
      ctx.fillText('注意', W / 2 + f(10), f(960));
      ctx.fillStyle = '#57534e';
      ctx.font = `${f(20)}px system-ui, sans-serif`;
      weaknesses.forEach((w, i) => {
        ctx.fillText(`!  ${w}`, W / 2 + f(35), f(995 + i * 34));
      });

      const bottomY = f(1110);
      const qrSize = f(140);
      try {
        if (siteUrl) {
          const qrDataUrl = await QRCode.toDataURL(siteUrl, {
            width: qrSize,
            margin: 1,
            color: { dark: '#f97316', light: '#ffffff' },
          });
          const qrImg = await loadImage(qrDataUrl);
          ctx.fillStyle = '#fff7ed';
          drawRoundRect(
            ctx,
            f(50),
            bottomY - f(10),
            qrSize + f(20),
            qrSize + f(20),
            f(12),
          );
          ctx.fill();
          ctx.strokeStyle = '#fed7aa';
          ctx.lineWidth = f(2);
          ctx.stroke();
          ctx.drawImage(qrImg, f(60), bottomY, qrSize, qrSize);
        }
      } catch {}

      const ctaX = f(60) + qrSize + f(40);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1c1917';
      ctx.font = `900 ${f(28)}px system-ui, sans-serif`;
      ctx.fillText('你是什么类型的程序员？', ctaX, bottomY + f(50));

      const host = typeof window === 'undefined' ? '' : window.location.host;
      ctx.fillStyle = '#f97316';
      ctx.font = `900 ${f(22)}px system-ui, sans-serif`;
      ctx.fillText('扫码或访问', ctaX, bottomY + f(90));
      if (host) ctx.fillText(host, ctaX, bottomY + f(120));

      ctx.fillStyle = '#a8a29e';
      ctx.font = `${f(18)}px system-ui, sans-serif`;
      ctx.fillText('30 道题 · 27 种编程人格', ctaX, bottomY + f(160));

      ctx.textAlign = 'center';
      ctx.fillStyle = '#d6d3d1';
      ctx.font = `${f(16)}px system-ui, sans-serif`;
      ctx.fillText('CBTI · 程序员行为类型测试', W / 2, H - f(30));

      if (request !== revision) return;
      posterUrl.value = canvas.toDataURL('image/png', 1);
      posterVisible.value = true;
    } catch (error: any) {
      if (request === revision) message.error(error?.message || '生成海报失败');
    } finally {
      if (request === revision) posterGenerating.value = false;
    }
  };

  watch(result, resetSharing, { flush: 'sync' });
  onScopeDispose(resetSharing);
  function resetSharing() {
    revision++;
    clearTimeout(copiedTimer);
    shareCopied.value = false;
    posterGenerating.value = false;
    posterVisible.value = false;
    posterUrl.value = null;
  }
  return {
    shareCopied,
    posterGenerating,
    posterVisible,
    posterUrl,
    shareText,
    copyShareText,
    savePoster,
    generatePoster,
  };
}
