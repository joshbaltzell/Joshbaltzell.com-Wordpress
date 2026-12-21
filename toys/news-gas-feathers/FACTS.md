# Facts: When oil falls, how fast does gas follow?

Checked 21 December 2026. **Sourced** means the number is on the linked page. **Worked out** means it is arithmetic on
sourced numbers, shown below. **Assumption** is labelled that way in the toy.

| Claim | Value | Source | Status |
|---|---|---|---|
| Brent, week ending 30 Oct 2026 | $121.17 (toy: $121) | [EIA weekly Brent](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RBRTE&f=W) | Sourced |
| Brent, week ending 6 Nov | $100.41 (the toy's straight line has $107) | same | Sourced |
| Brent, week ending 13 Nov | $92.78 (toy: $93) | same | Sourced |
| Brent, weeks ending 27 Feb, 10 Apr, 3 Jul 2026 | $71.36, $124.61, $69.70 | same | Sourced |
| US regular, Mondays 12 Oct to 14 Dec 2026 | 4.331, 4.284, 4.269, 4.153, 3.995, 3.805, 3.642, 3.505, 3.464, 3.393 | [EIA weekly regular gasoline](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EMM_EPMR_PTE_NUS_DPG&f=W) | Sourced; the last three also match the Gasoline and Diesel Fuel Update |
| Everything but crude, 26 Oct | $1.39 | $4.269 − $121.02 ÷ 42 | Worked out |
| Everything but crude, late February (spike presets) | $1.24 | $2.937 − $71.66 ÷ 42 = $1.23; $3.015 − $71.36 ÷ 42 = $1.32. $1.24 starts the toy at $2.93, the 23 Feb pump price | Worked out |
| Range of everything but crude in 2026 | $1.10 (7 Dec) to $2.12 (6 Jul) | weekly pump price − Brent of the week before ÷ 42 | Worked out |
| Regular, 14 Dec: California, Gulf Coast | $5.051, $2.944 | [EIA Gasoline and Diesel Fuel Update](https://www.eia.gov/petroleum/gasdiesel/) | Sourced |
| $1 a barrel is about 2.4¢ a gallon | 1 ÷ 42 | [EIA, 26 June 2012](https://www.eia.gov/todayinenergy/detail.php?id=6850) | Sourced |
| Share of a crude change at the pump | about 50% in two weeks, 80% in four | same | Sourced; it doesn't separate rises from falls |
| Speed of a fall, default | 30% a week | 1 − 0.7² = 51%, 1 − 0.7⁴ = 76% | Worked out |
| 1997 study, cents passed on per 1¢ of crude | rise: 0.55 at two weeks, 0.67 at four; fall: 0.28 at four weeks; long run about 0.81 | Borenstein, Cameron and Gilbert, *QJE* 112(1), 305–339, pp. 321–322 ([abstract](https://cameron.econ.ucdavis.edu/research/qje97.html)) | Sourced from the full paper; the linked page has only the abstract |
| Speed of a rise, default | 40% a week | 0.55 ÷ 0.81 = 68% in two weeks is 43% a week; 0.67 ÷ 0.81 = 83% in four is 36% | Worked out |
| Speed of a fall in the 1997 study | 10% a week | 0.28 ÷ 0.81 = 35% in four weeks is 10% a week | Worked out |
| Period of the 1997 data | March 1986 to end of 1992 | the paper, section on retail responses | Sourced |
| Lag costs drivers over a round trip only when the speeds differ | paper: a 5¢ rise costs $1.30 more than a 5¢ fall saves, at ten gallons a week | the paper, p. 322 | Sourced |
| Retail prices rise three to four times as fast as they fall | | [Chesnes, *Energy Journal* 37(1), 2016](https://ideas.repec.org/a/sae/enejou/v37y2016i1p153-180.html) | Sourced (abstract) |
| No asymmetry in wholesale prices with daily data, 1985–1998 | | [Bachmeier and Griffin, *REStat* 85(3), 2003](https://ideas.repec.org/a/tpr/restat/v85y2003i3p772-776.html) | Sourced (abstract). Wholesale only, not the pump |
| Drivers search less when prices fall | | [Lewis, *JEMS* 20(2), 2011](https://econpapers.repec.org/RePEc:bla:jemstr:v:20:y:2011:i:2:p:409-449) | Sourced (abstract) |
| National evidence is mixed; the authors' own national effect is small | | [Owyang and Vermann, St. Louis Fed, 2014](https://www.stlouisfed.org/publications/regional-economist/october-2014/rockets-and-feathers-why-dont-gasoline-prices-always-move-in-sync-with-oil-prices) | Sourced; used in the post |
| EIA forecast for Brent | about $95 in Dec 2026, $77 average in 4Q27 | [Short-Term Energy Outlook, 8 Dec 2026](https://www.eia.gov/outlooks/steo/report/global_oil.php) | Sourced; replaces the November outlook. The next one is due 12 Jan 2027 |
| Why pumps fell this quarter | strong refinery runs, low winter demand | same outlook, petroleum products section | Sourced |
| Wide refinery margins in summer 2026 | | [EIA, 4 Sept 2026](https://www.eia.gov/todayinenergy/detail.php?id=68104) | Sourced |
| West Texas crude, early December | $82.01 | [AAA, 10 Dec 2026](https://gasprices.aaa.com/pump-prices-continue-falling-but-remain-higher-than-last-year/) | Sourced |
| AAA average, 21 Dec 2026 | $3.34; a year earlier $2.86 | [AAA](https://gasprices.aaa.com/) | Sourced; not used in the toy or post. The page changes daily |
| Ten gallons a week | | the 1997 paper's example | Assumption |
| Shape of the spike (two weeks up, three held) | | | Assumption |
| Pumps pass on all of an oil move in the end | 100% | the 1997 study estimated about 81% | Assumption |

## Changed on 21 December 2026

- The question was "Oil fell. Why is gas still expensive?" Pumps have since dropped 88¢ in seven weeks, more than the
  67¢ the fall in Brent accounts for, so the premise no longer held.
- The defaults followed the November outlook ($100 to $77, pumps closing 10% of the gap a week). They now follow what
  happened: $121 to $93 in two weeks, at 30% a week.
- Left out: EIA's September split of a gallon (crude 52% of $4.36). It implies a crude price well under that month's
  Brent, so it doesn't fit beside a Brent-based model.
