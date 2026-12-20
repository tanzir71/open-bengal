function e(e){let t=0x811c9dc5;for(let n=0;n<e.length;n++)t^=e.charCodeAt(n),t=Math.imul(t,16777619);return t>>>0}function t(t){let n=e(t),r=e(t+``),i=e(t+``),a=1,o=()=>{let e=(n+r|0)+a|0;return a=a+1|0,n=r^r>>>9,r=i+(i<<3)|0,i=i<<21|i>>>11,i=i+e|0,(e>>>0)/4294967296};for(let e=0;e<12;e++)o();return{next:o,range:(e,t)=>e+(t-e)*o(),int:(e,t)=>e+Math.floor((t-e+1)*o()),chance:e=>o()<e,pick:e=>e[Math.floor(o()*e.length)],weighted(e,t){let n=e.map(e=>Math.max(0,t(e))),r=n.reduce((e,t)=>e+t,0);if(!(r>0))return null;let i=o()*r;for(let t=0;t<e.length;t++)if((i-=n[t])<0)return e[t];return e[e.length-1]},shuffle(e){let t=e.slice();for(let e=t.length-1;e>0;e--){let n=Math.floor(o()*(e+1));[t[e],t[n]]=[t[n],t[e]]}return t}}}var n=[`ilish`,`nodi`,`kash`,`pal`,`jowar`,`shapla`,`boitha`,`majhi`,`char`,`haor`,`bhati`,`ujan`,`nouka`,`golui`,`lebu`,`doel`,`batash`,`srabon`,`poush`,`magh`];function r(e=Math.random){return n[Math.floor(e()*n.length)]+`-`+String(Math.floor(e()*1e4)).padStart(4,`0`)}var i=`# Credits and licences

Show the first block on the credits screen. Keep the short line on the title screen.

**Title screen:** Map data: OpenStreetMap contributors, EC JRC/Google, ESA WorldCover

**Credits screen**

- Rivers, borders and places: © OpenStreetMap contributors, under the Open Database Licence. https://www.openstreetmap.org/copyright
- Surface water: Source: EC JRC/Google. Pekel et al., High-resolution mapping of global surface water and its long-term changes, Nature 540, 2016
- Land cover: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0
- Elevation: Mapzen terrain tiles, using SRTM, GMTED2010 and ETOPO1. Full text: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
- Type: Jersey 10 and Jersey 15 by Sarah Cadigan-Fried, Anek Bangla by Ek Type, under the SIL Open Font License
- Icons: pixelarticons by Gerrit Halfmann, MIT. Others drawn for this game
- Three.js, MIT

**Say this too:** The map follows real rivers, but widths, depths and borders are simplified and not for navigation. Border patrols and the river gang are invented. Being fired on at every border is a rule of this game.

The baked map is made from OpenStreetMap data, so anyone may ask for that data. The two extracts used are in \`handover/data/source\`.

## Audio

Music generated for Thirteen Rivers with Suno v6.1 in the owner's Thirteen Rivers workspace. The four instrumental prompts asked for slow Bengali bhatiyali, dotara, bansuri and tanpura. The selected exports were encoded as 96 kbps MP3.

- Calm · Sadarghat at Dawn · 3:33
- Night · Lanterns on the Meghna · 3:42
- Chase · The Narrow Crossing · 3:16
- Storm · South of Kuakata · 3:30

Field recordings from Wikimedia Commons. Converted to mono MP3. Ambient loops use up to the first 25 seconds. The diesel cue uses a short excerpt starting 14.8 seconds into the previous 25-second sample, with fades applied in the game. The gunshot is a short faded excerpt. The azan is the complete recording, played quietly near towns.

- Water · Waves by Dsw4 · Public domain · https://commons.wikimedia.org/wiki/File:Waves.ogg
- Rain · Rain and thunder by Caesar · Public domain · https://commons.wikimedia.org/wiki/File:Rain_and_thunder.ogg
- Market · Flea market in the rain by stephan · Public domain · https://commons.wikimedia.org/wiki/File:Flea_market_in_the_rain.ogg
- Gunfire · Gunshots 8 by aradlaw · Public domain · https://commons.wikimedia.org/wiki/File:Gunshots_8.ogg
- Horn · Blümlisalp Horn by Nachtbold · CC0 1.0 · https://commons.wikimedia.org/wiki/File:Bl%C3%BCmlisalp_Horn.ogg
- Diesel · WWS Rustondieselengine by Work With Sounds / Torsten Nilsson · CC BY 4.0 · https://commons.wikimedia.org/wiki/File:WWS_Rustondieselengine.ogg
- Azan by Andrewler · CC BY-SA 4.0, including the transcoded audio · https://commons.wikimedia.org/wiki/File:Azan.ogg

CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/\r
`;export{r as i,e as n,t as r,i as t};