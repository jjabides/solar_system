import { Object } from "./object.js"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import * as MATH from "./math.js"
import * as THREE from 'three'

const MAX_DISTANCE = 100

class CameraChangeObject extends Object {
    #controls = null
    #camera = null
    #three = null
    #selectedObject = null
    #timer = 0

    constructor(camera, three) {
        super()

        this.#camera = camera
        this.#three = three
        this.#controls = this.#createControls()
    }

    #createControls() {
        const controls = new OrbitControls(this.#camera, this.#three.domElement)
        controls.enableDamping = true
        controls.minDistance = 1
        controls.maxDistance = MAX_DISTANCE

        if (this.#selectedObject) {
            controls.target.copy(this.#selectedObject.mesh.position)
        }

        controls.update()

        return controls
    }

    isBusy() {
        return this.#controls === null
    }

    lerpTo(obj) {
        if (this.#selectedObject === obj) return
        this.#selectedObject = obj
        this.#timer = 0

        if (this.#controls) {
            this.#controls.dispose()
            this.#controls = null
        }
    }

    step(timeElapsed) {

        if (!this.#controls) {
            this.#timer += timeElapsed

            const t = MATH.smoothstep(0, 2, this.#timer)

            const camPos = this.#camera.position
            const objPos = this.#selectedObject.mesh.position

            const dummy = new THREE.Camera() // use a Camera instead of Object3D since lookAt() behaves differently
            dummy.position.copy(camPos)
            dummy.lookAt(objPos)

            // get distance form camera to selectedObject
            const d = camPos.distanceTo(objPos)

            // Note: this was all created out of solving the problem: what happens to the camera when
            // the selected object is out of max distance
            if (d > MAX_DISTANCE) {
                const toObj = objPos.clone().sub(camPos).normalize() // get direction vector to object

                // get new position, relative to selected object
                const maxPosition = objPos.clone().add(toObj.multiplyScalar(-MAX_DISTANCE))

                this.#camera.position.lerp(maxPosition, t)
            }

            this.#camera.quaternion.slerp(dummy.quaternion, t)

            if (t === 1) {
                this.#controls = this.#createControls()
            }
        } else {
            if (this.#selectedObject) {
                this.#controls.target.copy(this.#selectedObject.mesh.position)
            }
            this.#controls.update(timeElapsed)
        }
    }
}

export { CameraChangeObject }
