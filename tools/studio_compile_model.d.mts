import type {Asset,Layer,Project} from '../src/features/studio/studio-types';
export function planStudioAnalog(project:Project):{background:Asset;staticLayers:Layer[];hands:Layer[];hidden:string[]};

export function planStudio(project:Project):{background:Asset;staticLayers:Layer[];hands:Layer[];dynamicLayers:Layer[];hidden:string[];replacements:string[];warnings:string[]};
