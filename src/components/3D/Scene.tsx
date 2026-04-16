import { useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { TransformControls } from '@react-three/drei';
import * as THREE from 'three';
import { Humanoid } from './Humanoid';
import { SceneObject } from './SceneObject';
import { DrawingStroke } from './DrawingStroke';
import { useAppStore } from '../../store';

const ControlsAdapter = () => {
  const { scene } = useThree();
  const selected3DNode = useAppStore((state) => state.selected3DNode);
  const mode = useAppStore((state) => state.mode);
  const transformMode = useAppStore((state) => state.transformMode);
  const [targetObject, setTargetObject] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    if (selected3DNode) {
      const obj = scene.getObjectByName(selected3DNode);
      if (obj) {
        setTargetObject(obj);
      } else {
        setTargetObject(null);
      }
    } else {
      setTargetObject(null);
    }
  }, [selected3DNode, scene]);

const isBone = targetObject?.userData?.isBone;
  const activeMode = transformMode === 'scale' ? 'translate' : transformMode;
  const activeSpace = activeMode === 'rotate' ? 'local' : 'world';
  const updateBoneRotation = useAppStore((state) => state.updateBoneRotation);

  const handleTransformEnd = () => {
    if (isBone && activeMode === 'rotate') {
      const rot = targetObject!.rotation;
      const humanoidId = targetObject!.name.split('_')[0];
      updateBoneRotation(humanoidId, targetObject!.name, [rot.x, rot.y, rot.z]);
    }
  };

  return (
    <>
      {targetObject && mode === '3D_CONTROL' && (
        <TransformControls
          object={targetObject}
          mode={isBone ? 'rotate' : activeMode}
          space={activeSpace}
          size={1.2}
          onMouseUp={handleTransformEnd}
        />
      )}
    </>
  );
};

// Removed BackgroundDeselect since we use Canvas onPointerMissed

const CameraManager = () => {
  const { camera } = useThree();
  const cameraPosition = useAppStore((state) => state.cameraPosition);
  const cameraRotation = useAppStore((state) => state.cameraRotation);

  useEffect(() => {
    camera.position.set(...cameraPosition);
    camera.rotation.set(...cameraRotation);
    camera.updateProjectionMatrix();
  }, [camera, cameraPosition, cameraRotation]);

  return null;
};

export const Scene = () => {
  const humanoids = useAppStore((state) => state.humanoids);
  const sceneObjects = useAppStore((state) => state.sceneObjects);
  const strokes = useAppStore((state) => state.strokes);
  const mode = useAppStore((state) => state.mode);
  const setSelected3DNode = useAppStore((state) => state.setSelected3DNode);

  return (
    <div className="absolute inset-0 z-0" style={{ width: 1920, height: 1080 }}>
      <Canvas 
        gl={{ preserveDrawingBuffer: true }} 
        resize={{ offsetSize: true }}
        style={{ width: '100%', height: '100%' }}
        camera={{ position: [0, 2, 8], fov: 45 }}
        onPointerMissed={() => {
          if (mode === '3D_CONTROL') {
            setSelected3DNode(null);
          }
        }}
      >
        {/* 固定水平地面 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.5, 0]} receiveShadow>
          <planeGeometry args={[100, 100]} />
          <meshStandardMaterial color="#f8f9fa" />
          <gridHelper args={[100, 100, '#e2e8f0', '#edf2f7']} rotation={[Math.PI / 2, 0, 0]} />
        </mesh>

        {sceneObjects.map(obj => (
          <SceneObject key={obj.id} name={obj.id} type={obj.type} subType={obj.subType} position={obj.position} scale={obj.scale} textureUrl={obj.textureUrl} />
        ))}
        {humanoids.map(hum => (
          <Humanoid key={hum.id} id={hum.id} position={hum.position} scale={hum.scale} gender={hum.gender} />
        ))}
        {/* 3D 筆畫：從 Fabric 路徑直接轉換的 TubeGeometry */}
        {strokes.map(stroke => (
          <DrawingStroke
            key={stroke.id}
            id={stroke.id}
            points={stroke.points}
            color={stroke.color}
            radius={stroke.radius ?? 0.04}
            position={stroke.position}
          />
        ))}
        <ControlsAdapter />
        <CameraManager />
      </Canvas>
    </div>
  );
};

