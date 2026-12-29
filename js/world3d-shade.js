// world3d-shade.js (V_94): the sun's shadow with 5 reads instead of 17.
// three.js reads the shadow map 17 times for every pixel of the city. Only a pixel on the edge of a shadow needs
// that. The middle and the four corners of the same square say if it is one: when all five agree, so do the rest
// (measured on five views: under 0.3% of the pixels change, nearly all by less than anybody can see).
const EARLY = `
			float middle = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
			float five = middle +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z );
			if ( five < 0.5 || five > 4.5 ) return mix( 1.0, middle, shadowIntensity );
			`;

const PCF = /(#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?)(shadow = \()/;

/** The shader text of three.js with the short way in. Text it does not know comes back unchanged. */
export function quickShadows(text) {
  return text.includes('float five') ? text : text.replace(PCF, (all, head, sum) => head + EARLY + sum);
}

/** Once, before the first material is linked. */
export function patchShadows(chunks) { chunks.shadowmap_pars_fragment = quickShadows(chunks.shadowmap_pars_fragment); }

/** V_131: `onBeforeCompile` of the sky: every point of it lies on the far end of the depth range, whatever its size. */
export function behindAll(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z = gl_Position.w;');
}

/**
 * V_96: a see-through sheet seen from both sides (beams, rings, glows, snow) was drawn twice, back then front, and three
 * worked out its shader again both times, every frame. The game's sheets are flat or one colour: one pass looks the same.
 * `Material` sets this name on itself, and that now lands here.
 */
export function onePass(Material) {
  Object.defineProperty(Material.prototype, 'forceSinglePass', { get: () => true, set() {}, configurable: true });
}
