// gpu-logic.js (V_95): the pure half of js/world3d-gpu.js. Which chip draws, and which half of a frame is slow.

/** "ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)" -> "Intel UHD Graphics 620" */
export function chipName(raw) {
  const text = String(raw || '').trim();
  const angle = text.match(/^ANGLE \((.*)\)$/);
  const name = angle ? (angle[1].split(', ')[1] || angle[1]) : text;
  return name
    .replace(/^ANGLE Metal Renderer: /, '')
    .replace(/ \(0x[0-9a-f]+\)/gi, '')
    .replace(/ (Direct3D|OpenGL|Vulkan|D3D)\S*( .*)?$/, '')
    .replace(/\((R|TM)\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

/** The browser draws with the processor: no graphics chip, or it is switched off in the settings. */
export const isSoftware = (raw) => /swiftshader|llvmpipe|softpipe|basic render|software (raster|render|adapter)/i.test(String(raw || ''));

/** The middle of the last times, or null when nothing was measured. */
export function middle(list) {
  if (!list.length) return null;
  return [...list].sort((a, b) => a - b)[list.length >> 1];
}

/** What to say about a run: `gapMs` between frames, `cpuMs` our own code, `gpuMs` the chip (null: cannot be measured). */
export function slowHalf({ gapMs, cpuMs, gpuMs, software }) {
  if (software) return 'trình duyệt không dùng chip đồ họa';
  if (gapMs <= 17.5) return 'mượt, không bên nào chậm';
  if (gpuMs != null && gpuMs > cpuMs && gpuMs > gapMs * 0.6) return 'chip đồ họa chậm hơn';
  if (cpuMs > gapMs * 0.6) return 'phần tính toán chậm hơn';
  return gpuMs == null ? 'không đo được chip đồ họa' : 'cả hai đều rảnh, trình duyệt hoặc máy đang giữ lại';
}
