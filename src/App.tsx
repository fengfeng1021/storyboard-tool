import { useEffect, useRef, useState } from 'react';
import { Scene } from './components/3D/Scene';
import { Toolbar } from './components/UI/Toolbar';
import { fabric } from 'fabric';
import { useAppStore } from './store';
import { Library, X } from 'lucide-react';

// 擴充 Fabric.js 原生支援 Photoshop 般像素級即時橡皮擦 (Destination-out)
if (typeof window !== 'undefined' && typeof fabric !== 'undefined' && !(fabric as any).EraserBrush) {
  (fabric as any).EraserBrush = fabric.util.createClass(fabric.PencilBrush, {
    type: 'eraser',
    _render: function(ctx: CanvasRenderingContext2D) {
      // 利用透明上層畫布 (contextTop) 繪製橡皮擦的範圍預覽圈
      const renderCtx = ctx || this.canvas.contextTop;
      if (this._points && this._points.length > 0) {
        const pt = this._points[this._points.length - 1];
        renderCtx.save();
        renderCtx.beginPath();
        // 畫出對應橡皮擦大小的圓圈
        renderCtx.arc(pt.x, pt.y, this.width / 2, 0, Math.PI * 2);
        renderCtx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        renderCtx.lineWidth = 1.5;
        renderCtx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        renderCtx.fill();
        renderCtx.stroke();
        renderCtx.restore();
      }
    },
    onMouseMove: function(pointer: any, options: any) {
      this.callSuper('onMouseMove', pointer, options);
      if (this.canvas._isCurrentlyDrawing) {
        // 觸發主畫布重繪，交由下方的全域 renderAll 攔截處理即時擦除
        this.canvas.requestRenderAll();
      }
    },
    createPath: function(pathData: any) {
      const path = this.callSuper('createPath', pathData);
      path.globalCompositeOperation = 'destination-out';
      path.stroke = 'rgba(0,0,0,1)';
      return path;
    }
  });

  // 核心 Hack：攔截 Fabric 的全域渲染循環
  // 確保在主畫布畫完所有物件後，將「還未鬆手的橡皮擦軌跡」以 destination-out 疊加挖空
  const originalRenderAll = fabric.Canvas.prototype.renderAll;
  fabric.Canvas.prototype.renderAll = function() {
    originalRenderAll.call(this);
    // 使用 as any 繞過 Fabric 內部私有屬性的 TS 嚴格檢查
    const self = this as any;
    if (self.isDrawingMode && self.freeDrawingBrush && self.freeDrawingBrush.type === 'eraser' && self._isCurrentlyDrawing) {
      const ctx = self.contextContainer as CanvasRenderingContext2D;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      self.freeDrawingBrush._setBrushStyles(ctx);
      // 強制使用 PencilBrush 的 _render 邏輯
      (fabric.PencilBrush.prototype as any)._render.call(self.freeDrawingBrush, ctx);
      ctx.restore();
    }
    return this;
  };
}

function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const fabricRef = useRef<HTMLCanvasElement>(null);
  const canvasInstance = useRef<fabric.Canvas | null>(null);
  const [scale, setScale] = useState(1);
  const mode = useAppStore((state) => state.mode);
  const drawingMode = useAppStore((state) => state.drawingMode);
  const brushColor = useAppStore((state) => state.brushColor);
  const brushSize = useAppStore((state) => state.brushSize);
  const eraserSize = useAppStore((state) => state.eraserSize);
  const pushHistory = useAppStore((state) => state.pushHistory);
  const popHistory = useAppStore((state) => state.popHistory);
  const drawingDraftAction = useAppStore((state) => state.drawingDraftAction);
  const setDrawingDraftAction = useAppStore((state) => state.setDrawingDraftAction);
  const { isLibraryOpen, setIsLibraryOpen, activeCategory, setActiveCategory, libraryModels, addHumanoid, addSceneObject } = useAppStore();

  // Initialize Fabric
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const activeObjects = canvasInstance.current?.getActiveObjects();
        if (activeObjects && activeObjects.length > 0) {
          activeObjects.forEach((obj) => canvasInstance.current?.remove(obj));
          canvasInstance.current?.discardActiveObject();
        }
      }
    };

    if (fabricRef.current && !canvasInstance.current) {
      canvasInstance.current = new fabric.Canvas(fabricRef.current, {
        width: 1920,
        height: 1080,
        isDrawingMode: drawingMode === 'draw',
      });
      canvasInstance.current.freeDrawingBrush.width = 5;
      canvasInstance.current.freeDrawingBrush.color = 'red';

      // 監聽物件變更存入歷史，匯出 globalCompositeOperation 確保橡皮擦 Undo 正常
      canvasInstance.current.on('object:modified', () => {
        pushHistory(canvasInstance.current?.toJSON(['globalCompositeOperation']));
      });
      
      // Setup Delete key mapping
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (canvasInstance.current) {
        canvasInstance.current.dispose();
        canvasInstance.current = null;
      }
    };
  }, []);

  // Sync Fabric Mode & Brush Settings
  useEffect(() => {
    if (canvasInstance.current) {
      canvasInstance.current.isDrawingMode = mode === '3D_DRAWING' && drawingMode === 'draw';
      canvasInstance.current.selection = drawingMode === 'select';
      
      if (canvasInstance.current.freeDrawingBrush) {
        canvasInstance.current.freeDrawingBrush.color = brushColor;
        canvasInstance.current.freeDrawingBrush.width = brushSize;
      }

      canvasInstance.current.forEachObject(obj => {
        obj.selectable = drawingMode === 'select';
        obj.evented = drawingMode === 'select';
      });
      canvasInstance.current.requestRenderAll();
    }
  }, [mode, drawingMode, brushColor, brushSize]);

  // Sync Fabric Mode, Brush & Photoshop-like Eraser
  useEffect(() => {
    if (!canvasInstance.current) return;
    const canvas = canvasInstance.current;

    // 每次切換模式時重置物件狀態
    canvas.forEachObject(obj => {
      obj.selectable = drawingMode === 'select';
      obj.evented = drawingMode === 'select';
    });

    if (mode === '3D_DRAWING') {
      if (drawingMode === 'draw') {
        canvas.isDrawingMode = true;
        // 加入型別防護並使用 as any 繞過 BaseBrush.type 檢查
        if (!canvas.freeDrawingBrush || (canvas.freeDrawingBrush as any).type !== 'pencil') {
          canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
        }
        canvas.freeDrawingBrush.color = brushColor;
        canvas.freeDrawingBrush.width = brushSize;
      } else if (drawingMode === 'erase') {
        canvas.isDrawingMode = true;
        // 加入型別防護並使用 as any 繞過 BaseBrush.type 檢查
        if (!canvas.freeDrawingBrush || (canvas.freeDrawingBrush as any).type !== 'eraser') {
          canvas.freeDrawingBrush = new (fabric as any).EraserBrush(canvas);
        }
        canvas.freeDrawingBrush.width = eraserSize;
      } else {
        canvas.isDrawingMode = false;
      }
    } else {
      canvas.isDrawingMode = false;
    }
    
    canvas.requestRenderAll();
  }, [mode, drawingMode, brushColor, brushSize, eraserSize]);

  // drawingDraftAction 'cancel' = 清除畫布筆畫
  useEffect(() => {
    if (!drawingDraftAction || !canvasInstance.current) return;
    if (drawingDraftAction === 'cancel') {
      canvasInstance.current.clear();
    }
    setDrawingDraftAction(null);
  }, [drawingDraftAction, setDrawingDraftAction]);

  // 監聽繪製完成，單一出口寫入歷史紀錄
  useEffect(() => {
    if (!canvasInstance.current) return;
    const canvas = canvasInstance.current;
    
    const handlePathCreated = () => {
      // 序列化時強行保留橡皮擦的穿透屬性
      pushHistory(canvas.toJSON(['globalCompositeOperation']));
    };

    canvas.on('path:created', handlePathCreated);
    return () => {
      canvas.off('path:created', handlePathCreated);
    };
  }, [pushHistory]);

  // 雙指點擊復原 (Global Undo)
  useEffect(() => {
    const handleTouch = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const previous = popHistory();
        if (previous && canvasInstance.current) {
          canvasInstance.current.loadFromJSON(previous.fabricState, () => {
            canvasInstance.current?.requestRenderAll();
          });
        }
      }
    };
    window.addEventListener('touchstart', handleTouch);
    return () => window.removeEventListener('touchstart', handleTouch);
  }, []);

  // 暴露 Undo 給全域 (供 Toolbar 使用)
  useEffect(() => {
    (window as any).triggerUndo = () => {
      const previous = popHistory();
      if (previous && canvasInstance.current) {
        canvasInstance.current.loadFromJSON(previous.fabricState, () => {
          canvasInstance.current?.requestRenderAll();
        });
      }
    };
  }, []);

  // Dynamic 16:9 scaling
  useEffect(() => {
    const handleResize = () => {
      const isTablet = window.innerWidth >= 768;
      const bottomSpace = isTablet ? 180 : 140; 
      
      // 移除邊距，使用全量視窗寬高以達成「滿版」效果
      const screenW = window.innerWidth;
      const screenH = window.innerHeight - bottomSpace; 
      
      const targetRatio = 16 / 9;
      const screenRatio = screenW / screenH;
      
      // 根據剩餘空間計算最佳擬合縮放係數，維持 16:9 不變形
      let newScale = screenRatio > targetRatio ? screenH / 1080 : screenW / 1920;
      setScale(newScale);
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="w-screen h-screen overflow-hidden bg-gray-900 flex flex-col relative">
      {/* 模型庫側邊欄：獨立於所有容器外，擁有最高層級 */}
      <div className={`fixed top-0 left-0 h-full w-72 md:w-96 bg-white/90 backdrop-blur-2xl border-r border-white/20 z-[1000] transition-transform duration-500 ease-out shadow-[20px_0_50px_rgba(0,0,0,0.3)] ${isLibraryOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 md:p-10 flex flex-col h-full">
          <div className="flex justify-between items-center mb-8 pb-4 border-b border-gray-200">
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 flex items-center gap-3">
              <Library className="text-indigo-600 w-8 h-8" />
              模型庫
            </h2>
            <button onClick={() => setIsLibraryOpen(false)} className="p-2 md:p-3 text-gray-400 hover:text-black hover:bg-gray-100 rounded-2xl transition-all">
              <X size={32} />
            </button>
          </div>

          <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
            {['人物類', '常用幾何', '家具類'].map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat as any)}
                className={`px-5 py-2.5 rounded-full text-sm md:text-base font-bold whitespace-nowrap transition-all ${activeCategory === cat ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col gap-4 pr-2">
            {libraryModels.filter(m => m.category === activeCategory).map(model => (
              <button
                key={model.id}
                onClick={() => { 
                  pushHistory(canvasInstance.current?.toJSON());
                  if (model.type === 'humanoid') {
                    addHumanoid(model); 
                  } else {
                    addSceneObject(model);
                  }
                  setIsLibraryOpen(false); 
                }}
                className="p-5 md:p-7 bg-white hover:bg-indigo-50 hover:scale-[1.02] active:scale-[0.98] rounded-3xl shadow-sm text-left transition-all border border-gray-100 group"
              >
                <span className="font-bold text-lg md:text-xl text-gray-900 group-hover:text-indigo-700 block mb-1">{model.name}</span>
                <span className="text-sm text-gray-500">點擊即刻配置至畫布中心</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 畫布容器 */}
      <div className="flex-1 relative flex justify-center items-center overflow-hidden">
        <div 
          ref={containerRef}
          style={{
            width: 1920, height: 1080,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
            position: 'absolute',
            backgroundColor: '#f0f0f0',
            overflow: 'hidden',
            boxShadow: '0 0 100px rgba(0,0,0,0.4)',
            willChange: 'transform' // 優化移動端渲染效能
          }}
        >
          {/* 進入繪圖模式時，底層 3D 場景產生景深暗化圖層效果 */}
          <div style={{ position: 'absolute', inset: 0, opacity: mode === '3D_DRAWING' ? 0.35 : 1, transition: 'opacity 0.4s ease-out', pointerEvents: mode === '3D_DRAWING' ? 'none' : 'auto' }}>
            <Scene />
          </div>
          {/* Fabric 畫布：在所有模式下保持可見作為永久 2D 標注層 */}
          <div 
            className="absolute inset-0 z-10"
            style={{
              pointerEvents: mode === '3D_DRAWING' ? 'auto' : 'none',
              width: 1920,
              height: 1080
            }}
          >
            <canvas ref={fabricRef} id="fabric-layer" style={{ width: '1920px', height: '1080px' }} />
          </div>
        </div>
      </div>
      
      {/* 獨立的底部工具列區塊：添加背景模糊與邊界感，防止視覺遮擋 */}
      <div className="h-[140px] md:h-[180px] shrink-0 w-full flex flex-col justify-center items-center relative z-50 bg-gray-900/60 backdrop-blur-xl border-t border-white/10">
        <Toolbar />
      </div>
    </div>
  );
}

export default App;
