import { Camera, PenIcon, Download, Rotate3D, Move3D, MousePointer2, ArrowUpDown, Library, X, Maximize, Save, Trash2, Video, Eraser, Undo2, Settings2, Check } from 'lucide-react';
import { useAppStore } from '../../store';
import { exportCompositePNG } from '../../utils/export';
import { useState } from 'react';

export const Toolbar = () => {
  const mode = useAppStore((state) => state.mode);
  const selected3DNode = useAppStore((state) => state.selected3DNode);
  const isLibraryOpen = useAppStore((state) => state.isLibraryOpen);
  const setIsLibraryOpen = useAppStore((state) => state.setIsLibraryOpen);
  const [isCameraPanelOpen, setIsCameraPanelOpen] = useState(false);
  const [isBrushPanelOpen, setIsBrushPanelOpen] = useState(false);
  const updateNodePosition = useAppStore((state) => state.updateNodePosition);
  const updateNodeScale = useAppStore((state) => state.updateNodeScale);
  const humanoids = useAppStore((state) => state.humanoids);
  const sceneObjects = useAppStore((state) => state.sceneObjects);
  const cameraPosition = useAppStore((state) => state.cameraPosition);
  const cameraRotation = useAppStore((state) => state.cameraRotation);
  const setCameraSettings = useAppStore((state) => state.setCameraSettings);
  const strokes = useAppStore((state) => state.strokes);

  // 計算選中物件的狀態
  let selectedZ = 0;
  let selectedScale = 1;
  if (selected3DNode) {
    const isHumanoid = selected3DNode.includes('_Root');
    if (isHumanoid) {
      const h = humanoids.find(h => `${h.id}_Root` === selected3DNode);
      if (h) {
        selectedZ = h.position[2];
        selectedScale = h.scale?.[0] || 1;
      }
    } else {
      const o = sceneObjects.find(o => o.id === selected3DNode);
      if (o) {
        selectedZ = o.position[2];
        selectedScale = o.scale[0];
      } else {
        const s = strokes?.find(s => s.id === selected3DNode);
        if (s?.position) selectedZ = s.position[2];
      }
    }
  }

  const handleDepthChange = (val: number) => {
    if (!selected3DNode) return;
    const newZ = val;
    const isHumanoid = selected3DNode.includes('_Root');
    const id = isHumanoid ? selected3DNode.replace('_Root', '') : selected3DNode;
    let currentPos: [number, number, number] = [0, 0, 0];
    if (isHumanoid) {
      const h = humanoids.find(h => h.id === id);
      if (h) currentPos = [...h.position];
    } else {
      const o = sceneObjects.find(o => o.id === id);
      if (o) currentPos = [...o.position];
    }
    currentPos[2] = newZ;
    updateNodePosition(id, currentPos);
  };

  const handleScaleChange = (val: number) => {
    if (!selected3DNode) return;
    const s = val;
    const isHumanoid = selected3DNode.includes('_Root');
    const id = isHumanoid ? selected3DNode.replace('_Root', '') : selected3DNode;
    updateNodeScale(id, [s, s, s]);
  };
  const setMode = useAppStore((state) => state.setMode);
  const drawingMode = useAppStore((state) => state.drawingMode);
  const setDrawingMode = useAppStore((state) => state.setDrawingMode);
  const brushColor = useAppStore((state) => state.brushColor);
  const setBrushColor = useAppStore((state) => state.setBrushColor);
  const brushSize = useAppStore((state) => state.brushSize);
  const setBrushSize = useAppStore((state) => state.setBrushSize);
  const eraserSize = useAppStore((state) => state.eraserSize);
  const setEraserSize = useAppStore((state) => state.setEraserSize);
  const transformMode = useAppStore((state) => state.transformMode);
  const setTransformMode = useAppStore((state) => state.setTransformMode);
  const removeObject = useAppStore((state) => state.removeObject);
  const saveToLibrary = useAppStore((state) => state.saveToLibrary);
  const setDrawingDraftAction = useAppStore((state) => state.setDrawingDraftAction);

  // 當處於繪圖模式時，強制渲染繪圖專屬 UI
  if (mode === '3D_DRAWING') {
    return (
      <div className="flex flex-col gap-4 items-center animate-in fade-in zoom-in duration-300 z-50">
        
        {/* 畫筆設定面板 */}
        {isBrushPanelOpen && (
          <div className="absolute bottom-full mb-6 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-xl border border-gray-200/50 p-6 rounded-3xl shadow-2xl w-[320px] pointer-events-auto z-[100]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-800 flex items-center gap-2"><Settings2 size={20} /> 工具設定</h3>
              <button onClick={() => setIsBrushPanelOpen(false)} className="text-gray-500 hover:text-gray-800 p-1"><X size={20} /></button>
            </div>
            <div className="space-y-5">
              {drawingMode === 'draw' && (
                <>
                  <div>
                    <p className="text-sm font-semibold text-gray-700 mb-2">顏色 (Color)</p>
                    <input type="color" value={brushColor} onChange={(e) => setBrushColor(e.target.value)} className="w-full h-10 rounded-lg cursor-pointer border-0 p-0" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-700 mb-2 flex justify-between"><span>粗細 (Size)</span><span className="text-indigo-600">{brushSize}px</span></p>
                    <input type="range" min="1" max="50" step="1" value={brushSize} onChange={(e) => setBrushSize(parseFloat(e.target.value))} className="w-full accent-indigo-500" />
                  </div>
                </>
              )}
              {drawingMode === 'erase' && (
                <div>
                  <p className="text-sm font-semibold text-gray-700 mb-2 flex justify-between"><span>橡皮擦範圍</span><span className="text-pink-600">{eraserSize}px</span></p>
                  <input type="range" min="5" max="100" step="1" value={eraserSize} onChange={(e) => setEraserSize(parseFloat(e.target.value))} className="w-full accent-pink-500" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* 繪圖工具列 */}
        <div className="flex bg-white/90 p-3 md:p-4 rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.3)] backdrop-blur-xl gap-2 md:gap-4 pointer-events-auto items-center border border-white/50">
          <button onClick={() => { setDrawingMode('draw'); setIsBrushPanelOpen(drawingMode === 'draw' ? !isBrushPanelOpen : true); }} className={`p-4 md:p-5 rounded-2xl transition-all ${drawingMode === 'draw' ? 'bg-blue-500 text-white shadow-lg' : 'text-gray-700 hover:bg-gray-100'}`} title="畫筆 (再次點擊開啟設定)"><PenIcon size={28}/></button>
          <button onClick={() => { setDrawingMode('erase'); setIsBrushPanelOpen(drawingMode === 'erase' ? !isBrushPanelOpen : true); }} className={`p-4 md:p-5 rounded-2xl transition-all ${drawingMode === 'erase' ? 'bg-pink-500 text-white shadow-lg' : 'text-gray-700 hover:bg-gray-100'}`} title="橡皮擦 (再次點擊開啟設定)"><Eraser size={28}/></button>
          <button onClick={() => { setDrawingMode('select'); setIsBrushPanelOpen(false); }} className={`p-4 md:p-5 rounded-2xl transition-all ${drawingMode === 'select' ? 'bg-indigo-500 text-white shadow-lg' : 'text-gray-700 hover:bg-gray-100'}`} title="框選 / 移動"><MousePointer2 size={28}/></button>

          <div className="w-px h-12 bg-gray-300 mx-1 md:mx-3"></div>

          {/* Undo */}
          <button
            onClick={() => { if ((window as any).triggerUndo) (window as any).triggerUndo(); }}
            className="p-4 md:p-5 rounded-2xl text-gray-700 hover:bg-gray-100 transition-all"
            title="復原 (Undo)"
          >
            <Undo2 size={28}/>
          </button>

          {/* 清除畫布 */}
          <button
            onClick={() => setDrawingDraftAction('cancel')}
            className="px-5 py-4 md:px-6 md:py-5 text-red-500 hover:bg-red-50 font-black rounded-2xl flex items-center gap-3 transition-all"
            title="清除全部筆畫"
          >
            <Trash2 size={28}/> <span className="hidden md:inline text-lg">清除</span>
          </button>

          {/* 完成繪圖（保留筆畫，切回 3D 控制） */}
          <button
            onClick={() => setMode('3D_CONTROL')}
            className="px-5 py-4 md:px-8 md:py-5 bg-indigo-500 hover:bg-indigo-400 text-white font-black rounded-2xl flex items-center gap-3 transition-all shadow-xl shadow-indigo-500/40 hover:scale-105 active:scale-95"
            title="完成繪圖，切回 3D 控制模式（筆畫保留）"
          >
            <Check size={28} strokeWidth={3}/> <span className="hidden md:inline text-lg">完成</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Camera Settings Panel */}
      {isCameraPanelOpen && (
        <div className="absolute bottom-full mb-6 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-xl border border-gray-200/50 p-6 md:p-8 rounded-3xl shadow-2xl w-[320px] md:w-[420px] pointer-events-auto z-[100] md:[&_input[type=range]]:h-3 md:[&_p]:text-base md:[&_span]:text-sm md:[&_.font-mono]:text-base">
          <div className="flex justify-between items-center mb-4 md:mb-6">
            <h3 className="font-bold text-gray-800 md:text-xl flex items-center gap-2 md:gap-3"><Video className="w-[18px] h-[18px] md:w-[24px] md:h-[24px]" /> 攝影機控制</h3>
            <button onClick={() => setIsCameraPanelOpen(false)} className="text-gray-500 hover:text-gray-800 p-2"><X className="w-[18px] h-[18px] md:w-[28px] md:h-[28px]" /></button>
          </div>
          
          <div className="space-y-4">
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">位置 (Position)</p>
              {(['X', 'Y', 'Z'] as const).map((axis, i) => (
                <div key={`pos-${axis}`} className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono w-4 text-gray-500">{axis}</span>
                  <input 
                    type="range" min="-20" max="20" step="0.5" 
                    value={cameraPosition[i]} 
                    onChange={(e) => {
                      const newPos = [...cameraPosition] as [number, number, number];
                      newPos[i] = parseFloat(e.target.value);
                      setCameraSettings(newPos, cameraRotation);
                    }}
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-xs font-mono w-8 text-right text-gray-600">{cameraPosition[i].toFixed(1)}</span>
                </div>
              ))}
            </div>
            
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">旋轉 (Rotation)</p>
              {(['X', 'Y', 'Z'] as const).map((axis, i) => (
                <div key={`rot-${axis}`} className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono w-4 text-gray-500">{axis}</span>
                  <input 
                    type="range" min={-Math.PI} max={Math.PI} step="0.05" 
                    value={cameraRotation[i]} 
                    onChange={(e) => {
                      const newRot = [...cameraRotation] as [number, number, number];
                      newRot[i] = parseFloat(e.target.value);
                      setCameraSettings(cameraPosition, newRot);
                    }}
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-xs font-mono w-8 text-right text-gray-600">{(cameraRotation[i] * (180 / Math.PI)).toFixed(0)}°</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="z-50 flex flex-col items-center gap-3">

        {/* Contextual Properties Panel (Scale & Depth) */}
        {mode === '3D_CONTROL' && selected3DNode && !selected3DNode.includes('Upper') && !selected3DNode.includes('Lower') && !selected3DNode.includes('Torso') && !selected3DNode.includes('Head') && (
          <div className="flex flex-col gap-3 md:gap-4 bg-white/90 p-4 md:p-5 rounded-2xl shadow-lg backdrop-blur-md border border-white/40 pointer-events-auto">
            <div className="flex items-center gap-3 md:gap-4">
              <ArrowUpDown size={16} className="text-blue-600 rotate-90 md:w-6 md:h-6" />
              <span className="text-xs md:text-sm font-bold text-gray-500 w-12 md:w-16">深度 Z</span>
              <input type="range" min="-20" max="20" step="0.01" value={selectedZ} onChange={(e) => handleDepthChange(parseFloat(e.target.value))} className="w-32 md:w-48 accent-blue-500 md:h-2 cursor-pointer" />
              <input 
                type="number" step="0.01" value={selectedZ} 
                onChange={(e) => handleDepthChange(parseFloat(e.target.value) || 0)}
                className="text-xs md:text-sm font-mono w-14 bg-gray-100 border-none rounded px-1 text-blue-600 focus:ring-1 ring-blue-400" 
              />
            </div>
            <div className="flex items-center gap-3 md:gap-4">
              <Maximize size={16} className="text-indigo-600 md:w-6 md:h-6" />
              <span className="text-xs md:text-sm font-bold text-gray-500 w-12 md:w-16">縮放 S</span>
              <input type="range" min="0.01" max="10" step="0.01" value={selectedScale} onChange={(e) => handleScaleChange(parseFloat(e.target.value))} className="w-32 md:w-48 accent-indigo-500 md:h-2 cursor-pointer" />
              <input 
                type="number" step="0.01" value={selectedScale} 
                onChange={(e) => handleScaleChange(parseFloat(e.target.value) || 1)}
                className="text-xs md:text-sm font-mono w-14 bg-gray-100 border-none rounded px-1 text-indigo-600 focus:ring-1 ring-indigo-400" 
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-center items-center gap-3 sm:gap-4 md:gap-5 p-3 md:p-4 glass-panel rounded-2xl max-w-[95vw] md:[&_button]:px-5 md:[&_button]:py-3 md:[&_svg]:w-[24px] md:[&_svg]:h-[24px] md:[&_span]:text-base md:[&_.w-px]:h-10">

          <button
            onClick={() => setIsLibraryOpen(!isLibraryOpen)}
            className={`px-3 py-2 rounded-xl flex items-center gap-2 transition-all shadow-md ${isLibraryOpen ? 'bg-indigo-500 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            title="開啟模型庫"
          >
            <Library size={18} />
            <span className="font-medium text-sm hidden sm:inline">Library</span>
          </button>

          <div className="w-px h-8 bg-gray-300 mx-1"></div>

          <div className="flex bg-white/50 rounded-xl p-1 shadow-inner">
            <button
              onClick={() => { setMode('3D_DRAWING'); setDrawingMode('draw'); }}
              className="px-6 py-2 bg-indigo-600 text-white hover:bg-indigo-500 shadow-lg font-bold rounded-lg flex items-center gap-2 transition-all mr-2"
              title="開啟繪圖圖層"
            >
              <PenIcon size={18} />
              <span className="text-sm">繪製草稿</span>
            </button>

            <button
              onClick={() => setIsCameraPanelOpen(!isCameraPanelOpen)}
              className={`px-3 py-2 mr-1 rounded-lg flex items-center gap-1 transition-all ${isCameraPanelOpen ? 'bg-indigo-500 text-white shadow-md' : 'text-gray-700 hover:bg-white/60'
                }`}
              title="攝影機視角調整"
            >
              <Video size={18} />
            </button>
            <div className="w-px h-6 bg-gray-300 mx-1 self-center"></div>

            <button
              onClick={() => setMode('3D_CONTROL')}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-all ${mode === '3D_CONTROL' ? 'bg-blue-500 text-white shadow-md' : 'text-gray-700 hover:bg-white/60'
                }`}
              title="3D Control Mode"
            >
              <Camera size={18} />
              <span className="font-medium text-sm">Control</span>
            </button>

            </div>

          <div className="w-px h-8 bg-gray-300"></div>

          {mode === '3D_CONTROL' && (
            <div className="flex bg-white/50 rounded-xl p-1 shadow-inner mr-2">
              <button
                onClick={() => setTransformMode('translate')}
                className={`px-3 py-2 rounded-lg flex items-center gap-1 transition-all ${transformMode === 'translate' ? 'bg-blue-500 text-white' : 'text-gray-700 hover:bg-white/60'
                  }`}
              >
                <Move3D size={18} />
              </button>
              <button
                onClick={() => setTransformMode('rotate')}
                className={`px-3 py-2 rounded-lg flex items-center gap-1 transition-all ${transformMode === 'rotate' ? 'bg-blue-500 text-white' : 'text-gray-700 hover:bg-white/60'
                  }`}
              >
                <Rotate3D size={18} />
              </button>
              </div>
          )}

          <button
            onClick={() => {
              if ((window as any).triggerUndo) (window as any).triggerUndo();
            }}
            className="px-4 py-2 rounded-xl bg-white text-gray-700 hover:bg-gray-50 flex items-center gap-2 shadow-md border border-gray-100 transition-colors"
            title="復原 (Undo) - 雙指點擊亦可"
          >
            <Undo2 size={18} />
            <span className="font-medium text-sm hidden md:inline">復原</span>
          </button>

          <button
            onClick={exportCompositePNG}
            className="px-4 py-2 rounded-xl bg-gray-900 text-white flex items-center gap-2 hover:bg-gray-800 transition-colors shadow-lg"
          >
            <Download size={18} />
            <span className="font-medium text-sm">Export</span>
          </button>

          {/* Contextual Action Buttons */}
          {selected3DNode && mode === '3D_CONTROL' && (
            <>
              <div className="w-px h-8 bg-gray-300 mx-1"></div>
              <div className="flex bg-white/50 rounded-xl p-1 shadow-inner">
                <button
                  onClick={() => saveToLibrary(selected3DNode)}
                  className="px-3 py-2 rounded-lg text-blue-600 hover:bg-white/60 transition-all flex items-center gap-1"
                  title="Save to Library"
                >
                  <Save size={18} />
                </button>
                <button
                  onClick={() => removeObject(selected3DNode)}
                  className="px-3 py-2 rounded-lg text-red-600 hover:bg-white/60 transition-all flex items-center gap-1"
                  title="Delete Object"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </>
          )}

        </div>
      </div>
    </>
  );
};
