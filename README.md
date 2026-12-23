# Fastest Phone Normalizer

[![make.fun bounty](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/nimonandang15/fastest-phone-normalizer-20261223/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/nimonandang15/fastest-phone-normalizer-20261223/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

A Node 22 entry for the make.fun Fastest Phone Normalizer bounty: messy
international phone numbers in, E.164 (or INVALID) out, one line per line.

`main.ts` is a one-line entrypoint importing `main.mjs`, so Node skips type
stripping on the real program. The program makes a single pass over the input
bytes with no per-line strings: a small state machine drops a valid extension
(x, ext, ext., extension or # plus 1-6 digits), strips noise (spaces, tabs,
hyphens, dots, slashes, brackets), reads the international prefix (+, 00, 011,
none, or the ten-digit North American national form), looks the calling code up
in a packed 46-code table, drops one trunk 0 where the table says so (Italy
keeps its 0), and checks the national number length before writing the answer.

It reads the one file in `/input` (or `MAKEFUN_INPUT_DIR`) and writes the
matching file in `/output` (or `MAKEFUN_OUTPUT_DIR`).
