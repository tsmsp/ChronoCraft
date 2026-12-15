
import type {Project,LayerAction} from '../src/features/studio/studio-types';
export function validateProject(p:unknown):Project;
export function editLayers(project:Project,action:LayerAction):Project;
