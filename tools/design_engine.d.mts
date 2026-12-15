
import type {DesignRecipe,Point} from '../src/features/studio/studio-types';
export function normalizeRecipe(input:unknown):DesignRecipe;
export function drawRecipe(canvas:HTMLCanvasElement,input:DesignRecipe):{width:number;height:number;pivot:Point};
