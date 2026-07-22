import { Object } from "./object.js"
import * as THREE from "three"
import RAPIER from "@dimforge/rapier3d-compat"
import { MeshLineGeometry, MeshLineMaterial } from "meshline"
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js"

const DIST_MULTIPLIER = 50

class PlanetObjectParams {
    name = ""
    texture = null
    data = null
    physics = null
    textureLoader = null
}

class PlanetObject extends Object {
    #group = new THREE.Group()
    #mesh = null
    #orbitMesh = null

    #rigidBody = null
    #collider = null

    #data = null

    #loader = null

    #angle = 0

    orbit = false

    constructor() {
        super()
    }

    async initialize(params) {
        const sphereGeometry = new THREE.SphereGeometry(1, 32, 32)
        const sphereMaterial = await this.#createMaterial(params)
        const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial)
        sphere.position.set(params.data.distance * DIST_MULTIPLIER, 0, 0)
        sphere.scale.setScalar(params.data.radius)

        this.#loader = params.textureLoader
        this.#data = params.data

        if (params.data.name === "Sun") {
            // Create a plane
            const planeGeometry = new THREE.PlaneGeometry(1, 1)
            const texture = await this.#loadTexture("./resources/textures/lens-mod.ktx2", true)
            const planeMat = await this.#loadShader("sun-corona", {
                map: { value: texture },
            })
            planeMat.transparent = true
            planeMat.blending = THREE.AdditiveBlending
            planeMat.depthWrite = false
            planeMat.depthTest = true
            const plane = new THREE.Mesh(planeGeometry, planeMat)
            plane.onBeforeRender = (render, scene, camera) => {
                plane.lookAt(camera.position)
            }
            plane.scale.setScalar(4)
            sphere.add(plane)
        } else {
            this.#orbitMesh = await this.#buildOrbitMesh(params)
            this.#group.add(this.#orbitMesh)
        }

        this.#mesh = sphere
        this.#mesh.name = params.name

        // Create physics objects
        const rigidBodyDesc = RAPIER.RigidBodyDesc.fixed()
        rigidBodyDesc.setTranslation(this.#mesh.position.x, this.#mesh.position.y, this.#mesh.position.z)

        const rigidBody = params.physics.createRigidBody(rigidBodyDesc)

        const colliderDesc = RAPIER.ColliderDesc.ball(params.data.radius)
        const collider = params.physics.createCollider(colliderDesc, rigidBody)

        this.#rigidBody = rigidBody
        this.#collider = collider

        this.#group.add(this.#mesh)
    }

    async #buildOrbitMesh(params) {
        const points = []
        const SEGMENTS = 128

        for (let i = 0; i <= SEGMENTS; i++) {
            const angle = (i / SEGMENTS) * Math.PI * 2
            const x = Math.cos(angle) * params.data.distance * DIST_MULTIPLIER
            const z = Math.sin(angle) * params.data.distance * DIST_MULTIPLIER
            points.push(new THREE.Vector3(x, 0, z))
        }

        // Use third-party MeshLineGeometry that allows us to change line width
        const geometry = new MeshLineGeometry()
        geometry.setPoints(points)

        const orbitPathTexture = await this.#loadTexture("./resources/textures/orbit-path.ktx2", true)
        orbitPathTexture.anisotropy = 16

        const material = new MeshLineMaterial({
            color: new THREE.Color(0xffffff),
            lineWidth: params.data.radius * 0.5,
            sizeAttenuation: 1,
            map: orbitPathTexture,
            useMap: true,
            transparent: true,
            blending: THREE.AdditiveBlending,
            opacity: 0.125,
        })
        material.depthTest = true
        material.depthWrite = false

        const line = new THREE.Mesh(geometry, material)

        return line
    }

    async #createMaterial(params) {
        if (params.data.name != "Sun") {
            const mat = new THREE.MeshStandardMaterial({
                map: params.texture,
            })

            return mat
        } else {
            const mat = this.#loadShader("sun", {
                map: { value: params.texture },
                time: { value: 0 },
            })

            return mat
        }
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

    async #loadTexture(path, srgb = true) {
        return this.#loader.loadTexture(path, srgb)
    }

    step(timeElapsed, totalTime) {
        // do planet rotation and orbit in here
        if (this.#mesh.material.uniforms) {
            this.#mesh.material.uniforms.time.value = totalTime
        }

        if (this.#data.orbitTime === 0) return

        if (this.orbit) {
            this.#angle += timeElapsed * 0.1 / this.#data.orbitTime
        }

        const a = this.#data.distance * DIST_MULTIPLIER
        const b = this.#data.distance * DIST_MULTIPLIER

        this.#mesh.position.set(
            a * Math.cos(this.#angle),
            0,
            b * Math.sin(this.#angle)
        )

        const v = new RAPIER.Vector3(
            this.#mesh.position.x,
            this.#mesh.position.y,
            this.#mesh.position.z
        )

        this.#rigidBody.setTranslation(v, true)
    }

    setHighlighted() {
        if (this.#orbitMesh) {
            this.#orbitMesh.material.color.setRGB(16, 1, 1)
            this.#orbitMesh.material.opacity = 1
            this.#orbitMesh.material.lineWidth = this.#data.radius * 0.5
            this.#orbitMesh.material.needsUpdate = true
        }

        const titleDiv = document.getElementById("planet-info-title")
        titleDiv.innerText = this.#data.name

        const descDiv = document.getElementById("planet-info-description")
        descDiv.innerText = this.#data.description
    }

    onRaycast(hit) {
        if (hit.collider.handle === this.#collider.handle) {
            this.setHighlighted()

            return true
        } else {
            if (this.#orbitMesh) {
                this.#orbitMesh.material.color.setRGB(1, 1, 1)
                this.#orbitMesh.material.opacity = 0.125
                this.#orbitMesh.material.lineWidth = this.#data.radius * 0.5
                this.#orbitMesh.material.needsUpdate = true
            }

            return false
        }
    }

    get mesh() {
        return this.#mesh
    }

    get group() {
        return this.#group
    }
}

export { PlanetObject, PlanetObjectParams }
