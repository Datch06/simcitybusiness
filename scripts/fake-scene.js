// What web/app.js takes from the 3D office, with no 3D: it is built at once and draws nothing until the test says so.
// Read by test/first-picture.test.js only.
export const built = [];

export async function createScene(container, options) {
  const scene = { options, disposed: false, draw: () => options.onDraw?.() };
  built.push(scene);
  return { update() {}, activity() {}, focus() {}, celebrate() {}, stats: () => ({ quality: 'high' }), dispose() { scene.disposed = true; } };
}
