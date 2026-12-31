// The studio product photos (2:3, plain backdrop) are shot with the hair about 1% from the top edge, so
// even a top-aligned crop looks cut. These Cloudinary steps extend the plain backdrop by re-using the
// photo's own edge pixels: 4% above the head for every model shot, plus the sides for trousers so a
// 3:4 or 4:5 card can show the full length including the shoes. The original files are not changed.
//
// Only "...-front|back|side" files from the studio import get this. Close-up "-detail" shots and older
// photos have no plain backdrop at the edge and are left alone.
const STUDIO_SHOT = /^(?:v\d+\/)?(ardenby\/products\/kovenik-[a-z0-9-]+-(?:front|back|side))\.\w+$/;
const FULL_LENGTH = /-(?:pants|joggers|jeans|trousers)-(?:front|back|side)$/;

/** Cloudinary steps (ending in "/") that add headroom to a studio photo, or '' for any other image. */
export function headroomSteps(tail: string): string {
  const id = STUDIO_SHOT.exec(tail)?.[1];
  if (!id) return '';
  const layer = `l_${id.replace(/\//g, ':')}/c_scale,w_1000,h_1500`;
  const wide = FULL_LENGTH.test(id);
  const width = wide ? 1248 : 1000;
  const side = (edge: 'west' | 'east') =>
    `${layer}/c_crop,w_6,h_1500,g_${edge}/c_scale,w_126,h_1500/fl_layer_apply,g_south_${edge}/`;
  return (
    'if_ar_gt_0.66_and_ar_lt_0.675/' + // never stretch a photo that is not 2:3
    `c_scale,w_1000,h_1500/c_lpad,w_${width},h_1560,g_south/` +
    (wide ? side('west') + side('east') : '') +
    `${layer}/c_crop,w_1000,h_4,g_north/c_scale,w_${width},h_62/e_blur:1000/fl_layer_apply,g_north/` +
    'if_end/'
  );
}

/** True when `src` is a studio photo that gets the extra headroom (its original shape is 2:3). */
export function hasHeadroom(src: string): boolean {
  return headroomSteps(src.split('/image/upload/')[1] ?? '') !== '';
}
