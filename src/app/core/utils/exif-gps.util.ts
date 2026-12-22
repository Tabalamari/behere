/**
 * Zero-dependency lightweight JPEG EXIF GPS extractor.
 * Reads only the first 128 KB of a JPEG file to extract decimal { lat, lng }
 * if GPS EXIF tags are present (used as a fallback when live browser GPS is unavailable).
 */
export async function extractExifGps(
  file: File
): Promise<{ lat: number; lng: number } | null> {
  if (!file || !file.type.startsWith('image/')) {
    return null;
  }

  try {
    const slice = file.slice(0, 131072);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return null;
    }

    let offset = 2;
    const maxOffset = view.byteLength;

    while (offset + 4 < maxOffset) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      // APP1 marker (0xFFE1) holds EXIF data
      if (marker === 0xffe1) {
        if (offset + 8 >= maxOffset) return null;
        // Check "Exif\0\0" header (0x45786966)
        if (view.getUint32(offset + 2, false) !== 0x45786966) {
          const segLen = view.getUint16(offset, false);
          if (segLen < 2) return null;
          offset += segLen;
          continue;
        }
        return parseTiffGps(view, offset + 8);
      }

      // Stop scanning at Start of Scan (0xFFDA) or End of Image (0xFFD9)
      if (marker === 0xffda || marker === 0xffd9) {
        break;
      }

      // Standalone markers without length
      if ((marker & 0xff00) !== 0xff00) {
        break;
      }

      const segmentLength = view.getUint16(offset, false);
      if (segmentLength < 2) break;
      offset += segmentLength;
    }
  } catch {
    return null;
  }

  return null;
}

function parseTiffGps(
  view: DataView,
  tiffStart: number
): { lat: number; lng: number } | null {
  if (tiffStart + 8 > view.byteLength) return null;

  const endianMarker = view.getUint16(tiffStart, false);
  let littleEndian: boolean;
  if (endianMarker === 0x4949) {
    littleEndian = true; // 'II'
  } else if (endianMarker === 0x4d4d) {
    littleEndian = false; // 'MM'
  } else {
    return null;
  }

  if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
    return null;
  }

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + firstIfdOffset;
  if (ifd0Start + 2 > view.byteLength) return null;

  const entriesCount = view.getUint16(ifd0Start, littleEndian);
  let gpsIfdOffset: number | null = null;

  for (let i = 0; i < entriesCount; i++) {
    const entryOffset = ifd0Start + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    if (tag === 0x8825) {
      // GPSInfoIFDPointer
      gpsIfdOffset = view.getUint32(entryOffset + 8, littleEndian);
      break;
    }
  }

  if (gpsIfdOffset === null) return null;

  const gpsStart = tiffStart + gpsIfdOffset;
  if (gpsStart + 2 > view.byteLength) return null;

  const gpsEntries = view.getUint16(gpsStart, littleEndian);
  let latRef = '';
  let lngRef = '';
  let latDms: [number, number, number] | null = null;
  let lngDms: [number, number, number] | null = null;

  for (let i = 0; i < gpsEntries; i++) {
    const entryOffset = gpsStart + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;

    const tag = view.getUint16(entryOffset, littleEndian);
    if (tag === 0x0001) {
      latRef = String.fromCharCode(view.getUint8(entryOffset + 8));
    } else if (tag === 0x0003) {
      lngRef = String.fromCharCode(view.getUint8(entryOffset + 8));
    } else if (tag === 0x0002) {
      const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
      latDms = readDmsRational(view, valueOffset, littleEndian);
    } else if (tag === 0x0004) {
      const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
      lngDms = readDmsRational(view, valueOffset, littleEndian);
    }
  }

  if (!latDms || !lngDms) return null;

  let lat = latDms[0] + latDms[1] / 60 + latDms[2] / 3600;
  let lng = lngDms[0] + lngDms[1] / 60 + lngDms[2] / 3600;

  if (latRef === 'S') lat = -lat;
  if (lngRef === 'W') lng = -lng;

  if (
    !isFinite(lat) ||
    !isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (Math.abs(lat) < 0.00001 && Math.abs(lng) < 0.00001)
  ) {
    return null;
  }

  return { lat, lng };
}

function readDmsRational(
  view: DataView,
  offset: number,
  littleEndian: boolean
): [number, number, number] | null {
  if (offset + 24 > view.byteLength) return null;

  const parts: number[] = [];
  for (let i = 0; i < 3; i++) {
    const num = view.getUint32(offset + i * 8, littleEndian);
    const den = view.getUint32(offset + i * 8 + 4, littleEndian);
    if (den === 0) return null;
    parts.push(num / den);
  }

  return [parts[0], parts[1], parts[2]];
}
