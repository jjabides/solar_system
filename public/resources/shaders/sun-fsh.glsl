varying vec2 vUv;
varying vec3 vPosition;
varying vec3 vNormal;

uniform sampler2D map;
uniform float time;

uint murmurHash14(uvec4 src) {
    const uint M = 0x5bd1e995u;
    uint h = 1190494759u;
    src *= M; src ^= src>>24u; src *= M;
    h *= M; h ^= src.x; h *= M; h ^= src.y; h *= M; h ^= src.z; h *= M; h ^= src.w;
    h ^= h>>13u; h *= M; h ^= h>>15u;
    return h;
}

// 1 output, 4 inputs
float hash14(vec4 src) {
    uint h = murmurHash14(floatBitsToUint(src));
    return uintBitsToFloat(h & 0x007fffffu | 0x3f800000u) - 1.0;
}

float noise14(vec4 x) {
  vec4 i = floor(x);
  vec4 f = fract(x);
  // f = f*f*(3.0-2.0*f);

  float v1 = mix(mix(mix( hash14(i+vec4(0.0, 0.0, 0.0, 0.0)), 
                          hash14(i+vec4(1.0, 0.0, 0.0, 0.0)),f.x),
                     mix( hash14(i+vec4(0.0, 1.0, 0.0, 0.0)), 
                          hash14(i+vec4(1.0, 1.0, 0.0, 0.0)),f.x),f.y),
                 mix(mix( hash14(i+vec4(0.0, 0.0, 1.0, 0.0)), 
                          hash14(i+vec4(1.0, 0.0, 1.0, 0.0)),f.x),
                     mix( hash14(i+vec4(0.0, 1.0, 1.0, 0.0)), 
                          hash14(i+vec4(1.0, 1.0, 1.0, 0.0)),f.x),f.y),f.z);

  float v2 = mix(mix(mix( hash14(i+vec4(0.0, 0.0, 0.0, 1.0)), 
                          hash14(i+vec4(1.0, 0.0, 0.0, 1.0)),f.x),
                     mix( hash14(i+vec4(0.0, 1.0, 0.0, 1.0)), 
                          hash14(i+vec4(1.0, 1.0, 0.0, 1.0)),f.x),f.y),
                 mix(mix( hash14(i+vec4(0.0, 0.0, 1.0, 1.0)), 
                          hash14(i+vec4(1.0, 0.0, 1.0, 1.0)),f.x),
                     mix( hash14(i+vec4(0.0, 1.0, 1.0, 1.0)), 
                          hash14(i+vec4(1.0, 1.0, 1.0, 1.0)),f.x),f.y),f.z);

  return mix(v1, v2, f.w);
}

float FBM_1_4(vec4 p, int octaves, float persistence, float lacunarity) {
  float amplitude = 1.0;
  float frequency = 1.0;
  float total = 0.0;
  float normalization = 0.0;

  for (int i = 0; i < octaves; ++i) {
    float noiseValue = noise14(p * frequency);
    total += noiseValue * amplitude;
    normalization += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }

  total /= normalization;

  return total;
}

float sat(float v) {
    return clamp(v, 0.0, 1.0);
}

float remap(float v, float a1, float b1,  float a2,  float b2) {
    float t = (v - a1) / (b1 - a1);
    return mix(a2, b2, t);
}

void main() {
    // subtract fragment position from camera position to direction relative to camera
    vec3 viewDir = normalize(cameraPosition - vPosition);

    // direction of the fragment
    vec3 normal = normalize(vNormal);

    vec4 mapSample = texture2D(map, vUv);

    vec3 YELLOW = vec3(1.0, 1.0, 0.5);
    vec3 BLACK = vec3(0.0, 0.0, 0.0);
    vec3 RED = vec3(1.0, 0.0, 0.0);

    float noiseSample = FBM_1_4(vec4(vPosition * 20.0, time * 0.4), 4, 0.5, 2.0);
    noiseSample = smoothstep(0.2, 1.0, noiseSample);
    
    vec3 noiseColor = mix(BLACK, RED, sat(remap(noiseSample, 0.45, 0.5, 0.0, 1.0)));
    noiseColor = mix(noiseColor, YELLOW, sat(remap(noiseSample, 0.5, 1.0, 0.0, 1.0)));

    mapSample.rgb = mapSample.rgb * noiseColor + mapSample.rgb * 0.75;

    // calculate fresnel
    // note: as normal vectors point further away from the camera, we get exponentially higher values
    // This is why we do 1.0 - dot(). We want to reverse results of the dot product. The less aligned
    // the normals are with viewDir, the higher the fresnel values.
    float fresnel = pow(1.0 - dot(normal, viewDir), 2.0);

    mapSample.rgb = mapSample.rgb * mix(1.0, 50.0, fresnel) + fresnel * YELLOW * 2.0;    

    gl_FragColor = mapSample;
}