/**
 * Exportación de IBScoutGenerator: cada filmina sale a 1080×1350 exactos
 * (tamaño de Instagram 4:5), como PNG suelto o todas juntas en un PDF.
 */
const SLIDE_W = 1080;
const SLIDE_H = 1350;

const SAIRA_URL = 'https://fonts.googleapis.com/css2?family=Saira:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,500;1,600;1,700;1,800;1,900&display=swap';

/** Carga Saira una sola vez (las filminas del Figma usan esa fuente). */
export function ensureSairaFont() {
  if (typeof document === 'undefined' || document.getElementById('ibsg-saira')) return;
  const link = document.createElement('link');
  link.id = 'ibsg-saira';
  link.rel = 'stylesheet';
  link.href = SAIRA_URL;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}

const safeName = (text: string) => text
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'informe';

async function capture(node: HTMLElement, type: 'png' | 'jpeg'): Promise<string> {
  const { toPng, toJpeg } = await import('html-to-image');
  await document.fonts?.ready;
  const options = {
    width: SLIDE_W,
    height: node.offsetHeight || SLIDE_H,
    pixelRatio: 1,
    cacheBust: false,
    backgroundColor: '#0a0e0c',
    // La captura se hace sin la escala de la vista previa
    style: { transform: 'none', margin: '0' },
  };
  return type === 'png' ? toPng(node, options) : toJpeg(node, { ...options, quality: 0.93 });
}

function download(href: string, fileName: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function exportSlidePng(node: HTMLElement, reportName: string, index: number) {
  const url = await capture(node, 'png');
  download(url, `${safeName(reportName)}-${String(index + 1).padStart(2, '0')}.png`);
}

export async function exportSlidesPng(nodes: HTMLElement[], reportName: string) {
  for (let i = 0; i < nodes.length; i += 1) {
    await exportSlidePng(nodes[i], reportName, i);
    // Pausa corta para que el navegador no bloquee las descargas seguidas
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
}

export async function exportSlidesPdf(nodes: HTMLElement[], reportName: string) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [SLIDE_W, SLIDE_H], hotfixes: ['px_scaling'], compress: true });
  for (let i = 0; i < nodes.length; i += 1) {
    const height = nodes[i].offsetHeight || SLIDE_H;
    if (i > 0) pdf.addPage([SLIDE_W, height], 'portrait');
    const image = await capture(nodes[i], 'jpeg');
    pdf.addImage(image, 'JPEG', 0, 0, SLIDE_W, height);
  }
  pdf.save(`${safeName(reportName)}.pdf`);
}

/** La placa vertical del jugador en JPG, al doble de tamaño para que el texto salga nítido. */
export async function exportCardJpg(node: HTMLElement, playerName: string) {
  const { toCanvas } = await import('html-to-image');
  await document.fonts?.ready;
  const canvas = await toCanvas(node, { width: node.offsetWidth, height: node.offsetHeight, pixelRatio: 2, backgroundColor: '#0a0e0c' });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('No se pudo armar la imagen.');
  const url = URL.createObjectURL(blob);
  const name = `informe-${safeName(playerName)}.jpg`;
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { name, size: blob.size };
}

/** Achica la foto de portada antes de guardarla (viaja dentro del informe a la nube). */
export function resizeImageFile(file: File, maxSide = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
