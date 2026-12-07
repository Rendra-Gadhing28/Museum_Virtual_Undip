import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

const FilmicContrastShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.02 },
    uVignette: { value: 0.12 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Filmic micro-contrast in linear space
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);

      // Subtle atmospheric vignette
      float dist = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.38, 0.92, dist);
      col *= (1.0 - vig * uVignette);

      gl_FragColor = vec4(col, texel.a);
    }
  `,
}

/**
 * Zone1PostProcessing — Pipeline grafis High/FPS khusus Zona 1:
 * - MSAA HalfFloat render target
 * - Selective HDR UnrealBloomPass (hanya menyinari jendela matahari HDR, sunbeam, kristal, dan kilau brass)
 * - Filmic micro-contrast & soft vignette ShaderPass
 * - OutputPass (ACESFilmicToneMapping + sRGB conversion tunggal)
 */
export function Zone1PostProcessing() {
  const { gl, scene, camera, size } = useThree()

  const pipeline = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, size.width),
      Math.max(1, size.height),
      {
        type: THREE.HalfFloatType,
        samples: 4,
      },
    )

    const composer = new EffectComposer(gl, rt)
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)

    const renderPass = new RenderPass(scene, camera)
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.12,
      0.38,
      1.05,
    )
    const contrastPass = new ShaderPass(FilmicContrastShader)
    const outputPass = new OutputPass()

    composer.addPass(renderPass)
    composer.addPass(bloomPass)
    composer.addPass(contrastPass)
    composer.addPass(outputPass)

    return { composer, rt, bloomPass, contrastPass, renderPass, outputPass }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera])

  useEffect(() => {
    pipeline.composer.setPixelRatio(gl.getPixelRatio())
    pipeline.composer.setSize(size.width, size.height)
  }, [pipeline, gl, size.width, size.height])

  useEffect(() => {
    return () => {
      pipeline.bloomPass.dispose()
      pipeline.composer.dispose()
      pipeline.rt.dispose()
    }
  }, [pipeline])

  useFrame((_, delta) => {
    pipeline.composer.render(delta)
  }, 1)

  return null
}
