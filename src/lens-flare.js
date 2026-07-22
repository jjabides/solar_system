/**
 * Lens Flare by Anderson Mancini
 * Based on: https://github.com/ektogamat/R3F-Ultimate-Lens-Flare
 */
import * as THREE from "three"
import * as MATH from "./math.js"
import * as GPU from "./gpu.js"
export let params = {}

/**
 * @param {Boolean | undefined} enabled Enable or disable the effect
 * @param {THREE.Vector3 | undefined} lensPosition The lens position in Vector3 format
 * @param {Number | undefined} opacity The opacity for this effect
 * @param {THREE.Color | undefined} colorGain The colorGain in RGB format
 * @param {Number | undefined} starPoints The integer number of star points
 * @param {Number | undefined} glareSize The float number of glare size
 * @param {Number | undefined} flareSize The float number of flare size
 * @param {Number | undefined} flareSpeed The float number of the flare animation speed. Set 0 to disable
 * @param {Number | undefined} flareShape The float number to define the flare shape. Higher number sharper
 * @param {Number | undefined} haloScale The float number to define the halo of startBurst scale
 * @param {Boolean | undefined} animated Enable or disable the flare rotation animation
 * @param {Boolean | undefined} anamorphic Enable or disable the anamorphic flare shape
 * @param {Boolean | undefined} secondaryGhosts Enable or disable the secondary ghosts
 * @param {Boolean | undefined} starBurst Enable or disable the star burst. Disable for better performance
 * @param {Number | undefined} ghostScale The float number of the ghosts scale
 * @param {Boolean | undefined} aditionalStreaks Enable or disable the aditional streaks
 * @param {Boolean | undefined} followMouse Enable or disable follow mouse lens flare
 */

class LensFlareParams {
    target = null
    enabled = true
    lensPosition = new THREE.Vector3(25, 2, -40)
    opacity = 0.8
    colorGain = new THREE.Color(95, 12, 10)
    starPoints = 5.0
    glareSize = 0.55
    flareSize = 0.004
    flareSpeed = 0.4
    flareShape = 1.2
    haloScale = 0.5
    animated = true
    anamorphic = false
    secondaryGhosts = true
    starBurst = true
    ghostScale = 0.3
    aditionalStreaks = true
    followMouse = false
    modTexture = null
}

class LensFlareQuadParams {
    size = 1.0
    distance = 1.0
    texture = null
    color = new THREE.Color(1, 1, 1)
    opacity = 1.0
}

class LensFlare extends THREE.Group {
    #material = null
    #query = null
    #clock = new THREE.Clock()
    #params = null
    #fade = 0.0

    constructor() {
        super()
    }

    updateMaterial() {
        this.#material.uniforms.enabled.value = this.#params.enabled
        this.#material.uniforms.colorGain.value = this.#params.colorGain
        this.#material.uniforms.starPoints.value = this.#params.starPoints
        this.#material.uniforms.glareSize.value = this.#params.glareSize
        this.#material.uniforms.flareSize.value = this.#params.flareSize
        this.#material.uniforms.flareSpeed.value = this.#params.flareSpeed
        this.#material.uniforms.flareShape.value = this.#params.flareShape
        this.#material.uniforms.haloScale.value = this.#params.haloScale
        this.#material.uniforms.opacity.value = this.#params.opacity
        this.#material.uniforms.animated.value = this.#params.animated
        this.#material.uniforms.anamorphic.value = this.#params.anamorphic
        this.#material.uniforms.secondaryGhosts.value = this.#params.secondaryGhosts
        this.#material.uniforms.starBurst.value = this.#params.starBurst
        this.#material.uniforms.ghostScale.value = this.#params.ghostScale
        this.#material.uniforms.aditionalStreaks.value = this.#params.aditionalStreaks
        this.#material.uniforms.followMouse.value = this.#params.followMouse

        this.#material.uniforms.modTexture.value = this.#params.modTexture

        //  define compile-time booleans
        this.#material.defines.ENABLED = this.#params.enabled
        this.#material.defines.USE_ADDITIONAL_STREAKS = this.#params.aditionalStreaks
        this.#material.defines.USE_SECONDARY_GHOSTS = this.#params.secondaryGhosts
        this.#material.defines.USE_STARBURST = this.#params.starBurst
        this.#material.needsUpdate = true
    }

    async addFlareQuad(params) {
        const vsh = await fetch('./resources/shaders/lens-flare-quad-vsh.glsl').then((res) => res.text())
        const fsh = await fetch('./resources/shaders/lens-flare-quad-fsh.glsl').then((res) => res.text())

        // create quad
        const quadGeo = new THREE.PlaneGeometry(1, 1)
        const mat = new THREE.ShaderMaterial({
            vertexShader: vsh,
            fragmentShader: fsh,
            uniforms: {
                opacity: { value: 1.0 },
                color: { value: params.color },
                map: { value: params.texture}
            },
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending
        })

        const aspect = window.innerWidth / window.innerHeight
        const plane = new THREE.Mesh(quadGeo, mat)
        plane.scale.set(params.size, params.size * aspect, 1)
        plane.onBeforeRender = (renderer, scene, camera) => {
            const position = this.#params.testMesh.position.clone()
            position.project(camera)

            const dir = new THREE.Vector2(position.x, position.y)
            const mag = dir.length()

            mat.uniforms.opacity.value = MATH.smoothstep(0.05, 0.5, mag) * this.#fade

            plane.position.set(dir.x, dir.y, 0.0)
            plane.position.multiplyScalar(params.distance)
            plane.position.add(new THREE.Vector3(position.x, position.y, 0.0))
        }

        this.add(plane)
    }

    async initialize(params) {
        this.#params = params
        const vsh = await fetch("./resources/shaders/lens-flare-vsh.glsl").then((res) => res.text())
        const fsh = await fetch("./resources/shaders/lens-flare-fsh.glsl").then((res) => res.text())

        this.#material = new THREE.ShaderMaterial({
            vertexShader: vsh,
            fragmentShader: fsh,
            uniforms: {
                iTime: { value: 0 },
                iResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
                lensPosition: { value: new THREE.Vector2(0, 0) },
                enabled: { value: params.enabled },
                colorGain: { value: params.colorGain },
                starPoints: { value: params.starPoints },
                glareSize: { value: params.glareSize },
                flareSize: { value: params.flareSize },
                flareSpeed: { value: params.flareSpeed },
                flareShape: { value: params.flareShape },
                haloScale: { value: params.haloScale },
                opacity: { value: params.opacity },
                animated: { value: params.animated },
                anamorphic: { value: params.anamorphic },
                secondaryGhosts: { value: params.secondaryGhosts },
                starBurst: { value: params.starBurst },
                ghostScale: { value: params.ghostScale },
                aditionalStreaks: { value: params.aditionalStreaks },
                followMouse: { value: params.followMouse },
                lensDirtTexture: {
                    value: new THREE.TextureLoader().load("https://i.ibb.co/c3x4dBy/lens-Dirt-Texture.jpg"),
                },
                modTexture: { value: null },
            },
        })
        this.#material.transparent = true
        this.#material.depthWrite = false
        this.#material.depthTest = false
        this.#material.blending = THREE.AdditiveBlending
        this.updateMaterial(params)

        const lensFlareContainer = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), this.#material)

        lensFlareContainer.onBeforeRender = (renderer) => {
            const elapsedTime = this.#clock.getDelta()

            const t = 1.0 - Math.exp(-1 * elapsedTime)

            this.#material.uniforms.opacity.value = MATH.lerp(this.#material.uniforms.opacity.value, 0.0, t)
        }
        
        this.#params.testMesh.onBeforeRender = (renderer, scene, camera) => {
            const gl = renderer.getContext()

            if (!this.#query) {
                this.#query = new GPU.OcclusionQuery(gl)
            } else {
                const results = this.#query.getResult(gl)

                if (results !== null) {
                    // console.log("Occlusion query results:", results)

                    const t = 1.0 - Math.exp(-20 * this.#clock.getDelta())

                    this.#material.uniforms.opacity.value = MATH.lerp(
                        this.#material.uniforms.opacity.value,
                        results,
                        t,
                    )
                    this.#fade = this.#material.uniforms.opacity.value

                    this.#query.dispose(gl)
                    this.#query = null
                }
            }

            // Calculate screenspace position of params.testMesh
            const position = params.testMesh.position.clone()
            position.project(camera)
            this.#material.uniforms.lensPosition.value.set(position.x, position.y)
            this.#material.uniforms.iTime.value = this.#clock.getElapsedTime()
            this.#material.uniforms.iResolution.value.set(window.innerWidth, window.innerHeight)
        }

        this.#params.testMesh.onAfterRender = (renderer, scene, camera) => {
            const gl = renderer.getContext()

            if (this.#query) {
                this.#query.end(gl)
            } else {
            }
        }

        this.add(lensFlareContainer)
    }
}

export { LensFlare, LensFlareParams, LensFlareQuadParams }

// export function LensFlareEffect(
//     testMesh,
//   enabled,
//   lensPosition,
//   opacity,
//   colorGain,
//   starPoints,
//   glareSize,
//   flareSize,
//   flareSpeed,
//   flareShape,
//   haloScale,
//   animated,
//   anamorphic,
//   secondaryGhosts,
//   starBurst,
//   ghostScale,
//   aditionalStreaks,
//   followMouse
// ) {
//   params = {
//     enabled: enabled != undefined ? enabled : true,
//     lensPosition: lensPosition != undefined ? lensPosition : new THREE.Vector3(25, 2, -40),
//     opacity: opacity != undefined ? opacity : 0.8,
//     colorGain: colorGain != undefined ? colorGain : new THREE.Color(95, 12, 10),
//     starPoints: starPoints != undefined ? starPoints : 5.0,
//     glareSize: glareSize != undefined ? glareSize : 0.55,
//     flareSize: flareSize != undefined ? flareSize : 0.004,
//     flareSpeed: flareSpeed != undefined ? flareSpeed : 0.4,
//     flareShape: flareShape != undefined ? flareShape : 1.2,
//     haloScale: haloScale != undefined ? haloScale : 0.5,
//     animated: animated != undefined ? animated : true,
//     anamorphic: anamorphic != undefined ? anamorphic : false,
//     secondaryGhosts: secondaryGhosts != undefined ? secondaryGhosts : true,
//     starBurst: starBurst != undefined ? starBurst : true,
//     ghostScale: ghostScale != undefined ? ghostScale : 0.3,
//     aditionalStreaks: aditionalStreaks != undefined ? aditionalStreaks : true,
//     followMouse: followMouse != undefined ? followMouse : false,
//   }

//   const clock = new THREE.Clock()
//   const screenPosition = params.lensPosition
//   const viewport = new THREE.Vector4()
//   const oldOpacity = params.opacity

//   let internalOpacity = oldOpacity
//   let flarePosition = new THREE.Vector3()
//   const raycaster = new THREE.Raycaster()

//   const this.#material = new THREE.ShaderMaterial({
//     uniforms: {
//       iTime: { value: 0 },
//       iResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
//       lensPosition: { value: new THREE.Vector2(0, 0) },
//       enabled: { value: params.enabled },
//       colorGain: { value: params.colorGain },
//       starPoints: { value: params.starPoints },
//       glareSize: { value: params.glareSize },
//       flareSize: { value: params.flareSize },
//       flareSpeed: { value: params.flareSpeed },
//       flareShape: { value: params.flareShape },
//       haloScale: { value: params.haloScale },
//       opacity: { value: internalOpacity },
//       animated: { value: params.animated },
//       anamorphic: { value: params.anamorphic },
//       secondaryGhosts: { value: params.secondaryGhosts },
//       starBurst: { value: params.starBurst },
//       ghostScale: { value: params.ghostScale },
//       aditionalStreaks: { value: params.aditionalStreaks },
//       followMouse: { value: params.followMouse },
//       lensDirtTexture: { value: new THREE.TextureLoader().load('https://i.ibb.co/c3x4dBy/lens-Dirt-Texture.jpg') },
//     },
//     /*GLSL */
//     fragmentShader: `

//     `,

//     /* GLSL */
//     vertexShader: `
//     `,
//     transparent: true,
//     depthWrite: false,
//     depthTest: false,
//     blending: THREE.AdditiveBlending,
//     name: 'LensFlareShader',
//   })

//   const lensFlareContainer = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), this.#material)
// //   lensFlareContainer.onBeforeRender = function (renderer, scene, camera) {
// //     const elapsedTime = clock.getElapsedTime()

// //     renderer.getCurrentViewport(viewport)
// //     lensFlareContainer.lookAt(camera)

// //     this.#material.uniforms.iResolution.value.set(viewport.z, viewport.w)

// //     if (this.#material.uniforms.followMouse.value === true) {
// //       this.#material.uniforms.lensPosition.value.set(mouse.x, mouse.y)
// //     } else {
// //       const projectedPosition = screenPosition.clone()
// //       projectedPosition.project(camera)

// //       flarePosition.x = projectedPosition.x
// //       flarePosition.y = projectedPosition.y
// //       flarePosition.z = projectedPosition.z

// //       if (flarePosition.z < 1) {
// //         this.#material.uniforms.lensPosition.value.set(flarePosition.x, flarePosition.y)
// //       }

// //       raycaster.setFromCamera(projectedPosition, camera)
// //     //   const intersects = raycaster.intersectObjects(scene.children, true)
// //     //   checkTransparency(intersects)
// //     }

// //     this.#material.uniforms.iTime.value = elapsedTime
// //     // easing.damp(this.#material.uniforms.opacity, 'value', internalOpacity, 0.007, clock.getDelta())
// //     const t = 1.0 - Math.exp(-10 * clock.getDelta()) // growth function
// //     this.#material.uniforms.opacity.value = MATH.lerp(this.#material.uniforms.opacity.value, internalOpacity, t)
// //   }

// lensFlareContainer.onBeforeRender = (renderer) => {
//     const elapsedTime = clock.getDelta()

//     // const t = 1.0 - Math.exp(-10 * clock.getDelta())

//     // this.#material.uniforms.opacity.value = MATH.lerp(
//     //     this.#material.uniforms.opacity.value, 0.0, t
//     // )
// }

// let query = null
// testMesh.onBeforeRender = (renderer, scene, camera) => {
//     const gl = renderer.getContext()

//     if (!query) {
//         query = new GPU.OcclusionQuery(gl)
//     } else {
//         const results = query.getResult(gl)

//         if (results !== null) {
//             // console.log('Occlusion query results:', results)

//             const t = 1.0 - Math.exp(-20 * clock.getDelta())

//             this.#material.uniforms.opacity.value = MATH.lerp(
//                 this.#material.uniforms.opacity.value, results, t
//             )

//             query.dispose(gl)
//             query = null
//         }
//     }
// }

// testMesh.onAfterRender = (renderer, scene, camera) => {
//     const gl = renderer.getContext()

//     if (query) {
//         query.end(gl)
//     } else {

//     }
// }

//   /**
//    * Mouse
//    */
//   const mouse = new THREE.Vector2()

//   window.addEventListener('mousemove', (event) => {
//     mouse.x = (event.clientX / window.innerWidth) * 2 - 1
//     mouse.y = -(event.clientY / window.innerHeight) * 2 + 1
//   })

//   return lensFlareContainer
// }
