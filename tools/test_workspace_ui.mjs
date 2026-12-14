import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStudio } from './studio.mjs';
const p={format:'chronocraft-studio-v2',name:'Panda',canvas:{width:454,height:454},background:{width:454,height:454,url:'data:image/png;base64,AAAA'},layers:[]};
test('library opens before editor',async()=>{const html=await makeStudio(p,'.');assert.match(html,/id="home" class="home"/);assert.match(html,/id="workspace" class="workspace" hidden/);assert.match(html,/data-start="digital"/);assert.match(html,/data-filter="hybrid"/);});
test('workspace navigation and separated inspector',async()=>{const html=await makeStudio(p,'.');for(const id of ['homeButton','resume','homeOpen','zoomIn','zoomOut','zoomFit','gridToggle','markerToggle','propertiesPanel','simulationPanel'])assert.ok(html.includes('id="'+id+'"'));assert.match(html,/id="simulationPanel" class="panel-block" hidden/);});
test('generated script syntax and unique control ids',async()=>{const html=await makeStudio(p,'.'),markup=html.split('<script>')[0];const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);assert.doesNotThrow(()=>new Function(html.match(/<script>([\s\S]*)<\/script>/)[1]));});
