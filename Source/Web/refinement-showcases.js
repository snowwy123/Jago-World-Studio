/* SPDX-License-Identifier: MIT · Examples exercising the complete workflows */
'use strict';
const safeDeckFloorBase=addBuildingFloor;addBuildingFloor=function(m,name){const floor=safeDeckFloorBase(m,name);if(m.spaceArchitecture){installGeneratedMap(floor,{...m.generationSettings,kind:'building',interiorPreset:['ring','hub','relay'].includes(m.spaceArchitecture)?'station':'spacecraft',spaceArchitecture:m.spaceArchitecture,spaceHullOutline:clone(m.buildingEnvelope),seed:m.generationSettings?.seed||m.name,furniture:true,doors:true});floor.objects=floor.objects.filter(o=>!o.exteriorEntrance);}return floor;};
Object.assign(window.JagoWorld,{addBuildingFloor});
