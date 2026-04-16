import { create } from 'zustand';

export type AppMode = '3D_CONTROL' | '3D_DRAWING';

export interface HumanoidData {
  id: string;
  gender?: 'male' | 'female';
  position: [number, number, number];
  rotations: Record<string, [number, number, number]>;
  scale: [number, number, number];
}

export interface SceneObjectData {
  id: string;
  type: 'box' | 'plane' | 'sphere' | 'composite' | 'drawing';
  subType?: 'table' | 'chair';
  position: [number, number, number];
  scale: [number, number, number];
  textureUrl?: string;
}

export type DrawingMode = 'draw' | 'select' | 'erase';

export interface StrokeData {
  id: string;
  points: [number, number, number][];
  color: string;
  radius?: number;
  position?: [number, number, number];
}

export type LibraryCategory = '人物類' | '常用幾何' | '家具類' | '自訂頁面';

export interface LibraryModel {
  id: string;
  name: string;
  category: LibraryCategory;
  type: 'humanoid' | 'box' | 'sphere' | 'plane' | 'composite' | 'stroke' | 'drawing';
  rotations?: Record<string, [number, number, number]>;
  textureUrl?: string;
  defaultScale?: [number, number, number];
  fullState?: any; // 用於儲存完整的所有骨骼、顏色、點位等狀態
}

interface AppState {
  mode: AppMode;
  drawingMode: DrawingMode;
  selected3DNode: string | null;
  transformMode: 'translate' | 'rotate' | 'scale';
  humanoids: HumanoidData[];
  sceneObjects: SceneObjectData[];
  setMode: (mode: AppMode) => void;
  setDrawingMode: (mode: DrawingMode) => void;
  setSelected3DNode: (node: string | null) => void;
  setTransformMode: (mode: 'translate' | 'rotate' | 'scale') => void;
  cameraPosition: [number, number, number];
  cameraRotation: [number, number, number];
  setCameraSettings: (position: [number, number, number], rotation: [number, number, number]) => void;
  addHumanoid: (preset?: LibraryModel) => void;
  addSceneObject: (typeOrPreset: 'box' | 'plane' | 'sphere' | LibraryModel) => void;
  addDrawingObject: (textureUrl: string, position: [number, number, number], scale: [number, number, number]) => void;
  addStrokeObject: (strokes: { points: [number, number, number][]; color: string; radius: number }[]) => void;
  drawingDraftAction: 'confirm' | 'cancel' | null;
  setDrawingDraftAction: (action: 'confirm' | 'cancel' | null) => void;
  updateNodePosition: (id: string, position: [number, number, number]) => void;
  updateNodeScale: (id: string, scale: [number, number, number]) => void;
  updateBoneRotation: (humanoidId: string, boneName: string, rotation: [number, number, number]) => void;
  removeObject: (id: string) => void;
  saveToLibrary: (id: string) => void;
  strokes: StrokeData[];
  libraryModels: LibraryModel[];
  addStroke: (stroke: StrokeData) => void;
  isLibraryOpen: boolean;
  setIsLibraryOpen: (open: boolean) => void;
  activeCategory: LibraryCategory;
  setActiveCategory: (category: LibraryCategory) => void;
  brushColor: string;
  brushSize: number;
  eraserSize: number;
  setBrushColor: (color: string) => void;
  setBrushSize: (size: number) => void;
  setEraserSize: (size: number) => void;
  history: { humanoids: HumanoidData[], sceneObjects: SceneObjectData[], strokes: StrokeData[], fabricState: any }[];
  pushHistory: (fabricState: any) => void;
  popHistory: () => { humanoids: HumanoidData[], sceneObjects: SceneObjectData[], strokes: StrokeData[], fabricState: any } | null;
}

export const useAppStore = create<AppState>((set, get) => ({
  history: [],
  pushHistory: (fabricState) => set((state) => ({
    history: [...state.history, { 
      humanoids: JSON.parse(JSON.stringify(state.humanoids)), 
      sceneObjects: JSON.parse(JSON.stringify(state.sceneObjects)),
      strokes: JSON.parse(JSON.stringify(state.strokes)),
      fabricState 
    }].slice(-30) // 保留最近 30 步紀錄
  })),
  popHistory: () => {
    const state = get();
    if (state.history.length === 0) return null;
    const newHistory = [...state.history];
    const previous = newHistory.pop();
    set({ 
      history: newHistory,
      humanoids: previous!.humanoids,
      sceneObjects: previous!.sceneObjects,
      strokes: previous!.strokes ?? []
    });
    return previous!;
  },
  brushColor: '#ff0000',
  brushSize: 5,
  eraserSize: 20,
  setBrushColor: (brushColor) => set({ brushColor }),
  setBrushSize: (brushSize) => set({ brushSize }),
  setEraserSize: (eraserSize) => set({ eraserSize }),
  isLibraryOpen: false,
  setIsLibraryOpen: (isLibraryOpen) => set({ isLibraryOpen }),
  activeCategory: '人物類',
  setActiveCategory: (activeCategory) => set({ activeCategory }),
  mode: '3D_CONTROL',
  drawingMode: 'draw',
  selected3DNode: null,
  transformMode: 'translate',
  cameraPosition: [0, 2, 8],
  cameraRotation: [0, 0, 0],
humanoids: [{ id: 'H_1', position: [0, 2, 0], rotations: {}, scale: [1, 1, 1] }],
  sceneObjects: [
    { id: 'Box1', type: 'box', position: [2, -1, 0], scale: [1, 1, 1] }
  ],
  drawingDraftAction: null,
  setDrawingDraftAction: (action) => set({ drawingDraftAction: action }),
  addDrawingObject: (textureUrl, position, scale) => set((state) => ({
    sceneObjects: [...state.sceneObjects, {
      id: `Drawing_${Date.now()}`,
      type: 'drawing',
      textureUrl,
      position,
      scale
    }]
  })),
  addStrokeObject: (newStrokes) => set((state) => ({
    strokes: [
      ...state.strokes,
      ...newStrokes.map((s, i) => ({
        id: `Stroke_${Date.now()}_${i}`,
        points: s.points,
        color: s.color,
        radius: s.radius
      } as StrokeData))
    ]
  })),
  strokes: [],
  libraryModels: [
    { id: 'preset_male', name: '預設男性 (Male)', category: '人物類', type: 'humanoid', rotations: {} },
    { id: 'preset_female', name: '預設女性 (Female)', category: '人物類', type: 'humanoid', rotations: {} },
    { id: 'geo_cube', name: '正方體', category: '常用幾何', type: 'box', defaultScale: [1, 1, 1] },
    { id: 'geo_rect', name: '長方體', category: '常用幾何', type: 'box', defaultScale: [2, 1, 1] },
    { id: 'geo_sphere', name: '球體', category: '常用幾何', type: 'sphere', defaultScale: [1, 1, 1] },
    // 家具現在改為 composite 類型，會由獨立組件渲染多個方塊（桌面+桌腳）
    { id: 'furn_table', name: '精細桌子', category: '家具類', type: 'composite' },
    { id: 'furn_chair', name: '精細椅子', category: '家具類', type: 'composite' }
  ],
  setMode: (mode) => set({ mode }),
  setDrawingMode: (drawingMode) => set({ drawingMode }),
  setSelected3DNode: (node) => set({ selected3DNode: node }),
  setTransformMode: (transformMode) => set({ transformMode }),
  setCameraSettings: (position, rotation) => set({ cameraPosition: position, cameraRotation: rotation }),
  addHumanoid: (preset) => set((state) => ({ 
    humanoids: [...state.humanoids, { 
      id: `H_${Date.now()}`, 
      gender: preset?.id.includes('female') ? 'female' : 'male',
      position: [(Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4], 
      rotations: preset ? { ...preset.rotations } : {},
      scale: [1, 1, 1]
    }] 
  })),
  addSceneObject: (typeOrPreset) => set((state) => {
    let type: 'box' | 'plane' | 'sphere' | 'composite' = 'box';
    let scale: [number, number, number] = [1, 1, 1];
    let subType: 'table' | 'chair' | undefined;

    if (typeof typeOrPreset === 'string') {
      type = typeOrPreset as 'box' | 'plane';
    } else {
      type = typeOrPreset.type as 'box' | 'plane' | 'sphere' | 'composite';
      if (typeOrPreset.defaultScale) scale = [...typeOrPreset.defaultScale];
      if (type === 'composite') {
        subType = typeOrPreset.id.includes('table') ? 'table' : 'chair';
      }
    }
    return {
      sceneObjects: [...state.sceneObjects, { id: `O_${Date.now()}`, type, subType, position: [(Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4], scale }]
    };
  }),
  updateNodePosition: (id, position) => set((state) => ({
    humanoids: state.humanoids.map(h => h.id === id || `${h.id}_Root` === id ? { ...h, position } : h),
    sceneObjects: state.sceneObjects.map(o => o.id === id ? { ...o, position } : o),
    strokes: state.strokes ? state.strokes.map(s => s.id === id ? { ...s, position } : s) : []
  })),
  updateNodeScale: (id, scale) => set((state) => ({
    humanoids: state.humanoids.map(h => h.id === id || `${h.id}_Root` === id ? { ...h, scale } : h),
    sceneObjects: state.sceneObjects.map(o => o.id === id ? { ...o, scale } : o)
  })),
  updateBoneRotation: (humanoidId, boneName, rotation) => set((state) => ({
    humanoids: state.humanoids.map(h => h.id === humanoidId ? {
      ...h,
      rotations: { ...h.rotations, [boneName]: rotation }
    } : h)
  })),
  removeObject: (id) => set((state) => {
    const isHumanoid = id.includes('_Root');
    const cleanId = isHumanoid ? id.replace('_Root', '') : id;
    return {
      humanoids: state.humanoids.filter(h => h.id !== cleanId),
      sceneObjects: state.sceneObjects.filter(o => o.id !== cleanId),
      strokes: state.strokes ? state.strokes.filter(s => s.id !== cleanId) : [],
      selected3DNode: state.selected3DNode === id ? null : state.selected3DNode
    };
  }),
  saveToLibrary: (id) => set((state) => {
    const cleanId = id.replace('_Root', '');
    let newModel: LibraryModel | null = null;

    const h = state.humanoids.find(h => h.id === cleanId);
    if (h) {
      newModel = {
        id: `lib_${Date.now()}`,
        name: `自訂角色 ${state.libraryModels.length}`,
        category: '自訂頁面',
        type: 'humanoid',
        fullState: JSON.parse(JSON.stringify(h))
      };
    }

    const o = state.sceneObjects.find(o => o.id === cleanId);
    if (o) {
      newModel = {
        id: `lib_${Date.now()}`,
        name: `自訂物件 ${state.libraryModels.length}`,
        category: '自訂頁面',
        type: o.type,
        fullState: JSON.parse(JSON.stringify(o))
      };
    }

    if (!newModel) return state;
    alert(`已儲存至模型庫「自訂頁面」！`);
    return { libraryModels: [...state.libraryModels, newModel] };
  }),
  addStroke: (stroke) => set((state) => ({ strokes: [...state.strokes, stroke] }))
}));
