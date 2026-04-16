import { useState, useRef } from 'react';
import { Line, Html } from '@react-three/drei';
import { useAppStore } from '../../store';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Trash2 } from 'lucide-react';

const StrokeObject = ({ stroke }: { stroke: any }) => {
  const { id, points, color, position = [0, 0, 0] } = stroke;
  const mode = useAppStore((state) => state.mode);
  const transformMode = useAppStore((state) => state.transformMode);
  const selected3DNode = useAppStore((state) => state.selected3DNode);
  const setSelected3DNode = useAppStore((state) => state.setSelected3DNode);
  const updateNodePosition = useAppStore((state) => state.updateNodePosition);
  const removeObject = useAppStore((state) => state.removeObject);

  const groupRef = useRef<THREE.Group>(null);
  const isSelected = selected3DNode === id;
  const { camera, raycaster, pointer } = useThree();
  const dragState = useRef({ isDragging: false, offset: new THREE.Vector3() });

  const onPointerDown = (e: any) => {
    if (mode !== '3D_CONTROL') return;
    e.stopPropagation();
    setSelected3DNode(id);

    if (transformMode !== 'translate') return;

    e.target.setPointerCapture(e.pointerId);
    raycaster.setFromCamera(pointer, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -position[2]);
    const intersection = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, intersection);
    
    dragState.current = {
      isDragging: true,
      offset: new THREE.Vector3(position[0], position[1], position[2]).sub(intersection)
    };
  };

  const onPointerMove = (e: any) => {
    if (!dragState.current.isDragging || transformMode !== 'translate') return;
    e.stopPropagation();

    raycaster.setFromCamera(pointer, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -position[2]);
    const intersection = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plane, intersection)) {
      const newPos = intersection.add(dragState.current.offset);
      updateNodePosition(id, [newPos.x, newPos.y, position[2]]);
    }
  };

  const onPointerUp = (e: any) => {
    if (dragState.current.isDragging) {
      e.stopPropagation();
      e.target.releasePointerCapture(e.pointerId);
      dragState.current.isDragging = false;
    }
  };

  return (
    <group 
      ref={groupRef} 
      position={position} 
      name={id}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerOut={onPointerUp}
    >
      <Line points={points} color={isSelected ? '#ef4444' : color} lineWidth={isSelected ? 8 : 5} />
      
      {isSelected && mode === '3D_CONTROL' && (
        <Html position={[0, 0, 0]} center zIndexRange={[100, 0]}>
          <div className="flex gap-2 bg-white/90 p-2 rounded-xl shadow-lg backdrop-blur-md border border-gray-200 pointer-events-auto">
            <button 
              onClick={(e) => { e.stopPropagation(); removeObject(id); }}
              className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
              title="刪除"
            ><Trash2 size={16} /></button>
          </div>
        </Html>
      )}
    </group>
  );
};

export const StrokeLayer = () => {
  const mode = useAppStore((state) => state.mode);
  const strokes = useAppStore((state) => state.strokes);
  const addStroke = useAppStore((state) => state.addStroke);
  
  const [currentPoints, setCurrentPoints] = useState<[number, number, number][]>([]);
  const isDrawing = useRef(false);

  const handlePointerDown = (e: any) => {
    if (mode !== '3D_DRAWING') return;
    e.stopPropagation();
    isDrawing.current = true;
    setCurrentPoints([[e.point.x, e.point.y, e.point.z]]);
  };

  const handlePointerMove = (e: any) => {
    if (mode !== '3D_DRAWING' || !isDrawing.current) return;
    e.stopPropagation();
    setCurrentPoints((prev) => [...prev, [e.point.x, e.point.y, e.point.z]]);
  };

  const handlePointerUp = (e: any) => {
    if (mode !== '3D_DRAWING' || !isDrawing.current) return;
    e.stopPropagation();
    isDrawing.current = false;
    if (currentPoints.length > 1) {
      addStroke({
        id: `S_${Date.now()}`,
        points: currentPoints,
        color: 'red'
      });
    }
    setCurrentPoints([]);
  };

  return (
    <group>
      {/* Invisible plane to catch raycaster in drawing mode at Z=0 */}
      <mesh 
        position={[0, 0, 0]} 
        visible={mode === '3D_DRAWING'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerOut={handlePointerUp}
      >
        <planeGeometry args={[100, 100]} />
        {/* We use basic material with 0 opacity so it catches rays but is invisible.
            visible={false} ignores raycasting in ThreeJS sometimes, so we use opacity instead if needed.
            But in R3F, visible={false} meshes CAN be raycasted if we don't disable raycast.
            Actually, it's safer to use it physically visible but transparent. */}
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Render saved strokes */}
      {strokes.map((stroke) => (
        <StrokeObject key={stroke.id} stroke={stroke} />
      ))}

      {/* Render current stroke */}
      {currentPoints.length > 1 && (
        <Line 
          points={currentPoints} 
          color="red" 
          lineWidth={5} 
        />
      )}
    </group>
  );
};
