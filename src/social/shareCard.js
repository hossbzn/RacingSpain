import { formatTimeStr, PUBLIC_GAME_URL, sanitizeDriverName } from './viralChallenge.js';

export function captureWebglSnapshot(renderer, renderFn) {
  try {
    renderFn?.();
    return renderer.domElement.toDataURL('image/jpeg', 0.92);
  } catch {
    return null;
  }
}

function loadImage(src) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawTrackSilhouette(ctx, points, boxX, boxY, boxW, boxH) {
  if (!Array.isArray(points) || points.length < 4) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const span = Math.max(1, maxX - minX, maxZ - minZ);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const usable = Math.min(boxW, boxH) * 0.78;
  const mapPt = (p) => ({
    x: boxX + boxW * 0.5 + ((p.x - cx) / span) * usable,
    y: boxY + boxH * 0.5 + ((p.z - cz) / span) * usable,
  });

  // Panel glass behind minimap
  ctx.save();
  roundRect(ctx, boxX, boxY, boxW, boxH, 24);
  ctx.fillStyle = 'rgba(10, 16, 28, 0.78)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.35)';
  ctx.stroke();

  // Glow stroke
  ctx.beginPath();
  points.forEach((p, i) => {
    const mp = mapPt(p);
    if (i === 0) ctx.moveTo(mp.x, mp.y);
    else ctx.lineTo(mp.x, mp.y);
  });
  ctx.strokeStyle = 'rgba(255, 107, 26, 0.42)';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  const startPt = mapPt(points[0]);
  const paellaPt = mapPt(points[Math.round(points.length * 0.63)]);
  const miradorPt = mapPt(points[Math.round(points.length * 0.72)]);
  const endPt = mapPt(points[points.length - 1]);

  const drawDot = (pt, col, r = 6) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawDot(startPt, '#2cd46c', 6);
  drawDot(paellaPt, '#ff6b1a', 7);
  drawDot(miradorPt, '#00d9ff', 7);
  drawDot(endPt, '#ffd100', 7);

  ctx.fillStyle = 'rgba(218, 232, 248, 0.85)';
  ctx.font = '800 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BP-1417 · 5.9 KM', boxX + boxW * 0.5, boxY + boxH - 18);
  ctx.restore();
}

export async function generateShareCardBlob({
  format = 'story',
  snapshotDataUrl = null,
  runSummary,
  trackPoints = [],
  driverName = 'PILOTO BCN',
  shareUrl = PUBLIC_GAME_URL,
}) {
  const isStory = format !== 'og';
  const W = isStory ? 1080 : 1200;
  const H = isStory ? 1920 : 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Base gradient background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a101d');
  bg.addColorStop(0.55, '#111b2e');
  bg.addColorStop(1, '#070b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const img = await loadImage(snapshotDataUrl);
  if (img) {
    const targetH = isStory ? 1120 : H;
    const scale = Math.max(W / img.width, targetH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = (W - dw) * 0.5;
    const dy = (targetH - dh) * 0.45;
    ctx.drawImage(img, dx, dy, dw, dh);

    const vignette = ctx.createLinearGradient(0, 0, 0, targetH + 80);
    vignette.addColorStop(0, 'rgba(8, 12, 22, 0.72)');
    vignette.addColorStop(0.28, 'rgba(8, 12, 22, 0.14)');
    vignette.addColorStop(0.66, 'rgba(8, 12, 22, 0.76)');
    vignette.addColorStop(1, '#090d16');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, targetH + 80);
  } else {
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.25, 40, W * 0.5, H * 0.3, W * 0.7);
    glow.addColorStop(0, 'rgba(255, 122, 48, 0.36)');
    glow.addColorStop(0.5, 'rgba(0, 217, 255, 0.14)');
    glow.addColorStop(1, 'rgba(9, 13, 22, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  const safePilot = sanitizeDriverName(driverName);
  const weatherLabels = {
    day: '☀️ MIGDIA',
    sunset: '🌇 CAPVESPRE',
    night: '🌙 NIT',
    rain: '🌧️ PLUJA',
  };
  const weatherTxt = weatherLabels[runSummary.weather] || '☀️ MIGDIA';

  // Top Header Bar
  roundRect(ctx, 56, 56, W - 112, 76, 38);
  ctx.fillStyle = 'rgba(10, 16, 28, 0.84)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.stroke();

  roundRect(ctx, 70, 68, 250, 52, 26);
  const badgeGrad = ctx.createLinearGradient(70, 68, 320, 120);
  badgeGrad.addColorStop(0, '#ff6b1a');
  badgeGrad.addColorStop(1, '#d62828');
  ctx.fillStyle = badgeGrad;
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('BP-1417 · BCN', 195, 95);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f7fb';
  ctx.font = '900 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(`PILOTO: ${safePilot}`, 346, 95);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd100';
  ctx.font = '900 23px system-ui, -apple-system, sans-serif';
  const topRightTag = runSummary.dailyInfo?.isDaily
    ? `RETO #${runSummary.dailyInfo.dayNumber}`
    : 'L\'ARRABASSADA';
  ctx.fillText(topRightTag, W - 86, 95);

  // Route silhouette corner widget
  if (isStory) {
    drawTrackSilhouette(ctx, trackPoints, W - 320, 168, 264, 264);
  }

  // Hero Telemetry Block
  const heroY = isStory ? 895 : 190;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#00d9ff';
  ctx.font = '900 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${(runSummary.carName || 'RALLY 90s').toUpperCase()}  ·  ${weatherTxt}`,
    60,
    heroY
  );

  // Huge Chronometer
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0, 217, 255, 0.32)';
  ctx.shadowBlur = 24;
  ctx.font = isStory
    ? '900 156px system-ui, -apple-system, sans-serif'
    : '900 112px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatTimeStr(runSummary.totalTimeMs), 54, heroY + (isStory ? 132 : 96));
  ctx.shadowBlur = 0;

  // Medal pill + sector squares
  const medalY = heroY + (isStory ? 210 : 168);
  roundRect(ctx, 56, medalY, isStory ? 560 : 460, 68, 34);
  ctx.fillStyle = 'rgba(255, 209, 0, 0.16)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#ffd100';
  ctx.stroke();

  ctx.fillStyle = '#ffd100';
  ctx.font = '900 30px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(runSummary.medalLabel || '🏁 SUBIDA COMPLETADA', 56 + (isStory ? 280 : 230), medalY + 35);

  // Sector 1/2/3 colored indicators beside medal
  const sqColors = { G: '#2cd46c', Y: '#ffd100', R: '#ff473e' };
  const sStr = (runSummary.sectorColors || 'GGG').slice(0, 3);
  for (let i = 0; i < 3; i++) {
    const sx = (isStory ? 644 : 540) + i * 74;
    roundRect(ctx, sx, medalY + 6, 56, 56, 14);
    ctx.fillStyle = sqColors[sStr[i]] || '#2cd46c';
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(`S${i + 1}`, sx + 28, medalY + 35);
  }

  if (isStory) {
    let curY = medalY + 98;

    // 1v1 Duel Banner if applicable
    if (runSummary.duelResult) {
      const won = runSummary.duelResult.won;
      const absDelta = (Math.abs(runSummary.duelResult.deltaMs) / 1000).toFixed(2);
      roundRect(ctx, 56, curY, W - 112, 82, 20);
      ctx.fillStyle = won ? 'rgba(44, 212, 108, 0.18)' : 'rgba(255, 107, 26, 0.18)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = won ? '#2cd46c' : '#ff8c1a';
      ctx.stroke();

      ctx.fillStyle = won ? '#4cf28d' : '#ffb74d';
      ctx.font = '900 30px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        won
          ? `⚔️ DUELO GANADO A ${runSummary.duelResult.opponentName} (-${absDelta}s)`
          : `⚔️ A +${absDelta}s DE ${runSummary.duelResult.opponentName}`,
        W * 0.5,
        curY + 42
      );
      curY += 108;
    }

    // 2x2 Telemetry Cards Grid
    const cardW = (W - 112 - 26) * 0.5;
    const cardH = 148;
    const stats = [
      {
        label: '📸 RADAR MIRADOR BCN',
        val: runSummary.speedTrapKmh ? `${runSummary.speedTrapKmh} km/h` : '--',
        accent: '#00d9ff',
      },
      {
        label: '🔥 PUNTOS DRIFT',
        val: `${Number(runSummary.driftScore || 0).toLocaleString()} pts`,
        accent: '#ffd100',
      },
      {
        label: '⚡ VELOCIDAD MÁX',
        val: `${runSummary.topSpeedKmh || 0} km/h`,
        accent: '#ff6b1a',
      },
      {
        label: '🏆 RANKING BARCELONA',
        val: runSummary.leaderboardRank
          ? `#${runSummary.leaderboardRank} DE ${runSummary.leaderboardTotal || 9}`
          : 'CRONO OFICIAL',
        accent: '#2cd46c',
      },
    ];

    stats.forEach((st, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 56 + col * (cardW + 26);
      const y = curY + row * (cardH + 22);
      roundRect(ctx, x, y, cardW, cardH, 24);
      ctx.fillStyle = 'rgba(18, 26, 42, 0.92)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#9db1c9';
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.label, x + 28, y + 46);

      ctx.fillStyle = st.accent;
      ctx.font = '900 46px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.val, x + 28, y + 104);
    });

    // Badges Strip
    const badgesY = curY + 2 * (cardH + 22) + 12;
    const badges = runSummary.badges || [];
    if (badges.length) {
      let bx = 56;
      ctx.font = '900 22px system-ui, sans-serif';
      for (const b of badges.slice(0, 3)) {
        const txt = `${b.icon} ${b.label}`;
        const bw = Math.min(315, ctx.measureText(txt).width + 44);
        if (bx + bw > W - 56) break;
        roundRect(ctx, bx, badgesY, bw, 52, 26);
        ctx.fillStyle = 'rgba(0, 217, 255, 0.14)';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(0, 217, 255, 0.45)';
        ctx.stroke();

        ctx.fillStyle = '#e8f4ff';
        ctx.textAlign = 'center';
        ctx.fillText(txt, bx + bw * 0.5, badgesY + 27);
        bx += bw + 14;
      }
    }

    // Bottom CTA Dock
    const ctaY = H - 208;
    roundRect(ctx, 56, ctaY, W - 112, 152, 28);
    const ctaGrad = ctx.createLinearGradient(56, ctaY, W - 56, ctaY + 152);
    ctaGrad.addColorStop(0, '#ff8b1f');
    ctaGrad.addColorStop(1, '#ff4d2e');
    ctx.fillStyle = ctaGrad;
    ctx.fill();

    ctx.fillStyle = '#090d16';
    ctx.textAlign = 'center';
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('⚔️ ¿SUPERAS MI FANTASMA EN L\'ARRABASSADA?', W * 0.5, ctaY + 46);

    ctx.font = '900 28px monospace';
    ctx.fillText(shareUrl.replace(/^https?:\/\//, '').slice(0, 48), W * 0.5, ctaY + 92);

    ctx.font = '800 21px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
    ctx.fillText('JUEGA GRATIS EN MÓVIL O PC · SIN DESCARGAS', W * 0.5, ctaY + 128);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return { blob, dataUrl };
}

export async function copyToClipboard(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

export async function shareOrDownloadCard({ blob, filename, title, text, url }) {
  if (blob && typeof navigator !== 'undefined' && navigator.share) {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, text, files: [file] });
        return { method: 'webshare' };
      }
      await navigator.share({ title, text, url });
    } catch (err) {
      if (err?.name === 'AbortError') return { method: 'cancelled' };
    }
  }

  if (blob) {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
  }
  if (text) {
    await copyToClipboard(text);
  }
  return { method: 'download' };
}
