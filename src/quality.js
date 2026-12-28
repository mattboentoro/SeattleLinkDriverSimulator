// Touch-first devices keep the cheaper shading paths so phones stay smooth.
// Desktop and laptop browsers get the extra screen-space bounce, grain and
// denser foliage.
export const ultra = typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches;
