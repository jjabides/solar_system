uniform sampler2D map;
uniform float lightFactor;
uniform float lightIntensity;

varying float vAngle;
varying vec4 vColor;
varying vec3 vViewPos;

void main() {
    vec2 uv = gl_PointCoord.xy; // This is the uv coordinate of the pixel inside a point (particle)
    // uv.y = 1.0 - uv.y; // Flip coordinate system so that origin y is bottom-left instead of top-left

    // How is the fragment's normal computed?
    // Looks like the z value is derived from a unit sphere equation: 1 = x*x + y*y + z*z.
    // This is fine if we assume the shape of each particle as a sphere.
    // Note: the z-value of this sphere is always positive because the particle is always facing you.
    float x = uv.x - 0.5;
    float y = (1.0 - uv.y) - 0.5; // Note: y-axis is upside down because of gl_PointCoord.
    float z = sqrt(1.0 - x * x - y * y);
    vec3 normal = normalize(vec3(x, y, z * 0.5)); // Multiply z by 0.5

    // calculate lighting
    vec3 lightPos = vec3(0.0, 3.0, 0.0); // position of light source
    lightPos = (viewMatrix * vec4(lightPos, 1.0)).xyz; // transform light position into camera space
    vec3 lightDir = normalize(lightPos - vViewPos); // direction of light to fragment, relative to camera angle
    
    // get dot product of normal and light direction (how aligned they are).
    // Perpendicular returns 0. Same direction returns positive. Opposite direction returns negative.
    // As the direction of the light aligns with the direction of the camera (outward), lightDir starts
    // to align more with the normal
    float lightDP = max(dot(normal, lightDir), 0.0);

    // Calculate light falloff - as distance from light increase, we want weaker lighting
    float falloff = smoothstep(4.0, 7.0, length(lightPos - vViewPos));

    // fake color to apply to smoke, from red-ish to black. As falloff increases, we transition from red to black.
    vec3 fakeColor = mix(vec3(1.0, 0.6, 0.2), vec3(1.0), falloff);

    float c = cos(vAngle);
    float s = sin(vAngle);
    mat2 r = mat2(c, s, -s, c); // rotation matrix

    uv = (uv - 0.5) * r + 0.5;

    vec4 texel = texture2D(map, uv);

    vec4 finalColor = vColor * texel;
    
    // Apply lighting based on lightFactor. Multiply by 6 for stronger lighting
    finalColor.rgb *= mix(vec3(1.0), lightDP * fakeColor * lightIntensity, lightFactor);

    // Pre-multiplied alpha
    finalColor.rgb *= finalColor.a;

    // Interpolate blending modes based on lightFactor
    finalColor.a *= mix(0.0, falloff, lightFactor);

    gl_FragColor = finalColor;
}