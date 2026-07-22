uniform sampler2D sizeOverLife;
uniform sampler2D colorOverLife;
uniform sampler2D twinkleOverLife;
uniform float time;
uniform float spinSpeed;

attribute vec2 particleData;

varying float vAngle;
varying vec4 vColor;
varying vec3 vViewPos;

void main() {
    float life = particleData.x; // normalized life value (0.0-1.0)
    float id = particleData.y; // random id value (0.0-1.0)

    float sizeSample = texture2D(sizeOverLife, vec2(life, 0.0)).x;
    vec4 colorSample = texture2D(colorOverLife, vec2(life, 0.5));
    float twinkleSample = texture2D(twinkleOverLife, vec2(life, 0.5)).x;

    // Interpolate between 1.0 and sine value between 0 and 1. 'time' should move faster than 'life'.
    // Starts at full alpha value, then as time goes on, moves towards oscillating value.
    float twinkle = mix(1.0, sin(time * 20.0 + id * 6.28) * 0.5 + 0.5, twinkleSample);
    
    vec3 mvPosition = (modelViewMatrix * vec4(position, 1.0)).xyz; // Get position relative to camera (away)
    gl_Position = projectionMatrix * vec4(mvPosition, 1.0);

    // Set size of point relative to camera in the negative z direction (away camera). Flip z sign.
    gl_PointSize = sizeSample * 500.0 / -mvPosition.z;
    vAngle = spinSpeed * time + id * 6.28; // spinSpeed multiplied by time + random offset up to 2PI
    vColor = colorSample;
    vColor.a *= twinkle;
    vViewPos = mvPosition;
}