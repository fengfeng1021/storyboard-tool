export const exportCompositePNG = () => {
  const r3fCanvas = document.querySelector('canvas[data-engine^="three.js"]') as HTMLCanvasElement;
  const fabricCanvas = document.querySelector('.upper-canvas') as HTMLCanvasElement || document.querySelector('#fabric-layer') as HTMLCanvasElement;

  if (!r3fCanvas || !fabricCanvas) {
    console.error('Required canvases not found.');
    return;
  }

  // Create composite offscreen canvas
  const composite = document.createElement('canvas');
  composite.width = 1920;
  composite.height = 1080;
  const ctx = composite.getContext('2d');

  if (ctx) {
    // 1. Draw 3D Layer
    ctx.drawImage(r3fCanvas, 0, 0, 1920, 1080);
    // 2. Draw 2D Fabric Layer
    ctx.drawImage(fabricCanvas, 0, 0, 1920, 1080);

    const dataURL = composite.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataURL;
    a.download = `storyboard_export_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
};
