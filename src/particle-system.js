import * as THREE from "three"
import * as MATH from "./math.js"

const GRAVITY = new THREE.Vector3(0, -9.8, 0)
const DRAG_COEFFICIENT = 0.5

// A ParticleSystem maintains an array of emitters and calls step() on each of them
class ParticleSystem {
    #emitters = []
    #material = null
    #stillActive = false

    constructor() {}

    addEmitter(emitter) {
        this.#emitters.push(emitter)
    }

    step(timeElapsed, totalTime) {
        for (let i = 0; i < this.#emitters.length; i++) {
            const e = this.#emitters[i]
            e.step(timeElapsed, totalTime)

            // dispose of this particle if it's no longer active
            if (!e.StillActive) {
                e.dispose()
            }
        }
    }

    dispose() {
        for (let i = 0; i < this.#emitters.length; i++) {
            this.#emitters[i].dispose()
        }
    }

    get StillActive() {
        for (let i = 0; i < this.#emitters.length; i++) {
            const e = this.#emitters[i]
            if (e.StillActive) return true
        }

        return false
    }
}

class ParticleRendererParams {
    maxParticles = 100
    group = new THREE.Group()

    constructor() {}
}

// ParticleRenderer defines how to draw particles
class ParticleRenderer {
    #particleGeometry = null
    #material = null
    #particlePoints = null

    constructor(material, params) {
        this.#particleGeometry = new THREE.BufferGeometry()
        this.#material = material

        // Particle data
        const positions = new Float32Array(params.maxParticles * 3)
        const particleData = new Float32Array(params.maxParticles * 2)

        // Set attributes
        this.#particleGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
        this.#particleGeometry.setAttribute("particleData", new THREE.Float32BufferAttribute(particleData, 2))

        // Set dynamic draw usage so that three.js knows to update these values
        this.#particleGeometry.attributes.position.setUsage(THREE.DynamicDrawUsage)
        this.#particleGeometry.attributes.particleData.setUsage(THREE.DynamicDrawUsage)

        // Manually provide bounds for this geometry instead of having Three.js automatically calculate it.
        this.#particleGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1000)

        this.#particlePoints = new THREE.Points(this.#particleGeometry, material)
        params.group.add(this.#particlePoints)
    }

    updateFromParticles(particles, params, totalTime) {
        this.#material.uniforms.time.value = totalTime
        this.#material.uniforms.spinSpeed.value = params.spinSpeed

        // attributes to update
        const positions = []
        const particleData = []

        // Loop through the #particles array and update each each value. Store updated values in arrays
        // to be submitted for setAttribute().

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i]
            positions[i * 3 + 0] = p.position.x
            positions[i * 3 + 1] = p.position.y
            positions[i * 3 + 2] = p.position.z
            particleData[i * 2 + 0] = p.life / p.maxLife
            particleData[i * 2 + 1] = p.id
        }

        this.#particleGeometry.attributes.position.copyArray(positions)
        this.#particleGeometry.attributes.particleData.copyArray(particleData)

        this.#particleGeometry.attributes.position.needsUpdate = true
        this.#particleGeometry.attributes.particleData.needsUpdate = true

        // This sets the number of vertices (particles) to render
        this.#particleGeometry.setDrawRange(0, particles.length)
    }

    dispose() {
        if (this.#particleGeometry) {
            this.#particlePoints.removeFromParent()
            this.#particlePoints = null

            this.#particleGeometry.dispose()
            this.#particleGeometry = null

            this.#material.dispose()
            this.#material = null
        }
    }
}

class Particle {
    life = 0
    maxLife = 5
    position = new THREE.Vector3()
    velocity = new THREE.Vector3()
    id = MATH.random()

    constructor() {}
}

class ParticleAttractor {
    position = new THREE.Vector3()
    intensity = 1
    radius = 1

    constructor() {
        
    }
}

// EmitterShape defines how/where the particle is created
class EmitterShape {
    constructor() {}

    emit() {
        return new Particle()
    }
}

class PointShape extends EmitterShape {
    position = new THREE.Vector3()
    positionRadiusVariance = 0

    constructor() {
        
        super()
    }

    emit() {
        const p = new Particle()
        p.position.copy(this.position)

        // generate random vector to add as offset for position
        const theta = MATH.random() * Math.PI * 2
        const phi = MATH.random() * Math.PI
        const radius = MATH.random() * this.positionRadiusVariance

        const offset = new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta),
            Math.cos(phi),
            Math.sin(phi) * Math.sin(theta),
        )

        offset.multiplyScalar(this.positionRadiusVariance)
        p.position.add(offset)

        return p
    }
}

class EmitterParams {
    maxLife = 5
    velocityMagnitude = 0
    velocityMagnitudeVariance = 0

    rotation = new THREE.Quaternion()
    rotationAngularVariance = 0

    maxParticles = 100 // Number of active particles
    maxEmission = 100 // Total number of emitted particles
    emissionRate = 1 // particles per second
    renderer = null
    gravity = false
    gravityStrength = 1.0
    dragCoefficient = DRAG_COEFFICIENT
    spinSpeed = 0
    shape = new PointShape()

    attractors = []

    onCreated = null
    onStep = null
    onDestroy = null

    constructor() {}
}

// An Emitter maintains an array of particles and calls step on each of them
class Emitter {
    #particles = []
    #emissionTime = 0 // This decreases after every particle emission
    #numParticlesEmitted = 0
    #params
    #dead = false

    constructor(params) {
        this.#params = params
    }

    dispose() {
        if (this.#params.onDestroy) {
            for (let i = 0; i < this.#particles.length; i++) {
                const p = this.#particles[i]
                this.#params.onDestroy(p)
            }
        }
        this.#particles = []

        if (!this.#params.renderer) return
        this.#params.renderer.dispose()
    }

    get StillActive() {
        if (this.#dead) return false

        return this.#particles.length > 0 || this.#numParticlesEmitted < this.#params.maxEmission
    }

    stop() {
        this.#params.maxEmission = 0
    }

    // Use this to stop the emitter
    kill() {
        this.#dead = true
    }

    #canCreateParticle() {
        if (this.#dead) {
            // will this ever hit?
            console.log("cannot create particle")
            return false
        }

        const secondsPerParticle = 1 / this.#params.emissionRate

        return (
            this.#emissionTime > secondsPerParticle &&
            this.#particles.length < this.#params.maxParticles &&
            this.#numParticlesEmitted < this.#params.maxEmission
        )
    }

    #emitParticle() {
        const p = this.#params.shape.emit()
        p.maxLife = this.#params.maxLife

        // Create random point using spherical coordinates (p, theta, phi)
        const theta = MATH.random() * Math.PI * 2 // random 360-degree rotation
        const phi = MATH.random() * this.#params.rotationAngularVariance // random rotation from z-axis (y-axis in our case)

        // Convert spherical coordinates to cartesian coordinates
        // x = sin(phi) * cos(theta)
        // y (z) = cos(phi)
        // z (y) = sin(phi) * sin(theta)
        p.velocity = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))

        const velocity =
            this.#params.velocityMagnitude + this.#params.velocityMagnitudeVariance * (MATH.random() * 2 - 1)
        p.velocity.multiplyScalar(velocity)
        p.velocity.applyQuaternion(this.#params.rotation)

        if (this.#params.onCreated) {
            this.#params.onCreated(p)
        }

        return p
    }

    #updateEmission(timeElapsed) {
        if (this.#dead) {
            return
        }

        this.#emissionTime += timeElapsed
        // seconds per particle is basically saying, 'how many seconds must pass for a single particle to appear?'
        const secondsPerParticle = 1 / this.#params.emissionRate

        while (this.#canCreateParticle()) {
            this.#emissionTime -= secondsPerParticle
            this.#numParticlesEmitted++
            const particle = this.#emitParticle()

            this.#particles.push(particle)
        }
    }

    #updateParticles(timeElapsed) {
        for (let i = 0; i < this.#particles.length; i++) {
            const p = this.#particles[i]
            this.#updateParticle(p, timeElapsed)
        }

        this.#particles = this.#particles.filter((p) => p.life < p.maxLife)
    }

    #updateParticle(p, timeElapsed) {
        p.life += timeElapsed
        p.life = Math.min(p.life, p.maxLife) // clamp values so that it doesn't go over maxLife

        const g = this.#params.gravity ? GRAVITY.clone() : new THREE.Vector3(0, 0, 0)
        g.multiplyScalar(this.#params.gravityStrength)

        const drag = p.velocity.clone().multiplyScalar(-this.#params.dragCoefficient)
        g.add(drag)

        for (let i = 0; i < this.#params.attractors.length; i++) {
            const attractor = this.#params.attractors[i]
            const direction = attractor.position.clone().sub(p.position)
            const distance = direction.length()
            direction.normalize()

            // Force starts out weak but gets stronger as particle gets closer. It's especially strong
            // when the distance reaches the radius of the attractor.
            // This is a similar fall-off that we use for lights.
            const attractorForce = attractor.intensity / (1 + (distance / attractor.radius) ** 2)
            g.add(direction.multiplyScalar(attractorForce))
        }

        const acceleration = g.multiplyScalar(timeElapsed)
        p.velocity.add(acceleration)
        p.position.add(p.velocity.clone().multiplyScalar(timeElapsed))

        if (this.#params.onStep) {
            this.#params.onStep(p, timeElapsed)
        }

        if (this.#params.onDestroy && p.life >= p.maxLife) {
            this.#params.onDestroy(p)
        }
    }

    step(timeElapsed, totalTime) {
        // in each step, we update the emission (particle creation), then update existing particles
        if (!this.StillActive) return

        this.#updateEmission(timeElapsed)
        this.#updateParticles(timeElapsed)

        if (!this.#params.renderer) return

        // Update particle render
        this.#params.renderer.updateFromParticles(this.#particles, this.#params, totalTime)
    }
}

export {
    ParticleSystem,
    ParticleRendererParams,
    ParticleRenderer,
    Particle,
    Emitter,
    EmitterParams,
    EmitterShape,
    PointShape,
    ParticleAttractor,
}
