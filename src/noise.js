import { createNoise2D } from 'simplex-noise'

const NOISE_2D = createNoise2D()

function noise2D(x, y) {
    return NOISE_2D(x, y)
}

function noise1D(x) {
    return NOISE_2D(x, 0)
}

export { noise2D, noise1D }