import { useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import type { CameraView } from '#/features/viewer3d/cameraPath'

/** Puts the camera where the frame says, before the frame is drawn (no controls, no `useFrame`). */
export function CameraRig(props: { view: CameraView }) {
  const camera = useThree((state) => state.camera)
  const { position, target } = props.view
  useLayoutEffect(() => {
    camera.position.copy(position)
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }, [camera, position, target])
  return null
}
