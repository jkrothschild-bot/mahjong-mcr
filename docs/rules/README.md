# Rulebook (not checked in)

`mcr_EN.pdf` is the official Mahjong Competition Rules rulebook, ©2006 World Mahjong
Organization, all rights reserved. This repo is public (see PLAN.md §5), so the PDF itself
is gitignored rather than redistributed — download it yourself from mahjong-europe.org
(MCR section → `mcr_EN.pdf`) into this directory before working on anything scoring/rules
related. Every session and the `rules-lawyer` agent expect it at `docs/rules/mcr_EN.pdf`.

`decisions.md` (checked in) contains short citations and quotes from the rulebook used to
justify specific engine rulings — that's fair-use-style referencing, not redistribution of
the source document.

## Authorized 2014 clarification for beta preparation

On 2026-12-28 the owner explicitly requested consulting the
[2014 Chinese/English/Japanese edition](https://ooyamaneko.net/download/mahjong/mcr/MCR_20141120_CEJ.pdf)
to resolve concealed-pung completion and the duplicated last-discard wording,
and to review residual scoring differences. Decision #67 records the exact
pages and the resulting general corrections. Printed page numbers are twelve
less than the PDF page numbers in that copy. The downloaded source and page
images are local ignored reference material, not redistributed app assets.

The 2006 edition remains the base rules source; the authorized 2014 evidence
clarifies the reviewed issues, rather than silently migrating every rule or
replacing the source with PyMahjongGB. The exclusion citation guard remains.
