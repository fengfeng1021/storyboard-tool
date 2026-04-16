import { useRef } from 'react';
import { Edges } from '@react-three/drei';
import { useAppStore } from '../../store';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';

interface PointerCaptureTarget {
  setPointerCapture(id: number): void;
  releasePointerCapture(id: number): void;
}

const sharedBoxGeometry = new THREE.BoxGeometry(1, 1, 1);

interface JointProps {
  humanoidId: string;
  name: string;
  pivot: [number, number, number];
  meshPosition: [number, number, number];
  scale: [number, number, number];
  defaultRotation?: [number, number, number];
  children?: React.ReactNode;
}

const Joint = ({ humanoidId, name, pivot, meshPosition, scale, defaultRotation = [0, 0, 0], children }: JointProps) => {
  const setSelected3DNode = useAppStore((state) => state.setSelected3DNode);
  const selected3DNode = useAppStore((state) => state.selected3DNode);
  const mode = useAppStore((state) => state.mode);
  const transformMode = useAppStore((state) => state.transformMode);
  const rotations = useAppStore((state) => state.humanoids.find(h => h.id === humanoidId)?.rotations || {});
  const currentRot = rotations[name] || defaultRotation;

  const isSelected = selected3DNode === name;

  const onPointerDown = (e: any) => {
    if (mode !== '3D_CONTROL') return;

    // 如果是平移模式，不停止冒泡，讓父層 Humanoid 處理整體位移
    if (transformMode === 'translate') {
      return;
    }

    e.stopPropagation();
    setSelected3DNode(name);
  };

  return (
    <group position={pivot} rotation={currentRot} name={name}>
      <mesh
        geometry={sharedBoxGeometry}
        position={meshPosition}
        scale={scale}
        userData={{ isBone: true }}
        onPointerDown={onPointerDown}
      >
        <meshBasicMaterial color={isSelected ? "#fca5a5" : "white"} />
        <Edges geometry={sharedBoxGeometry} color={isSelected ? "#ef4444" : "black"} threshold={15} scale={1.02} />
      </mesh>
      {children}
    </group>
  );
};

export const Humanoid = ({ id, position, scale = [1, 1, 1], gender = 'male' }: { id: string; position: [number, number, number], scale?: [number, number, number], gender?: 'male' | 'female' }) => {
  const setSelected3DNode = useAppStore((state) => state.setSelected3DNode);
  const updateNodePosition = useAppStore((state) => state.updateNodePosition);
  const mode = useAppStore((state) => state.mode);
  const transformMode = useAppStore((state) => state.transformMode);
  const groupRef = useRef<THREE.Group>(null);

  const { camera, raycaster, pointer } = useThree();
  const dragState = useRef({
    isDragging: false,
    offset: new THREE.Vector3()
  });

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== '3D_CONTROL') return;

    // 只有在平移模式或點擊非骨骼區域時才觸發 Root 選取
    if (transformMode === 'translate') {
      e.stopPropagation();
      setSelected3DNode(`${id}_Root`);
    } else {
      return; // 讓事件繼續傳給 Joint
    }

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
    if (!dragState.current.isDragging) return;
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
        updateNodePosition(id, [groupRef.current.position.x, groupRef.current.position.y, position[2]]);
      }
    }
  };

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      name={`${id}_Root`}
      userData={{ isRoot: true }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerOut={onPointerUp}
    >

      {/* Torso */}
      <Joint humanoidId={id} name={`${id}_Torso`} pivot={[0, 2, 0]} meshPosition={[0, 0, 0]} scale={gender === 'female' ? [1.0, 1.4, 0.5] : [1.2, 1.5, 0.6]}>

        {/* Head */}
        <Joint humanoidId={id} name={`${id}_Head`} pivot={[0, 0.75, 0]} meshPosition={[0, 0.4, 0]} scale={[0.8, 0.8, 0.8]}>
          <group position={[0, 0.4, 0.401]}>
            <mesh><planeGeometry args={[0.05, 0.6]} /><meshBasicMaterial color="black" /></mesh>
            <mesh><planeGeometry args={[0.5, 0.05]} /><meshBasicMaterial color="black" /></mesh>
          </group>
          {/* Gender Distinction: Hair / Face Shape */}
          {gender === 'female' && (
            <>
              {/* 頂部頭髮 */}
              <mesh position={[0, 0.7, -0.1]}>
                <boxGeometry args={[0.95, 0.35, 0.95]} />
                <meshBasicMaterial color="#c49a75" />
              </mesh>
              {/* 長髮尾 (加長至背部) */}
              <mesh position={[0, -0.1, -0.45]}>
                <boxGeometry args={[0.95, 1.4, 0.25]} />
                <meshBasicMaterial color="#c49a75" />
              </mesh>
              {/* 劉海 (Bangs) */}
              <mesh position={[0, 0.6, 0.4]}>
                <boxGeometry args={[0.95, 0.25, 0.15]} />
                <meshBasicMaterial color="#c49a75" />
              </mesh>
              {/* 兩側鬢角 */}
              <mesh position={[-0.45, 0.3, 0.2]}>
                <boxGeometry args={[0.1, 0.6, 0.3]} />
                <meshBasicMaterial color="#c49a75" />
              </mesh>
              <mesh position={[0.45, 0.3, 0.2]}>
                <boxGeometry args={[0.1, 0.6, 0.3]} />
                <meshBasicMaterial color="#c49a75" />
              </mesh>
            </>
          )}
          {gender === 'male' && (
            <mesh position={[0, 0.8, 0]}>
              <boxGeometry args={[0.85, 0.15, 0.85]} />
              <meshBasicMaterial color="#1a1a1a" />
            </mesh>
          )}
        </Joint>

        {/* Left Arm */}
        <Joint humanoidId={id} name={`${id}_LeftUpperArm`} pivot={[-0.8, 0.6, 0]} meshPosition={[0, -0.5, 0]} scale={[0.4, 1.2, 0.4]}>
          <Joint humanoidId={id} name={`${id}_LeftLowerArm`} pivot={[0, -1.1, 0]} meshPosition={[0, -0.6, 0]} scale={[0.3, 1.2, 0.3]} />
        </Joint>

        {/* Right Arm */}
        <Joint humanoidId={id} name={`${id}_RightUpperArm`} pivot={[0.8, 0.6, 0]} meshPosition={[0, -0.5, 0]} scale={[0.4, 1.2, 0.4]}>
          <Joint humanoidId={id} name={`${id}_RightLowerArm`} pivot={[0, -1.1, 0]} meshPosition={[0, -0.6, 0]} scale={[0.3, 1.2, 0.3]} />
        </Joint>

        {/* Left Leg */}
        <Joint humanoidId={id} name={`${id}_LeftUpperLeg`} pivot={[-0.4, -0.8, 0]} meshPosition={[0, -0.7, 0]} scale={[0.45, 1.4, 0.45]}>
          <Joint humanoidId={id} name={`${id}_LeftLowerLeg`} pivot={[0, -1.4, 0]} meshPosition={[0, -0.7, 0]} scale={[0.35, 1.4, 0.35]} />
        </Joint>

        {/* Right Leg */}
        <Joint humanoidId={id} name={`${id}_RightUpperLeg`} pivot={[0.4, -0.8, 0]} meshPosition={[0, -0.7, 0]} scale={[0.45, 1.4, 0.45]}>
          <Joint humanoidId={id} name={`${id}_RightLowerLeg`} pivot={[0, -1.4, 0]} meshPosition={[0, -0.7, 0]} scale={[0.35, 1.4, 0.35]} />
        </Joint>

      </Joint>
    </group>
  );
};