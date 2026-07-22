varying vec2 vUv;

uniform sampler2D map;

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

void main() {
    // UV -> polar

    vec3 YELLOW = vec3(1.0, 0.5, 0.2);
    float corona = 0.0;
    for (float i = 0.0; i < 4.0; i++) {
     float angle = i * 3.14159 / 2.0;
     // 2D rotation matrix
     mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
     vec2 uv = (vUv - 0.5) * rot + 0.5;
     vec4 mapSample = texture2D(map, uv);
     corona += smoothstep(0.2, 1.0, mapSample.x);
    }

    float dist = length(vUv - 0.5) - 0.25;
    float falloff = exp(-50.0 * dist);
    vec3 color = vec3(falloff * corona * YELLOW);

    gl_FragColor = vec4(color, 1.0);
}