// Stands for src/engines/index.js in the page. The engine that does real work is not even in the folder.
import demo from '../src/engines/demo.js';

export const ENGINE_IDS = [demo.id];
export const getEngine = () => demo;
