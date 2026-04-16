import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store';
import { type ThreeEvent } from '@react-three/fiber';

interface DrawingStrokeProps {
  id: string;
  points: [number, number, number][];
  color: string;
  radius?: number;
  position?: [number, number, number];
}

export const DrawingStroke = ({ id, points, color, radius = 0.04, position = [0, 0, 0] }: DrawingStrokeProps) => {
  const setSelected3DNode = useAppStore((state) => state.setSelected3DNode);
  const selected3DNode = useAppStore((state) => state.selected3DNode);
  const mode = useAppStore((state) => state.mode);
  const isSelected = selected3DNode === id;
  const groupRef = useRef<THREE.Group>(null);

  const { tubeGeometry, lineColor } = useMemo(() => {
    if (points.length < 2) return { tubeGeometry: null, lineColor: color };

    // 把 2D 畫布座標插值成平滑曲線，取每隔 2 點避免過密
    const sampled = points.filter((_, i) => i % 2 === 0);
    if (sampled.length < 2) sampled.push(points[points.length - 1]);

    const vec3Points = sampled.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(vec3Points, false, 'catmullrom', 0.5);

    // tubularSegments 與曲線長度成比例，保持精度又不過度細分
    const totalLen = curve.getLength();
    const segments = Math.max(8, Math.round(totalLen / radius * 4));

    const geo = new THREE.TubeGeometry(curve, Math.min(segments, 512), radius, 8, false);
    return { tubeGeometry: geo, lineColor: color };
  }, [points, color, radius]);

  if (!tubeGeometry) return null;

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== '3D_CONTROL') return;
    e.stopPropagation();
    setSelected3DNode(id);
  };

  return (
    <group ref={groupRef} position={position} name={id} userData={{ isSceneObject: true }}>
      <mesh geometry={tubeGeometry} onPointerDown={handlePointerDown}>
        {/* meshBasicMaterial 不依賴任何光源，線條永遠可見 */}
        <meshBasicMaterial
          color={isSelected ? '#ff4444' : lineColor}
        />
      </mesh>
      {/* 端點球：讓筆畫頭尾看起來圓潤 */}
      {[points[0], points[points.length - 1]].map((pt, i) => (
        <mesh key={i} position={pt}>
          <sphereGeometry args={[radius, 8, 8]} />
          <meshBasicMaterial color={isSelected ? '#ff4444' : lineColor} />
        </mesh>
      ))}
    </group>
  );
};
