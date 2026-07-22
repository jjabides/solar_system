import * as THREE from "three"
import * as MATH from './math.js'
import { App } from "./app.js"
import { PlanetObject, PlanetObjectParams } from "./planet-object.js"
import { InputManager } from "./input-manager.js"
import { CameraChangeObject } from "./camera-change-object.js"
import { LensFlare, LensFlareParams, LensFlareQuadParams } from "./lens-flare.js"

import RAPIER from "@dimforge/rapier3d-compat"

class SolarSystemProject extends App {
    #objects = []
    #inputManager = new InputManager()
    #rapierWorld = null

    #physicsTimeAccumulator = 0
    #selectionMesh = null
    #cameraChange = null

    #planetsFolder = {
        orbit: false
    }

    constructor() {
        super()
    }

    async onSetupProject(pane) {
        this.#inputManager.initialize()

        this.#cameraChange = new CameraChangeObject(this.Camera, this.Renderer)
        this.#objects.push(this.#cameraChange)

        await this.#setupPhysics()
        await this.#setupScene()
        await this.#loadSelection()
        await this.#loadPlanets(pane)
    }

    async #setupPhysics() {
        await RAPIER.init()

        const gravity = new RAPIER.Vector3(0.0, 0.0, 0.0)
        this.#rapierWorld = new RAPIER.World(gravity)
    }

    async #setupScene() {
        this.Scene.background = await this.loadTexture("./resources/textures/crab-nebula.png", true)
        this.Scene.background.mapping = THREE.EquirectangularReflectionMapping

        const ambientLight = new THREE.AmbientLight(0xffffff, 0.25)
        this.Scene.add(ambientLight)

        const pointLight = new THREE.PointLight(0xffffff, 0.5, 0, 0)
        this.Scene.add(pointLight)
    }

    async #loadSelection() {
        this.#selectionMesh = await this.loadGLTF("./resources/models/planet-selection.glb")
        // console.log(this.#selectionMesh.children[0].material)

        this.#selectionMesh.children[0].material = await this.#loadShader("planet-selection", {
            map: { value: await this.loadTexture("./resources/textures/planet-selection.ktx2", true) },
        })
        this.#selectionMesh.children[0].material.transparent = true
        this.#selectionMesh.children[0].material.depthTest = true
        this.#selectionMesh.children[0].material.depthWrite = false
        this.#selectionMesh.children[0].material.blending = THREE.AdditiveBlending
        this.#selectionMesh.visible = false
    }

    async #loadPlanets(pane) {
        const planetJSON = await fetch("./resources/planets.json").then((res) => res.json())

        const planets = {}

        for (let i = 0; i < planetJSON.length; i++) {
            const cur = planetJSON[i]

            const params = new PlanetObjectParams()
            params.name = cur.name
            params.texture = await this.loadTexture(`./resources/textures/2k_${cur.texture}.ktx2`, true)
            params.data = cur
            params.physics = this.#rapierWorld
            params.textureLoader = this

            const planet = new PlanetObject()
            await planet.initialize(params)

            this.#objects.push(planet)
            this.Scene.add(planet.group)

            planets[cur.name] = planet
        }

        this.#selectObject(planets["Sun"])
        
        const folder = pane.addFolder({ title: 'Planets', expanded: false })
        folder.addBinding(this.#planetsFolder, 'orbit').on('change', (e) => {
            for (let name in planets) {
                planets[name].orbit = e.value
            }
        })


        // TEST MESH
        const sphereGeometry = new THREE.SphereGeometry(1, 32, 32)
        const testMesh = new THREE.Mesh(
            sphereGeometry,
            new THREE.MeshBasicMaterial({
                color: 0xffffff,
                depthFunc: THREE.EqualDepth,
                depthWrite: false,
                depthTest: true,
                colorWrite: false,
                transparent: true,
            }),
        )
        testMesh.position.set(0, 0, 0)
        testMesh.scale.copy(planets["Sun"].mesh.scale)
        testMesh.renderOrder = 1000 // This guarantees that this mesh gets drawn at the end
        this.Scene.add(testMesh)

        // Lens flare
        const lensFlareParams = new LensFlareParams()
        lensFlareParams.animated = false
        lensFlareParams.testMesh = testMesh
        lensFlareParams.modTexture = await this.loadTexture("./resources/textures/lens-mod.ktx2")

        const lensFlare = new LensFlare()
        await lensFlare.initialize(lensFlareParams)

        const flares = ["lens-flare-1.ktx2", "lens-flare-2.ktx2", "lens-flare-3.ktx2", "lens-flare-4.ktx2"]
        const BLUE = new THREE.Color(0.1, 0.4, 1.0)
        
        MATH.seed(1)
        for (let i = 0; i < 16; i++) {
            const flareParams = new LensFlareQuadParams()
            flareParams.distance = (i - 8) * 0.75 * (MATH.random() * 0.5 + 0.5)
            flareParams.size = 0.5 * (MATH.random() * 0.5 + 0.5)
            flareParams.opacity = 0.5 * (MATH.random() * 0.5 + 0.5)
            flareParams.color = BLUE

            // Pick a random flare texture
            const flareIndex = Math.floor(MATH.random() * flares.length)
            flareParams.texture = await this.loadTexture(`./resources/textures/${flares[flareIndex]}`)
            lensFlare.addFlareQuad(flareParams)
        }

        this.LensFlareScene.add(lensFlare)

        // this.#material.uniforms.enabled.value = this.#params.enabled
        // this.#material.uniforms.colorGain.value = this.#params.colorGain
        // this.#material.uniforms.starPoints.value = this.#params.starPoints
        // this.#material.uniforms.glareSize.value = this.#params.glareSize
        // this.#material.uniforms.flareSize.value = this.#params.flareSize
        // this.#material.uniforms.flareSpeed.value = this.#params.flareSpeed
        // this.#material.uniforms.flareShape.value = this.#params.flareShape
        // this.#material.uniforms.haloScale.value = this.#params.haloScale
        // this.#material.uniforms.opacity.value = this.#params.opacity
        // this.#material.uniforms.animated.value = this.#params.animated
        // this.#material.uniforms.anamorphic.value = this.#params.anamorphic
        // this.#material.uniforms.secondaryGhosts.value = this.#params.secondaryGhosts
        // this.#material.uniforms.starBurst.value = this.#params.starBurst
        // this.#material.uniforms.ghostScale.value = this.#params.ghostScale
        // this.#material.uniforms.aditionalStreaks.value = this.#params.aditionalStreaks
        // this.#material.uniforms.followMouse.value = this.#params.followMouse

        const flareFolder = pane.addFolder({ title: "Lens Flare", expanded: false })
        flareFolder.addBinding(lensFlareParams, "enabled").on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "animated").on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "anamorphic").on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "aditionalStreaks").on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "secondaryGhosts").on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "starBurst").on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "ghostScale", { min: 0, max: 1 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "opacity", { min: 0, max: 1 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder
            .addBinding(lensFlareParams, "colorGain", { view: "color", color: { type: "float" } })
            .on("change", (e) => {
                lensFlare.updateMaterial(lensFlareParams)
            })
        flareFolder.addBinding(lensFlareParams, "starPoints", { min: 0, max: 10, step: 1 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "glareSize", { min: 0, max: 10 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "flareSize", { min: 0, max: 1 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "flareSpeed", { min: 0, max: 1 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "flareShape", { min: 0, max: 1 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
        flareFolder.addBinding(lensFlareParams, "haloScale", { min: 0, max: 1 }).on("change", (e) => {
            lensFlare.updateMaterial(lensFlareParams)
        })
    }

    #stepPhysics(timeElapsed) {
        this.#physicsTimeAccumulator += timeElapsed

        const TIMESTEP = this.#rapierWorld.timestep
        const MAX_STEPS = 5

        const evtQueue = new RAPIER.EventQueue(false)

        let steps = 0
        while (this.#physicsTimeAccumulator >= TIMESTEP) {
            this.#rapierWorld.step(evtQueue)
            this.#physicsTimeAccumulator -= TIMESTEP

            // Something like this to avoid death spiral
            steps += 1
            if (steps >= MAX_STEPS) {
                this.#physicsTimeAccumulator = 0.0
                break
            }
        }

        evtQueue.drainCollisionEvents((handle1, handle2, started) => {})

        evtQueue.free()
    }

    #castRay() {

        const pointer = this.#inputManager.Pointer
        const previousPointer = this.#inputManager.PreviousPointer

        if (!pointer.left && previousPointer.left) {
            const direction = new THREE.Vector3(pointer.x, pointer.y, 0.5)
            direction.unproject(this.Camera)
            direction.sub(this.Camera.position).normalize()

            const ray = new RAPIER.Ray(
                { x: this.Camera.position.x, y: this.Camera.position.y, z: this.Camera.position.z },
                { x: direction.x, y: direction.y, z: direction.z },
            )

            const hit = this.#rapierWorld.castRay(ray, 1000.0, true)

            if (hit) {
                for (let i = 0; i < this.#objects.length; i++) {
                    if (this.#objects[i].onRaycast(hit)) {
                        this.#selectObject(this.#objects[i])
                    }
                }
            } else {
            }
        }
    }

    #selectObject(obj) {
        this.#selectionMesh.removeFromParent()
        this.#selectionMesh.scale.setScalar(1.01)
        this.#selectionMesh.visible = true

        obj.mesh.add(this.#selectionMesh)
        obj.setHighlighted()

        this.#cameraChange.lerpTo(obj)
    }

    async #loadShader(name, uniforms) {
        const vsh = await fetch(`./resources/shaders/${name}-vsh.glsl`).then((res) => res.text())
        const fsh = await fetch(`./resources/shaders/${name}-fsh.glsl`).then((res) => res.text())

        const mat = new THREE.ShaderMaterial({
            vertexShader: vsh,
            fragmentShader: fsh,
            uniforms: uniforms,
            transparent: true,
        })

        return mat
    }

    onStep(timeElapsed, totalTime) {
        this.#stepPhysics(timeElapsed)
        this.#castRay()

        for (let i = 0; i < this.#objects.length; i++) {
            this.#objects[i].step(timeElapsed, totalTime)
        }

        this.#inputManager.step(timeElapsed)
    }
}

let APP = new SolarSystemProject()

window.addEventListener("DOMContentLoaded", async () => {
    await APP.initialize()
})
