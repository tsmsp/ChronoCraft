
export type Point={x:number;y:number};
export type Binding='static'|'hour'|'minute'|'second'|'battery'|'stepsGoalPercent';
export type Material='solid'|'brushed'|'sunburst'|'polished'|'steel'|'gold'|'titanium'|'carbon'|'enamel'|'guilloche';
export type DesignKind='dial'|'hand'|'scale'|'subdial';
export interface DesignRecipe {kind:DesignKind;finish:Material;base:string;accent:string;size:number;length:number;width:number;ticks:number;shape:'baton'|'dauphine'|'needle';numbers:boolean;lightAngle:number;lightIntensity:number;textureStrength:number;bevel:number}
export type DigitalKind='digital-time'|'digital-date'|'digital-label'|'segment-display'|'lcd-panel'|'status-icon'|'digital-box'|'battery'|'steps'|'heart-rate';
export type Theme='retro'|'amber'|'negative'|'red'|'tactical'|'modern'|'neon'|'gold';
export interface DigitalRecipe {kind:DigitalKind;theme:Theme;style:'segments'|'mono'|'sans';clockFormat:'12h'|'24h';binding:'seconds'|'battery'|'steps'|'heart-rate';dateFormat:'date'|'weekday'|'month-day'|'weekday-row'|'day-month-name';text:string;foreground:string;background:string;inactive:string;border:string;width:number;height:number;padding:number;fontSize:number;rounded:number;seconds:boolean;panel:boolean;ghost:boolean}
export interface Simulation {hour:number;minute:number;second:number;battery:number;stepsGoalPercent:number;steps:number;heartRate:number;date:string}
export interface Asset {url:string;width:number;height:number}
export interface Layer extends Asset {id:string;name:string;source:Binding;center:Point;pivot:Point;visible:boolean;recipe?:DesignRecipe;digital?:DigitalRecipe}
export interface Project {format:'chronocraft-studio-v2';name:string;canvas:{width:454;height:454};background:Asset;layers:Layer[]}
export type DigitalPresetName='santos'|'amber2'|'databank'|'retro'|'sport'|'led'|'minimal';
export type ProjectKind='blank'|'analog'|'digital'|'hybrid';
export type LayerAction={type:'add';layer:Layer;atBottom?:boolean}|{type:'replace';id:string;layer:Layer}|{type:'duplicate';id:string;newId:string}|{type:'delete'|'visibility';id:string}|{type:'move';id:string;delta:-1|1}|{type:'geometry';id:string;center:Point;pivot:Point}|{type:'rename';id:string;name:string}|{type:'source';id:string;source:Binding};
