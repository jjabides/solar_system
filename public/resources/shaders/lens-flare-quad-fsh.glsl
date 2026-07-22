varying vec2 vUv;

uniform sampler2D map;
uniform vec3 color;
uniform float opacity;

void main() {
    vec4 texel = texture2D(map, vUv);

    float luminance = dot(texel.xyz, vec3(0.299, 0.587, 0.114));
    float hdr = smoothstep(0.25, 0.5, luminance) * 10.0;

    gl_FragColor = texel.xxxw * vec4(color * (1.0 + hdr), opacity);
    // gl_FragColor = texel * vec4(color, opacity);
}