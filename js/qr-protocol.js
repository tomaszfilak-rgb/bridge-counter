'use strict';

// Base64URL alphabet (URL-safe, unpadded)
const BASE64_URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// --- Base64URL encoding/decoding ---

/**
 * Encode a Uint8Array to unpadded Base64URL string.
 * Uses URL-safe alphabet (replaces + with -, strips = padding).
 */
function base64urlEncode(bytes) {
  // Convert bytes to binary string
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  // Use btoa for base64 encoding
  let b64 = btoa(binary);
  // Replace URL-unsafe characters: + -> -, and strip = padding
  // Use bracket expression to avoid Node.js /+/g regex issue
  b64 = b64.replace(/[+]/g, '-');
  b64 = b64.replace(/[=]/g);
  return b64;
}

/**
 * Decode an unpadded Base64URL string to Uint8Array.
 * Returns the decoded bytes.
 * Throws on invalid Base64URL data.
 */
function base64urlDecode(b64url) {
  if (b64url.length === 0) {
    throw new Error('Empty Base64URL data');
  }

  // Add padding back (Base64 requires length multiple of 4)
  let b64 = b64url;
  const padLen = (4 - (b64url.length % 4)) % 4;
  b64 += '='.repeat(padLen);

  // Convert URL-safe alphabet back to standard: - -> +
  b64 = b64.replace(/[-]/g, '+');

  let binary;
  try {
    binary = atob(b64);
  } catch (e) {
    throw new Error(`Invalid Base64URL encoding: ${e.message}`);
  }

  // Convert binary string to Uint8Array
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// --- Contract record encoding/decoding (3 bytes, 24 bits) ---

/**
 * Encode a contract record into 3 bytes (24 bits).
 * Fields:
 *   level:     0-7 (0 = PASS, 1-7 = contract level)
 *   strain:    0-4 (0=Clubs, 1=Diamonds, 2=Hearts, 3=Spades, 4=No Trump)
 *   double:    0-2 (0=undoubled, 1=doubled, 2=redoubled)
 *   declarer:  0-3 (0=North, 1=East, 2=South, 3=West)
 *   result:    0-31 (result code: 0-12=-13 to -1, 13=exactly made, 14-19=+1 to +6, 20-31=reserved)
 * Returns a 3-byte Uint8Array.
 */
function encodeContract(level, strain, double, declarer, result) {
  // Validate inputs
  if (level < 0 || level > 7) throw new Error(`Invalid contract level: ${level} (must be 0-7)`);
  if (strain < 0 || strain > 4) throw new Error(`Invalid strain: ${strain} (must be 0-4)`);
  if (double < 0 || double > 2) throw new Error(`Invalid double: ${double} (must be 0-2)`);
  if (declarer < 0 || declarer > 3) throw new Error(`Invalid declarer: ${declarer} (must be 0-3)`);
  if (result < 0 || result > 31) throw new Error(`Invalid result code: ${result} (must be 0-31)`);

  // Build 24-bit value from MSB to LSB:
  // Level(4) | Strain(3) | Double(2) | Declarer(2) | Result(5) | Reserved(8)
  // Position 0 is the MSB of the 24-bit value.

  let value = 0;

  // Level (4 bits) at positions 0-3 -> bits 23-20 of the 24-bit integer
  value |= (level & 0xF) << 20;

  // Strain (3 bits) at positions 4-6 -> bits 19-17 of the 24-bit integer
  value |= (strain & 0x7) << 17;

  // Double (2 bits) at positions 7-8 -> bits 16-15 of the 24-bit integer
  value |= (double & 0x3) << 15;

  // Declarer (2 bits) at positions 9-10 -> bits 14-13 of the 24-bit integer
  value |= (declarer & 0x3) << 13;

  // Result (5 bits) at positions 11-15 -> bits 12-8 of the 24-bit integer
  // Shift by 8 puts the 5-bit result value in bits 12-8 (LSB at bit 8)
  value |= (result & 0x1F) << 8;

  // Reserved (8 bits) at positions 16-23 are zero (already zero since value starts at 0)
  // But we need to ensure the reserved bits in the upper byte are zero.
  // The reserved bits occupy the high byte (bits 23-16 minus level, bits 15-12 minus double/result).
  // Since we only set level, strain, double, declarer, and result, and their bits are within
  // positions 23-8, the remaining bits in the high byte (bits 7-0) are actually part of the
  // "reserved" field only if we consider the full 24-bit layout. But in our encoding, the
  // "reserved" 8 bits are at positions 16-23, which overlap with level (23-20), double (16-15),
  // and result (12-8). Since we always set level, double, and result to valid values and
  // their bit positions cover the upper part, the true "reserved" bits at positions 16-23
  // from the spec's perspective are actually the bits not covered by the other fields.
  // In our scheme, the 8 reserved bits are at the LSB end (bits 7-0), and they're always 0.

  // Split into 3 bytes (big-endian: byte 0 = bits 23-16, byte 1 = bits 15-8, byte 2 = bits 7-0)
  const b0 = (value >> 16) & 0xFF;
  const b1 = (value >> 8) & 0xFF;
  const b2 = value & 0xFF;

  return new Uint8Array([b0, b1, b2]);
}

/**
 * Decode a 3-byte contract record.
 * Returns an object { level, strain, double, declarer, result, reserved }.
 * Throws if reserved bits are non-zero (V1 validation).
 */
function decodeContract(raw) {
  if (raw.length !== 3) {
    throw new Error(`Contract record must be a 3-byte array, got length ${raw.length}`);
  }
  // Convert to plain array if Uint8Array (Array.isArray check too strict)
  const arr = Array.from(raw);
  const value = (arr[0] << 16) | (arr[1] << 8) | arr[2];

  // Extract fields from the 24-bit value.
  // The bit layout (MSB=position 0) is:
  // Level(4) at bits 23-20, Strain(3) at bits 19-17,
  // Double(2) at bits 16-15, Declarer(2) at bits 14-13,
  // Result(5) at bits 12-8, Reserved(8) at bits 7-0.
  const level = (value >> 20) & 0xF;
  const strain = (value >> 17) & 0x7;
  const dbl = (value >> 15) & 0x3;
  const declarer = (value >> 13) & 0x3;
  // Result is at bits 12-8, shift right 8
  const result = (value >> 8) & 0x1F;
  // Reserved is at bits 7-0 (lower 8 bits of the 24-bit value)
  const reserved = value & 0xFF;

  if (reserved !== 0) {
    throw new Error(`Non-zero reserved bits in contract: 0x${reserved.toString(16)}`);
  }

  return {
    level,
    strain,
    double: dbl,
    declarer,
    result,
    reserved: 0,  // Always zero after validation
  };
}

/** Helper: decode result code to human-readable number */
function decodeResultValue(code) {
  if (code >= 0 && code <= 12) return code - 13;       // -13 through -1
  if (code === 13) return 0;                            // exactly made (=)
  if (code >= 14 && code <= 19) return code - 13;      // +1 through +6
  return null;                                          // 20-31 reserved/invalid
}

/** Helper: encode human-readable result to result code */
function encodeResultValue(result) {
  // result: number, one of -13...-1, 0, +1...+6
  if (result === 0) return 13;
  if (result >= -13 && result <= -1) return result + 13; // 0-12
  if (result >= 1 && result <= 6) return result + 13;    // 14-19
  return null;                                           // invalid
}

// --- Player name encoding/decoding ---

/**
 * Encode a player name as { length, bytes }.
 * length = number of UTF-8 bytes (1-63)
 * bytes = Uint8Array of the UTF-8 bytes
 * Throws if name is empty or longer than 63 bytes.
 */
function encodeName(name) {
  if (typeof name !== 'string' || name.length === 0) {
    throw new Error('Player name must be a non-empty string');
  }
  const utf8 = new TextEncoder().encode(name);
  const len = utf8.length;
  if (len < 1) throw new Error('Player name must be non-empty');
  if (len > 63) throw new Error(`Player name too long: ${len} bytes (maximum 63)`);
  return { length: len, bytes: utf8 };
}

/**
 * Decode a player name from UTF-8 bytes.
 * Validates UTF-8 manually (rejects invalid sequences).
 * Throws on invalid UTF-8 or empty name.
 */
function decodeNameFromBytes(utf8Bytes) {
  if (utf8Bytes.length === 0) throw new Error('Empty player name');
  if (utf8Bytes.length > 63) throw new Error(`Player name too long: ${utf8Bytes.length} bytes`);

  // Validate UTF-8 manually and decode
  let i = 0;
  while (i < utf8Bytes.length) {
    const b = utf8Bytes[i];
    if (b < 0x80) {
      // ASCII single-byte character
      i++;
    } else if (b >= 0xC2 && b <= 0xDF) {
      // 2-byte sequence: 110xxxxx 10xxxxxx
      if (i + 1 >= utf8Bytes.length) throw new Error('Truncated UTF-8 2-byte sequence');
      if (utf8Bytes[i + 1] < 0x80 || utf8Bytes[i + 1] > 0xBF) {
        throw new Error('Invalid UTF-8: second byte of 2-byte sequence out of range');
      }
      i += 2;
    } else if (b === 0xE0) {
      // 3-byte sequence: 1110xxxx 10xxxxxx 10xxxxxx
      if (i + 2 >= utf8Bytes.length) throw new Error('Truncated UTF-8 3-byte sequence');
      if (utf8Bytes[i + 1] < 0x80 || utf8Bytes[i + 1] > 0xBF || utf8Bytes[i + 2] < 0x80 || utf8Bytes[i + 2] > 0xBF) {
        throw new Error('Invalid UTF-8: third byte of 3-byte sequence out of range');
      }
      i += 3;
    } else if (b >= 0xE1 && b <= 0xEC) {
      if (i + 2 >= utf8Bytes.length) throw new Error('Truncated UTF-8 3-byte sequence');
      if (utf8Bytes[i + 1] < 0x80 || utf8Bytes[i + 1] > 0xBF || utf8Bytes[i + 2] < 0x80 || utf8Bytes[i + 2] > 0xBF) {
        throw new Error('Invalid UTF-8 in 3-byte sequence');
      }
      i += 3;
    } else if (b === 0xED) {
      // 3-byte sequence, restricted range
      if (i + 2 >= utf8Bytes.length) throw new Error('Truncated UTF-8 3-byte sequence');
      if (utf8Bytes[i + 1] < 0x80 || utf8Bytes[i + 1] > 0xBF || utf8Bytes[i + 2] < 0x80 || utf8Bytes[i + 2] > 0xBF) {
        throw new Error('Invalid UTF-8 in 3-byte sequence (ED)');
      }
      i += 3;
    } else if (b >= 0xEF && b <= 0xF0) {
      // 4-byte sequence
      if (i + 3 >= utf8Bytes.length) throw new Error('Truncated UTF-8 4-byte sequence');
      if (utf8Bytes[i + 1] < 0x80 || utf8Bytes[i + 1] > 0xBF ||
          utf8Bytes[i + 2] < 0x80 || utf8Bytes[i + 2] > 0xBF ||
          utf8Bytes[i + 3] < 0x80 || utf8Bytes[i + 3] > 0xBF) {
        throw new Error('Invalid UTF-8 in 4-byte sequence');
      }
      i += 4;
    } else if (b >= 0xF1 && b <= 0xF3) {
      // 4-byte sequence
      if (i + 3 >= utf8Bytes.length) throw new Error('Truncated UTF-8 4-byte sequence');
      if (utf8Bytes[i + 1] < 0x80 || utf8Bytes[i + 1] > 0xBF ||
          utf8Bytes[i + 2] < 0x80 || utf8Bytes[i + 2] > 0xBF ||
          utf8Bytes[i + 3] < 0x80 || utf8Bytes[i + 3] > 0xBF) {
        throw new Error('Invalid UTF-8 in 4-byte sequence');
      }
      i += 4;
    } else if (b === 0xF4) {
      // 4-byte sequence, restricted to code points up to U+10FFFF
      if (i + 3 >= utf8Bytes.length) throw new Error('Truncated UTF-8 4-byte sequence');
      if (utf8Bytes[i + 1] < 0x80 || utf8Bytes[i + 1] > 0xBF ||
          utf8Bytes[i + 2] < 0x80 || utf8Bytes[i + 2] > 0xBF ||
          utf8Bytes[i + 3] < 0x80 || utf8Bytes[i + 3] > 0x8F) {
        throw new Error('Invalid UTF-8 in 4-byte sequence (F4)');
      }
      i += 4;
    } else {
      throw new Error(`Invalid UTF-8 start byte: 0x${b.toString(16)}`);
    }
  }

  // Round-trip validation: re-encode and check byte length matches
  // Use TextDecoder since we've validated
  const decoder = new TextDecoder('utf-8');
  const text = decoder.decode(utf8Bytes);
  const reEncoded = new TextEncoder().encode(text);
  if (reEncoded.length !== utf8Bytes.length) {
    throw new Error('Invalid UTF-8: round-trip byte length mismatch');
  }

  return text;
}

/** Decode a player name from the header byte layout (1 byte length + N bytes UTF-8) */
function decodeNameFromHeaderByte(lengthByte, bytes, offset) {
  if (offset + lengthByte > bytes.length) {
    throw new Error('Truncated player name in header');
  }
  const nameBytes = bytes.slice(offset, offset + lengthByte);
  return decodeNameFromBytes(nameBytes);
}

/** Decode a Match ID from bytes (1-64 UTF-8 bytes, validated separately) */
function decodeMatchIdFromBytes(bytes, offset, maxLen) {
  if (offset + maxLen > bytes.length) {
    throw new Error('Truncated Match ID');
  }
  const idBytes = bytes.slice(offset, offset + maxLen);
  // Validate UTF-8 manually
  let i = 0;
  while (i < idBytes.length) {
    const b = idBytes[i];
    if (b < 0x80) {
      i++;
    } else if (b >= 0xC2 && b <= 0xDF) {
      if (i + 1 >= idBytes.length) throw new Error('Truncated UTF-8 Match ID');
      if (idBytes[i + 1] < 0x80 || idBytes[i + 1] > 0xBF) throw new Error('Invalid UTF-8 in Match ID');
      i += 2;
    } else if (b === 0xE0) {
      if (i + 2 >= idBytes.length) throw new Error('Truncated UTF-8 Match ID');
      if (idBytes[i + 1] < 0x80 || idBytes[i + 1] > 0xBF || idBytes[i + 2] < 0x80 || idBytes[i + 2] > 0xBF) throw new Error('Invalid UTF-8 in Match ID');
      i += 3;
    } else if (b >= 0xE1 && b <= 0xEC) {
      if (i + 2 >= idBytes.length) throw new Error('Truncated UTF-8 Match ID');
      if (idBytes[i + 1] < 0x80 || idBytes[i + 1] > 0xBF || idBytes[i + 2] < 0x80 || idBytes[i + 2] > 0xBF) throw new Error('Invalid UTF-8 in Match ID');
      i += 3;
    } else if (b === 0xED) {
      if (i + 2 >= idBytes.length) throw new Error('Truncated UTF-8 Match ID');
      if (idBytes[i + 1] < 0x80 || idBytes[i + 1] > 0xBF || idBytes[i + 2] < 0x80 || idBytes[i + 2] > 0xBF) throw new Error('Invalid UTF-8 in Match ID');
      i += 3;
    } else if (b >= 0xEF && b <= 0xF0) {
      if (i + 3 >= idBytes.length) throw new Error('Truncated UTF-8 Match ID');
      if (idBytes[i + 1] < 0x80 || idBytes[i + 1] > 0xBF || idBytes[i + 2] < 0x80 || idBytes[i + 2] > 0xBF || idBytes[i + 3] < 0x80 || idBytes[i + 3] > 0xBF) throw new Error('Invalid UTF-8 in Match ID');
      i += 4;
    } else if (b >= 0xF1 && b <= 0xF3) {
      if (i + 3 >= idBytes.length) throw new Error('Truncated UTF-8 Match ID');
      if (idBytes[i + 1] < 0x80 || idBytes[i + 1] > 0xBF || idBytes[i + 2] < 0x80 || idBytes[i + 2] > 0xBF || idBytes[i + 3] < 0x80 || idBytes[i + 3] > 0xBF) throw new Error('Invalid UTF-8 in Match ID');
      i += 4;
    } else if (b === 0xF4) {
      if (i + 3 >= idBytes.length) throw new Error('Truncated UTF-8 Match ID');
      if (idBytes[i + 1] < 0x80 || idBytes[i + 1] > 0xBF || idBytes[i + 2] < 0x80 || idBytes[i + 2] > 0xBF || idBytes[i + 3] < 0x80 || idBytes[i + 3] > 0x8F) throw new Error('Invalid UTF-8 in Match ID');
      i += 4;
    } else {
      throw new Error(`Invalid UTF-8 start byte in Match ID: 0x${b.toString(16)}`);
    }
  }
  // Round-trip validation
  const decoder = new TextDecoder('utf-8');
  const text = decoder.decode(idBytes);
  const reEncoded = new TextEncoder().encode(text);
  if (reEncoded.length !== idBytes.length) {
    throw new Error('Invalid UTF-8 in Match ID: round-trip mismatch');
  }
  return text;
}

// --- Header encoding/decoding ---

/**
 * Encode the Version 1 header (without the results section).
 * Includes: Magic(4) + Version(1) + Flags(1) + MatchIDLen(1) + MatchID + TableID(1) + BoardsCount(1)
 * + Four player names with length prefixes.
 * Returns a Uint8Array of the header bytes.
 * Throws on validation errors.
 */
function encodeHeader(matchId, tableId, boardsCount, north, east, south, west) {
  // Validate matchId
  const matchIdBytes = new TextEncoder().encode(matchId);
  if (matchIdBytes.length < 1 || matchIdBytes.length > 64) {
    throw new Error(`Match ID must be 1-64 UTF-8 bytes, got ${matchIdBytes.length}`);
  }

  // Validate tableId
  if (tableId !== 1 && tableId !== 2) {
    throw new Error(`Table ID must be 1 or 2, got ${tableId}`);
  }

  // Validate boardsCount
  if (boardsCount < 1 || boardsCount > 16) {
    throw new Error(`Boards count must be 1-16, got ${boardsCount}`);
  }

  // Encode player names
  const northEnc = encodeName(north);
  const eastEnc = encodeName(east);
  const southEnc = encodeName(south);
  const westEnc = encodeName(west);

  // Flags: bit 0 = results section present (must be 1 for V1)
  //        bit 1 = card-distribution section present (must be 0 for V1 without support)
  //        bits 2-7 = reserved (must be zero)
  const flags = 0x01; // Results present, no card distribution

  // Build header
  let header = new Uint8Array();

  // Magic: ASCII "EPQR"
  header = new Uint8Array([0x45, 0x50, 0x51, 0x52]); // EPQR

  // Protocol version
  header = new Uint8Array([...header, 0x01]);

  // Flags
  header = new Uint8Array([...header, flags]);

  // Match ID length
  header = new Uint8Array([...header, matchIdBytes.length]);

  // Match ID
  header = new Uint8Array([...header, ...matchIdBytes]);

  // Table ID
  header = new Uint8Array([...header, tableId]);

  // Boards count
  header = new Uint8Array([...header, boardsCount]);

  // North name (length + bytes)
  header = new Uint8Array([...header, northEnc.length, ...northEnc.bytes]);
  // East name
  header = new Uint8Array([...header, eastEnc.length, ...eastEnc.bytes]);
  // South name
  header = new Uint8Array([...header, southEnc.length, ...southEnc.bytes]);
  // West name
  header = new Uint8Array([...header, westEnc.length, ...westEnc.bytes]);

  return header;
}

/**
 * Decode the Version 1 header from binary payload bytes.
 * Returns an object with: matchId, tableId, boardsCount, north, east, south, west,
 * and the offset pointing to the start of the results section.
 * Throws on any validation error.
 */
function decodeHeader(bytes, startOffset = 0) {
  let offset = startOffset;

  // --- Magic (4 bytes) ---
  if (offset + 4 > bytes.length) {
    throw new Error('Truncated header: cannot read magic');
  }
  const magic = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
  if (magic !== 'EPQR') {
    throw new Error(`Invalid magic value: ${magic} (expected "EPQR")`);
  }
  offset += 4;

  // --- Protocol version (1 byte) ---
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read protocol version');
  }
  const version = bytes[offset];
  if (version !== 1) {
    throw new Error(`Unsupported protocol version: ${version} (expected 1)`);
  }
  offset += 1;

  // --- Flags (1 byte) ---
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read flags');
  }
  const flags = bytes[offset];
  offset += 1;

  // Validate flags for Version 1
  // Bits 2-7 must be zero
  if (flags & 0xFC) {
    throw new Error(`Reserved flag bits must be zero, got 0x${flags.toString(16)} (flags byte)`);
  }
  // Bit 0 must be set (results section is mandatory for V1)
  if ((flags & 0x01) === 0) {
    throw new Error('Results section flag (bit 0) must be set for Version 1');
  }

  // --- Match ID length (1 byte) ---
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read Match ID length');
  }
  const matchIdLen = bytes[offset];
  if (matchIdLen < 1 || matchIdLen > 64) {
    throw new Error(`Match ID length out of range: ${matchIdLen} (must be 1-64)`);
  }
  offset += 1;

  // --- Match ID (variable, 1-64 UTF-8 bytes) ---
  if (offset + matchIdLen > bytes.length) {
    throw new Error('Truncated header: Match ID runs past end of payload');
  }
  // Validate UTF-8 in Match ID (1-64 bytes, separate from name validation)
  let matchId;
  try {
    matchId = decodeMatchIdFromBytes(bytes, offset, matchIdLen);
  } catch (e) {
    throw new Error(`Invalid UTF-8 in Match ID: ${e.message}`);
  }
  offset += matchIdLen;

  // --- Table ID (1 byte) ---
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read Table ID');
  }
  const tableId = bytes[offset];
  if (tableId !== 1 && tableId !== 2) {
    throw new Error(`Invalid Table ID: ${tableId} (must be 1 or 2)`);
  }
  offset += 1;

  // --- Boards count (1 byte) ---
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read Boards count');
  }
  const boardsCount = bytes[offset];
  if (boardsCount < 1 || boardsCount > 16) {
    throw new Error(`Invalid Boards count: ${boardsCount} (must be 1-16)`);
  }
  offset += 1;

  // --- Four player names (each: 1 byte length + variable UTF-8) ---
  const names = {};

  // North
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read North name length');
  }
  const northLen = bytes[offset];
  if (northLen < 1 || northLen > 63) {
    throw new Error(`North name length out of range: ${northLen} (must be 1-63)`);
  }
  offset += 1;
  names.north = decodeNameFromHeaderByte(northLen, bytes, offset);
  offset += northLen;

  // East
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read East name length');
  }
  const eastLen = bytes[offset];
  if (eastLen < 1 || eastLen > 63) {
    throw new Error(`East name length out of range: ${eastLen} (must be 1-63)`);
  }
  offset += 1;
  names.east = decodeNameFromHeaderByte(eastLen, bytes, offset);
  offset += eastLen;

  // South
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read South name length');
  }
  const southLen = bytes[offset];
  if (southLen < 1 || southLen > 63) {
    throw new Error(`South name length out of range: ${southLen} (must be 1-63)`);
  }
  offset += 1;
  names.south = decodeNameFromHeaderByte(southLen, bytes, offset);
  offset += southLen;

  // West
  if (offset + 1 > bytes.length) {
    throw new Error('Truncated header: cannot read West name length');
  }
  const westLen = bytes[offset];
  if (westLen < 1 || westLen > 63) {
    throw new Error(`West name length out of range: ${westLen} (must be 1-63)`);
  }
  offset += 1;
  names.west = decodeNameFromHeaderByte(westLen, bytes, offset);
  offset += westLen;

  return {
    matchId,
    tableId,
    boardsCount,
    north: names.north,
    east: names.east,
    south: names.south,
    west: names.west,
    offset, // offset points to the start of the results section
  };
}

// --- Results section encoding/decoding ---

/**
 * Encode the results section for a Version 1 payload.
 * Includes: results bitmap (ceil(boardsCount/8) bytes) + contract records
 * for boards with set bits, in ascending board order.
 *
 * contracts: array of objects { board (1-indexed), level, strain, double, declarer, result }
 *
 * Returns a Uint8Array of the results section bytes.
 */
function encodeResultsSection(boardsCount, contracts) {
  const bitmapSize = Math.ceil(boardsCount / 8);
  const bitmap = new Uint8Array(bitmapSize);
  // All bits start at 0 (no boards have results yet)

  // Validate and set bitmap bits for boards that have contracts
  // Use a Set to track which boards already have a contract (reject duplicates)
  const boardSet = new Set();
  for (const c of contracts) {
    if (c.board < 1 || c.board > boardsCount) {
      throw new Error(`Board number ${c.board} out of range 1-${boardsCount}`);
    }
    if (boardSet.has(c.board)) {
      throw new Error(`Duplicate board ${c.board} in contracts`);
    }
    boardSet.add(c.board);
    const byteIdx = Math.floor((c.board - 1) / 8);
    const bitIdx = (c.board - 1) % 8;
    bitmap[byteIdx] |= (1 << bitIdx);
  }

  // Sort contracts by board number (ascending) so records appear in board order
  const sorted = [...contracts].sort((a, b) => a.board - b.board);

  // Build the results section: bitmap followed by contract records
  // Start with the bitmap bytes, then append 3-byte contract records
  // only for boards whose bitmap bit is set (i.e., boards with results)
  let section = new Uint8Array(bitmapSize);
  // Copy bitmap to section (already there by initialization, but explicit for clarity)
  for (let i = 0; i < bitmapSize; i++) {
    section[i] = bitmap[i];
  }

  // Append contract records for boards with set bits, in ascending board order
  let ci = 0; // index into sorted contracts
  for (let board = 1; board <= boardsCount; board++) {
    const byteIdx = Math.floor((board - 1) / 8);
    const bitIdx = (board - 1) % 8;
    if ((bitmap[byteIdx] & (1 << bitIdx)) !== 0) {
      // This board has a set bit in the bitmap -> must have a contract record
      if (ci >= sorted.length) {
        throw new Error(`Bitmap has set bit for board ${board} but no contract record provided`);
      }
      const contract = sorted[ci];
      const record = encodeContract(
        contract.level,
        contract.strain,
        contract.double,
        contract.declarer,
        contract.result
      );
      // Append the 3-byte contract record to the section
      section = new Uint8Array([...section, ...record]);
      ci++;
    }
  }

  return section;
}

/**
 * Decode the results section from binary payload bytes.
 * Returns { bitmap, contracts, offset } where:
 *   bitmap: Uint8Array of the results bitmap
 *   contracts: array of { board, level, strain, double, declarer, result }
 *   offset: byte offset after the results section
 */
function decodeResultsSection(boardsCount, bytes, offset) {
  const bitmapSize = Math.ceil(boardsCount / 8);

  if (offset + bitmapSize > bytes.length) {
    throw new Error('Truncated results bitmap');
  }

  const bitmap = bytes.slice(offset, offset + bitmapSize);
  offset += bitmapSize;

  // Parse the bitmap: determine which boards have set bits
  const setBoards = [];
  for (let board = 1; board <= boardsCount; board++) {
    const byteIdx = Math.floor((board - 1) / 8);
    const bitIdx = (board - 1) % 8;
    if (bitmap[byteIdx] & (1 << bitIdx)) {
      setBoards.push(board);
    }
  }

  // Decode contract records for each set bit, in ascending board order
  const contracts = [];
  const sortedSetBoards = setBoards.sort((a, b) => a - b);

  for (const board of sortedSetBoards) {
    if (offset + 3 > bytes.length) {
      throw new Error('Truncated contract record');
    }
    const recordBytes = bytes.slice(offset, offset + 3);
    offset += 3;
    const record = decodeContract(recordBytes);

    // Validate reserved bits are zero (Version 1 requirement)
    if (record.reserved !== 0) {
      throw new Error(`Non-zero reserved bits in contract for board ${board}: 0x${record.reserved.toString(16)}`);
    }

    contracts.push({
      board,
      level: record.level,
      strain: record.strain,
      double: record.double,
      declarer: record.declarer,
      result: record.result,
    });
  }

  return {
    bitmap,
    contracts,
    offset, // offset after the results section
  };
}

// --- Main encode/decode functions ---

/**
 * Encode a complete EPQR Version 1 payload to a Base64URL text string.
 *
 * Payload fields:
 *   matchId:        string (1-64 UTF-8 bytes)
 *   tableId:        1 or 2
 *   boardsCount:    number 1-16
 *   north:          string (1-63 UTF-8 bytes)
 *   east:           string (1-63 UTF-8 bytes)
 *   south:          string (1-63 UTF-8 bytes)
 *   west:           string (1-63 UTF-8 bytes)
 *   contracts:      optional array of { board, level, strain, double, declarer, result }
 *                   If provided, results section will include these.
 *                   If omitted or empty, results bitmap will have all bits clear
 *                   (but flag bit 0 is still set, mandating results section presence).
 *
 * Returns a string in the form "EPQR:<base64url payload>".
 * Throws on any validation error.
 */
function encodePayload(payload) {
  // Extract and validate fields
  const matchId = payload.matchId;
  const tableId = payload.tableId;
  const boardsCount = payload.boardsCount;
  const north = payload.north;
  const east = payload.east;
  const south = payload.south;
  const west = payload.west;
  const contracts = payload.contracts || [];

  // Encode header (includes names, matchId, tableId, boardsCount)
  const header = encodeHeader(matchId, tableId, boardsCount, north, east, south, west);

  // Encode results section
  const resultsSection = encodeResultsSection(boardsCount, contracts);

  // Combine header + results into binary payload
  const binary = new Uint8Array([...header, ...resultsSection]);

  // Base64URL encode (unpadded)
  const b64payload = base64urlEncode(binary);

  // Return with EPQR: prefix
  return `EPQR:${b64payload}`;
}

/**
 * Decode an EPQR Base64URL text string to a parsed payload object.
 *
 * The string must start with the "EPQR:" prefix followed by unpadded Base64URL.
 *
 * Returns an object with:
 *   matchId, tableId, boardsCount, north, east, south, west,
 *   contracts: array of { board, level, strain, double, declarer, result }
 *
 * Throws on any validation error (invalid prefix, malformed Base64URL,
 * invalid magic, truncated payload, reserved bits non-zero, etc.).
 */
function decodePayload(b64url) {
  let payloadStr;

  // Check for exact EPQR: prefix
  if (b64url.startsWith('EPQR:')) {
    payloadStr = b64url.substring(5);
  } else {
    throw new Error('Invalid payload: missing "EPQR:" prefix');
  }

  // Decode Base64URL to binary
  let binary;
  try {
    binary = base64urlDecode(payloadStr);
  } catch (e) {
    throw new Error(`Invalid Base64URL data: ${e.message}`);
  }

  // Decode header
  let header;
  try {
    header = decodeHeader(binary, 0);
  } catch (e) {
    throw new Error(`Header validation failed: ${e.message}`);
  }

  // Decode results section
  let results;
  try {
    results = decodeResultsSection(header.boardsCount, binary, header.offset);
  } catch (e) {
    throw new Error(`Results section failed: ${e.message}`);
  }

  // Build and return the payload object
  const contractArray = results.contracts.map(c => ({
    board: c.board,
    level: c.level,
    strain: c.strain,
    double: c.double,
    declarer: c.declarer,
    result: c.result,
  }));

  return {
    matchId: header.matchId,
    tableId: header.tableId,
    boardsCount: header.boardsCount,
    north: header.north,
    east: header.east,
    south: header.south,
    west: header.west,
    contracts: contractArray,
  };
}

// --- Module export ---

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    encodePayload,
    decodePayload,
    encodeContract,
    decodeContract,
    decodeResultValue,
    encodeResultValue,
    // Internal helpers (for testing)
    base64urlEncode,
    base64urlDecode,
    encodeHeader,
    decodeHeader,
    encodeResultsSection,
    decodeResultsSection,
  };
}