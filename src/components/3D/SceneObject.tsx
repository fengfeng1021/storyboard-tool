import { useRef, useState, useEffect } from 'react';
import { Edges } from '@react-three/drei';
import { useAppStore } from '../../store';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';

interface PointerCaptureTarget {
  setPointerCapture(id: number): void;
  releasePointerCapture(id: number): void;
}

const sharedBoxGeometry = new THREE.BoxGeometry(1, 1, 1);
const sharedPlaneGeometry = new THREE.PlaneGeometry(1, 1);
const sharedSphereGeometry = new THREE.SphereGeometry(0.5, 32, 32);

interface SceneObjectProps {
  name: string;
  position: [number, number, number];
  type: 'box' | 'plane' | 'sphere' | 'composite' | 'drawing';
  subType?: 'table' | 'chair';
  scale?: [number, number, number];
  textureUrl?: string;
}

export const SceneObject = ({ name, position, type, subType, scale = [1, 1, 1], textureUrl }: SceneObjectProps) => {
  const setSelected3DNode = useAppStore((state) => state.setSelected3DNode);
  const updateNodePosition = useAppStore((state) => state.updateNodePosition);
  const selected3DNode = useAppStore((state) => state.selected3DNode);
  const mode = useAppStore((state) => state.mode);
  const transformMode = useAppStore((state) => state.transformMode);
  const groupRef = useRef<THREE.Group>(null);
  const isSelected = selected3DNode === name;

  const { camera, raycaster, pointer } = useThree();
  const dragState = useRef({
    isDragging: false,
    offset: new THREE.Vector3()
  });

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== '3D_CONTROL') return;
    e.stopPropagation();
    setSelected3DNode(name);

    if (transformMode !== 'translate') return;

    (e.target as unknown as PointerCaptureTarget).setPointerCapture(e.pointerId);

    raycaster.setFromCamera(pointer, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -position[2]);
    const intersection = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, intersection);
    
    dragState.current = {
      isDragging: true,
      offset: new THREE.Vector3(position[0], position[1], position[2]).sub(intersection)
    };
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!dragState.current.isDragging || transformMode !== 'translate') return;
    e.stopPropagation();

    raycaster.setFromCamera(pointer, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -position[2]);
    const intersection = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plane, intersection)) {
      const newPos = intersection.add(dragState.current.offset);
      if (groupRef.current) {
        groupRef.current.position.set(newPos.x, newPos.y, position[2]);
      }
    }
  };

  const onPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (dragState.current.isDragging) {
      e.stopPropagation();
      (e.target as unknown as PointerCaptureTarget).releasePointerCapture(e.pointerId);
      dragState.current.isDragging = false;
      if (groupRef.current) {
        updateNodePosition(name, [groupRef.current.position.x, groupRef.current.position.y, position[2]]);
      }
    }
  };

  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (type === 'drawing' && textureUrl) {
      // 使用原生 Image 確保 Blob URL 能正確載入
      const img = new window.Image();
      img.src = textureUrl;
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.needsUpdate = true;
        tex.colorSpace = THREE.SRGBColorSpace;
        // 關閉 mipmaps 避免邊緣模糊，確保紋理像素精確對齊
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        // 注意：不設 premultiplyAlpha，PNG 本身已含正確 Alpha 通道
        // 若再設 premultiplyAlpha=true 會讓 Three.js 二次預乘，導致線條完全變透明
        setTexture(tex);
      };
    }
  }, [type, textureUrl]);

  const renderMesh = () => {
    if (type === 'drawing') {
      return (
        // 強制 renderOrder=999 於序列最後繪製，完美配合 depthWrite={false}，徹底解決線條被背景遮擋與變透明的問題
        <mesh geometry={sharedPlaneGeometry} scale={scale} renderOrder={999}>
          {texture ? (
            <meshBasicMaterial 
              map={texture} 
              transparent={true}
              alphaTest={0.01}
              depthWrite={false} 
              side={THREE.DoubleSide}
              blending={THREE.NormalBlending}
            />
          ) : (
            <meshBasicMaterial color="#ffffff" transparent opacity={0.2} side={THREE.DoubleSide} />
          )}
          {isSelected && <Edges geometry={sharedPlaneGeometry} color="#ef4444" threshold={15} scale={1.02} />}
        </mesh>
      );
    }

    if (type === 'composite') {
      const isTable = subType === 'table';
      return (
        <group scale={scale}>
          {/* 桌面/座墊 */}
          <mesh position={[0, isTable ? 0.8 : 0.4, 0]} scale={isTable ? [2, 0.1, 1.2] : [0.6, 0.1, 0.6]} geometry={sharedBoxGeometry}>
            <meshBasicMaterial color={isSelected ? "#e2e8f0" : "lightgray"} />
            <Edges geometry={sharedBoxGeometry} color={isSelected ? "#ef4444" : "black"} threshold={15} scale={1.01} />
          </mesh>
          {/* 四個桌腳/椅腳 */}
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => (
            <mesh 
              key={i} 
              position={[x * (isTable ? 0.9 : 0.25), isTable ? 0.35 : 0.15, z * (isTable ? 0.5 : 0.25)]} 
              scale={isTable ? [0.1, 0.8, 0.1] : [0.05, 0.4, 0.05]} 
              geometry={sharedBoxGeometry}
            >
              <meshBasicMaterial color={isSelected ? "#e2e8f0" : "lightgray"} />
              <Edges geometry={sharedBoxGeometry} color={isSelected ? "#ef4444" : "black"} threshold={15} scale={1.01} />
            </mesh>
          ))}
          {/* 椅子靠背 */}
          {!isTable && (
            <mesh position={[0, 0.7, -0.28]} scale={[0.6, 0.6, 0.05]} geometry={sharedBoxGeometry}>
              <meshBasicMaterial color={isSelected ? "#e2e8f0" : "lightgray"} />
              <Edges geometry={sharedBoxGeometry} color={isSelected ? "#ef4444" : "black"} threshold={15} scale={1.01} />
            </mesh>
          )}
        </group>
      );
    }

    let geo: THREE.BufferGeometry = sharedBoxGeometry;
    if (type === 'plane') geo = sharedPlaneGeometry;
    if (type === 'sphere') geo = sharedSphereGeometry;

    return (
      <mesh geometry={geo} scale={scale}>
        <meshBasicMaterial color={isSelected ? "#e2e8f0" : "lightgray"} />
        <Edges geometry={geo} color={isSelected ? "#ef4444" : "black"} threshold={15} scale={1.01} />
      </mesh>
    );
  };

  return (
    <group 
      ref={groupRef} 
      position={position} 
      name={name}
      userData={{ isSceneObject: true }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerOut={onPointerUp}
    >
      {renderMesh()}
    </group>
  );
};