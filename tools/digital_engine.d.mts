
import type {DigitalRecipe,Theme,Simulation,Point} from '../src/features/studio/studio-types';
export function normalizeDigital(input:unknown):DigitalRecipe;
export function digitalDefaults(theme?:Theme):DigitalRecipe;
export function digitalText(input:DigitalRecipe,state:Simulation):string;
export function drawDigital(canvas:HTMLCanvasElement,input:DigitalRecipe,state:Simulation):{width:number;height:number;pivot:Point};
export function digitalPreset(name:string):{title:string;hybrid:boolean;components:{name:string;center:Point;recipe:DigitalRecipe}[]};

export function drawSegments(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,w:number,h:number,fg:string,off:string,ghost:boolean):void;
