/** Return whether a point in SVG image coordinates belongs to the source image. */
export function isPlanImagePointWithinBounds(point, imageSize) {
  return Array.isArray(point)
    && point.length === 2
    && point.every(Number.isFinite)
    && imageSize
    && Number.isFinite(imageSize.width)
    && Number.isFinite(imageSize.height)
    && imageSize.width > 0
    && imageSize.height > 0
    && point[0] >= 0
    && point[1] >= 0
    && point[0] <= imageSize.width
    && point[1] <= imageSize.height;
}
