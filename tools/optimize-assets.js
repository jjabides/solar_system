import { Document, NodeIO } from "@gltf-transform/core"
import { ALL_EXTENSIONS } from "@gltf-transform/extensions"
import * as FUNCTIONS from '@gltf-transform/functions'
import draco3d from "draco3dgltf"
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer'

// Configure I/O.
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    "draco3d.decoder": await draco3d.createDecoderModule(), // Optional.
    "draco3d.encoder": await draco3d.createEncoderModule(), // Optional.
})

async function optimizeGLTF(inputPath, outputPath) {
    // Read from URL.
    const document = await io.read(inputPath)

    await document.transform(
        FUNCTIONS.dedup(),
        FUNCTIONS.flatten(),
        FUNCTIONS.join(),
        FUNCTIONS.weld(),
        FUNCTIONS.quantize({
            quantizePosition: 8,
            quantizeNormal: 8,
            quantizeTexcoord: 8
        }),
        FUNCTIONS.simplify({
            simplifier: MeshoptSimplifier,
            error: 0.001,
            ratio: 0.75,
            lockBorder: true,       
        }),
        FUNCTIONS.reorder({
            encoder: MeshoptEncoder,
            target: 'performance',
        }),
        FUNCTIONS.resample(),
        FUNCTIONS.prune(),
        FUNCTIONS.draco(),
    )

    // Write to byte array (Uint8Array).
    const glb = await io.write(outputPath, document)
}

optimizeGLTF('public/models/tree.glb', 'tree-final.glb')