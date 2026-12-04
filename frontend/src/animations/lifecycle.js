export function disposeScene(scene) {
  const textures = new Set();
  scene.traverse(object => {
    object.geometry?.dispose();
    for (const material of [].concat(object.material || [])) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      for (const uniform of Object.values(material.uniforms || {})) if (uniform.value?.isTexture) textures.add(uniform.value);
      material.dispose();
    }
  });
  textures.forEach(texture => texture.dispose());
}
