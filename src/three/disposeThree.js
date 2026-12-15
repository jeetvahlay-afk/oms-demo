import * as THREE from 'three';
function disposeMaterial(mat) {
    const rec = mat;
    for (const key of Object.keys(rec)) {
        const val = rec[key];
        if (val && typeof val === 'object' && 'isTexture' in val) {
            val.dispose();
        }
    }
    mat.dispose();
}
export function disposeObject3D(root) {
    root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
            if (obj.geometry) {
                obj.geometry.dispose();
            }
            if (Array.isArray(obj.material)) {
                obj.material.forEach(disposeMaterial);
            }
            else if (obj.material) {
                disposeMaterial(obj.material);
            }
        }
    });
}
