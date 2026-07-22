varying vec2 vUv;

void main() {
    vUv = uv;

    gl_Position = modelMatrix * vec4(position, 1.0);
}