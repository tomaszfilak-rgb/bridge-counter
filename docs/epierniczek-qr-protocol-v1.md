# ePierniczek QR Exchange Protocol

## Version 1.0 — Encoding and Decoding Specification

**Status:** Technical design specification  
**Protocol identifier:** `EPQR`  
**Transport:** Text QR payload containing an unpadded Base64URL representation of a binary payload  
**Primary use:** Exchange duplicate-bridge result data between Table 1 and Table 2

---

## 1. Scope

This document specifies only the QR data format and the rules for encoding and decoding it.

It defines:

- the binary payload envelope and header;
- match identification and sending-table identification;
- the four player names in compass-seat order: North, East, South, West;
- the compact encoding of complete contract records;
- the optional future card-distribution section;
- validation of the encoded data;
- examples and test vectors.

This document does **not** specify application import workflows or business logic. In particular, it does not define local-data comparison, conflict handling, user confirmation, overwriting, scoring, IMP/VP calculation, or user-interface behavior.

## 2. Conventions

- All multi-byte integers use big-endian byte order unless explicitly stated otherwise.
- Bit fields are packed from the most significant bit to the least significant bit.
- Byte offsets in examples are zero-based.
- UTF-8 is used for all text fields.
- Lengths of text fields are measured in **bytes**, not characters.
- A decoder must reject invalid UTF-8.
- Reserved bits and values must be zero unless this specification explicitly assigns them a meaning.

## 3. Text QR envelope

The binary payload is transported as:

```text
EPQR:<base64url-payload>
```

The Base64URL representation:

- uses the URL-safe alphabet (`A-Z`, `a-z`, `0-9`, `-`, `_`);
- omits trailing `=` padding;
- represents the complete binary payload.

The decoder first checks for the exact `EPQR:` prefix. If present, it decodes the remainder as unpadded Base64URL and validates the binary payload.

The `EPQR:` text prefix is the transport envelope. The binary payload also starts with the four-byte magic value defined below.

## 4. Binary payload layout

Version 1 uses this layout:

```text
+-----------------------------+
| Header                      |
+-----------------------------+
| Results section             |  Present when flag bit 0 is set
+-----------------------------+
| Deal-card distribution      |  Present when flag bit 1 is set
| section                     |  Optional; future-use section
+-----------------------------+
```

Sections appear only in the order shown. A section's presence is determined by the header flags. Version 1 defines the card-distribution representation for forward planning, but an implementation that does not support that section must reject a payload in which its flag is set.

No unrecognised trailing bytes are permitted.

## 5. Header

### 5.1 Header fields

| Field | Size | Description |
|---|---:|---|
| Magic | 4 bytes | ASCII `EPQR` |
| Protocol version | 1 byte | `1` for this specification |
| Flags | 1 byte | Section-presence flags |
| Match ID length | 1 byte | Number of UTF-8 bytes in Match ID |
| Match ID | Variable | Unique match identifier |
| Table ID | 1 byte | `1` = Table 1; `2` = Table 2 |
| Boards count | 1 byte | Number of boards in the match, from 1 to 16 |
| North name length | 1 byte | UTF-8 byte length of North player's name |
| North name | Variable | North player's name |
| East name length | 1 byte | UTF-8 byte length of East player's name |
| East name | Variable | East player's name |
| South name length | 1 byte | UTF-8 byte length of South player's name |
| South name | Variable | South player's name |
| West name length | 1 byte | UTF-8 byte length of West player's name |
| West name | Variable | West player's name |

The four player-name fields are mandatory and always appear in the order **North, East, South, West**. They describe the four compass positions for the match, regardless of which table generated the QR code.

### 5.2 Text-field limits

| Field | Allowed byte length |
|---|---:|
| Match ID | 1–64 bytes |
| Each player name | 1–63 bytes |

Names must be non-empty valid UTF-8 strings. The encoder must not truncate a name to fit the limit; it must report an encoding error instead.

The protocol preserves the exact UTF-8 byte sequence supplied by the encoder. It does not define case folding, whitespace trimming, or Unicode normalisation. If an application wants canonical names, it must provide them to the encoder in that canonical form.

### 5.3 Header flags

| Bit | Meaning |
|---:|---|
| 0 | Results section is present |
| 1 | Deal-card distribution section is present |
| 2–7 | Reserved; must be zero in Version 1 |

Bit 0 must be set in Version 1: a Version 1 payload must contain a results section. Bit 1 is defined for the optional card-distribution section in Section 8. An implementation that does not support card distributions must reject payloads with bit 1 set. Bits 2–7 must be zero.

### 5.4 Header validation

A decoder must validate:

- the magic value and supported protocol version;
- the flags and reserved bits;
- the Match ID length and UTF-8 validity;
- the Table ID (`1` or `2`);
- the board count (`1`–`16`);
- all four name lengths and UTF-8 strings;
- the presence of the mandatory results section;
- that the remaining payload length is consistent with the sections and bitmaps.

## 6. Results section

### 6.1 Results bitmap

The results section begins with a bitmap of:

```text
ceil(Boards count / 8) bytes
```

Bit numbering is least-significant-bit first within each byte:

- bit 0 of the first bitmap byte represents board 1;
- bit 1 represents board 2;
- and so on.

A set bit means that one complete contract record for that board follows. An unset bit means that the payload contains no result record for that board.

Records follow in ascending board-number order. The number of records is exactly the number of set bits in the bitmap.

Unused high bits in the final bitmap byte must be zero.

### 6.2 Contract record

Each contract record is exactly **3 bytes (24 bits)**.

| Field | Bits | Encoded values |
|---|---:|---|
| Level / contract type | 4 | `0` = PASS; `1`–`7` = contract level |
| Strain | 3 | `0` = Clubs; `1` = Diamonds; `2` = Hearts; `3` = Spades; `4` = No Trump |
| Double | 2 | `0` = undoubled; `1` = doubled (X); `2` = redoubled (XX) |
| Declarer | 2 | `0` = North; `1` = East; `2` = South; `3` = West |
| Result | 5 | See Section 6.3 |
| Reserved | 8 | Must be zero in Version 1 |

Fields are packed consecutively, beginning at the most significant bit of the first byte.

### 6.3 Result mapping

The result is the number of tricks relative to the contract:

| Encoded value | Result |
|---:|---|
| 0–12 | -13 through -1 |
| 13 | Exactly made (`=`) |
| 14–19 | +1 through +6 |
| 20–31 | Reserved; invalid |

For encoded values 0–12 and 14–19, decode as:

```text
result = encoded_value - 13
```

Value 13 represents `=`.

### 6.4 PASS encoding

PASS is represented by Level / contract type `0`.

For PASS records, Strain, Double, Declarer, and Result must all be zero. These fields do not apply to PASS.

### 6.5 Complete-record requirements

Only complete, saved contracts may be encoded.

A normal contract is complete only if:

- level is 1–7;
- strain is Clubs, Diamonds, Hearts, Spades, or No Trump;
- double is undoubled, doubled, or redoubled;
- declarer is North, East, South, or West;
- result is -13 through -1, `=`, or +1 through +6.

PASS is complete when the contract type is PASS. Its other fields are encoded as zero.

An empty board or incomplete contract must not be represented by a set bit in the results bitmap. The encoder must omit that board from the bitmap. A decoder must reject invalid field values and non-zero reserved bits; it must not silently reinterpret them.

## 7. Player names

Player names are part of the mandatory Version 1 header, not optional metadata.

The fields are always ordered:

1. North
2. East
3. South
4. West

Each name is encoded as a one-byte UTF-8 byte length followed by exactly that many UTF-8 bytes. The maximum length is 63 bytes per name.

The names are independent of Table ID. Table ID identifies the device/table that generated the QR payload; it does not change the order or meaning of the four name fields.

## 8. Optional deal-card distribution section

This section represents the original 52-card deal, not the sequence of cards played during the hand.

It is optional and appears after the complete results section when header flag bit 1 is set.

### 8.1 Card order

Cards use this fixed order:

1. Clubs: 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A
2. Diamonds: 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A
3. Hearts: 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A
4. Spades: 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A

### 8.2 Card owner encoding

Each card is represented by its owner using two bits:

| Bits | Owner |
|---|---|
| `00` | North |
| `01` | East |
| `10` | South |
| `11` | West |

There are 52 cards, so one complete distribution uses:

```text
52 cards × 2 bits = 104 bits = 13 bytes per board
```

The first card is stored in the two most significant bits of the first byte. Subsequent cards are packed consecutively.

### 8.3 Card-distribution bitmap

The card-distribution section begins with a bitmap of `ceil(Boards count / 8)` bytes. It uses exactly the same board numbering and bit order as the results bitmap.

A set bit means that a 13-byte card-distribution record for that board follows. Records follow in ascending board-number order.

### 8.4 Card-distribution validation

A valid distribution must assign all 52 distinct cards to exactly one owner and give each of North, East, South, and West exactly 13 cards.

A decoder must reject a distribution if any player has other than 13 cards.

## 9. Validation and decoding errors

A decoder must reject a payload if it contains:

- invalid Base64URL data;
- a truncated header, text field, bitmap, or record;
- invalid magic or an unsupported protocol version;
- invalid UTF-8;
- an invalid Match ID length, Table ID, board count, or player-name length;
- unknown Version 1 flag bits;
- a missing mandatory results section;
- non-zero unused bitmap bits;
- a mismatch between bitmap population count and available records;
- invalid contract field values;
- non-zero reserved contract bits;
- invalid card-distribution data;
- unexpected trailing bytes.

The decoder must validate the complete payload before returning decoded data. This specification does not define what an application does with successfully decoded data.

## 10. Backward compatibility

The `EPQR:` prefix identifies this binary protocol.

An application migrating from the legacy JSON QR format may retain a separate legacy JSON decoder. If the `EPQR:` prefix is absent, the application may attempt legacy JSON decoding according to its own compatibility requirements.

This document does not define legacy JSON import behavior or application-level migration policy.

## 11. Worked examples

### 11.1 Example match header values

The following example uses:

- Match ID: `m-abc123`
- Sending table: Table 2
- Boards count: 4
- North: `Anna Kowalska`
- East: `Jan Nowak`
- South: `Maria Wiśniewska`
- West: `Piotr Zieliński`
- Results section present
- No card-distribution section

UTF-8 byte lengths:

| Field | Text | UTF-8 byte length |
|---|---|---:|
| Match ID | `m-abc123` | 8 |
| North | `Anna Kowalska` | 13 |
| East | `Jan Nowak` | 9 |
| South | `Maria Wiśniewska` | 17 |
| West | `Piotr Zieliński` | 15 |

For this example, the flags byte is `0x01`, Table ID is `0x02`, and Boards count is `0x04`.

The header is variable-length because Match ID and player names are length-prefixed UTF-8 strings.

### 11.2 Contract-record bit-packing example

Example contract:

- Level: 4
- Strain: Hearts (`2`)
- Double: X (`1`)
- Declarer: South (`2`)
- Result: +1, encoded as `14`
- Reserved bits: zero

The 24-bit record is:

```text
0100 | 010 | 01 | 10 | 01110 | 00000000
```

Grouped into bytes:

```text
01000100 11001110 00000000
```

Hexadecimal:

```text
44 CE 00
```

### 11.3 PASS record example

PASS uses contract type `0`, and all other fields are zero:

```text
0000 | 000 | 00 | 00 | 00000 | 00000000
```

Hexadecimal:

```text
00 00 00
```

### 11.4 Results bitmap example

For four boards, suppose boards 1, 3, and 4 have complete results, while board 2 has no result.

Bits 0–3 are therefore `1, 0, 1, 1`. With least-significant-bit-first numbering, the bitmap byte is:

```text
00001101 = 0D
```

The three corresponding contract records follow in board order: board 1, board 3, board 4.

### 11.5 Card-owner packing example

For illustration, suppose the first four cards in the fixed card order belong to:

- Clubs 2 → North (`00`)
- Clubs 3 → East (`01`)
- Clubs 4 → South (`10`)
- Clubs 5 → West (`11`)

The first eight bits are:

```text
00 01 10 11 = 00011011 = 1B
```

The remaining 48 card-owner values follow in the same fixed card order. A full board distribution is exactly 13 bytes.

## 12. Size estimates

For a 16-board match with a 14-byte Match ID, four player names with a combined UTF-8 length of 60 bytes, and results for all 16 boards:

| Component | Size |
|---|---:|
| Fixed header fields, including four name-length bytes | 14 bytes |
| Match ID | 14 bytes |
| Four player names | 60 bytes |
| Results bitmap | 2 bytes |
| 16 contract records | 48 bytes |
| **Results-only binary payload** | **138 bytes** |

If all 16 card distributions are also present:

| Component | Size |
|---|---:|
| Card-distribution bitmap | 2 bytes |
| 16 distributions × 13 bytes | 208 bytes |
| **Additional card-distribution data** | **210 bytes** |
| **Combined binary payload** | **348 bytes** |

These figures exclude Base64URL expansion and the `EPQR:` prefix. They are estimates; the final QR version and scan reliability must be measured using the actual QR library and supported phones.

## 13. Implementation checklist

A Version 1 encoder/decoder should be tested for:

- ASCII and Polish UTF-8 player names;
- minimum and maximum permitted text lengths;
- invalid UTF-8 and truncated text fields;
- Table ID values 1 and 2;
- board counts from 1 through 16;
- sparse and full results bitmaps;
- all valid contract levels, strains, doubles, declarers, and result values;
- PASS records;
- rejection of incomplete or invalid contract records;
- non-zero reserved bits;
- card-owner bit packing and unpacking;
- validation that each card distribution contains exactly 13 cards per player;
- truncated payloads and unexpected trailing bytes;
- Base64URL encoding and decoding round trips;
- exact byte-for-byte agreement between independent implementations.

---

**End of specification.**
