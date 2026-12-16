// Shared live values for pollution visuals. Atmosphere.js writes them each frame; terrain,
// forest and smoke materials read them. Uniform objects are shared, so one write updates all.
export const FX = {
  grassWilt: { value: 0 }, // 0 vibrant .. 1 straw
  foliageWilt: { value: 0 }, // trees fade a little less than grass
  smoke: 1, // polluting stacks (pollution band)
  burnSmoke: 0, // incinerators (waste burned / capacity)
  frozen: false, // reduced motion: smoke holds still instead of drifting
};

// Desaturate a material's base colour towards dry straw by `uniform` (after map and vertex colours).
export function addWilt(material, uniform) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWilt = uniform;
    shader.fragmentShader = 'uniform float uWilt;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float wiltL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(wiltL * 1.28, wiltL * 1.1, wiltL * 0.52), uWilt);
    `);
  };
  material.customProgramCacheKey = () => 'wilt';
  material.needsUpdate = true;
  return material;
}
