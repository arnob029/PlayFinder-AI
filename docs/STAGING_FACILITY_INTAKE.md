# Appendix A staging facility intake

## Manual staging import succeeded

The owner executed [the prepared SQL](../dist/playfinder-ai-local-acceptance/manual-dashboard-intake-20/import-15-missing-facilities.sql) in staging project `buoijjanorijrzdrpkcc` and confirmed the independent read-only verification. It reported **20 expected and matched, 20 distinct, zero missing, 20 pending, 20 unassigned, 20 without map pins, 20 hidden from the public catalog and 20 without bookable slots**. This records the owner's confirmation from the current conversation. The exported live result grid has not been supplied as a file. The original script and previous automated and disposable evidence are preserved. [Owner confirmation record](../dist/playfinder-ai-local-acceptance/manual-dashboard-intake-20/owner-confirmed-result.json) [Prepared script and rehearsal evidence](../dist/playfinder-ai-local-acceptance/manual-dashboard-intake-20/README.md)

Discover consumes the existing public catalog. These pending rows remain in the review workflow until publication is separately approved. Public catalog and map empty states are therefore expected for this imported batch. Account provisioning and authenticated role acceptance remain deferred by owner decision.

## Earlier intake and source review

Reviewed 2026-12-14. This register records the initial 20 owner-supplied candidates and the source used to check each identity. The first batch contains five corroborated business records. Use the existing pending-verification state. All five location coordinates remain null. The sources are references for review, and third-party photos, ratings, marketing copy and prices were excluded.

| # | Candidate | Review outcome and source |
|---|---|---|
| 1 | Turf Nation | First-party name, Tejgaon site, business phone, football and cricket corroborated. [Operator](https://turfnationbd.com/) |
| 2 | JAFF Arena & Academy | First-party Bashundhara location and public phone corroborated. Football is the supported taxonomy for the futsal listing. Disagreeing map results require a confirmed venue pin. [Operator](https://jaff.com.bd/) · [Other listing](https://www.bookmybattle.com/turfs/jaff-arena-academy) |
| 3 | Chatto Turf | Listing matches the supplied phone and landmark. Hold for first-party branch or venue pin confirmation. [Directory](https://turfs.bd/venues/chatto-turf) |
| 4 | Riverview Sports Arena | Firingi Bazar/Bridge Ghat identity corroborated. The map point shown is identical to the one displayed for Oxygen on the same platform. Hold the pin and confirm the branch. [Listing](https://www.bookmybattle.com/turfs/riverview-sports-arena) · [Oxygen comparison](https://www.bookmybattle.com/turfs/oxygen-sports-zone) |
| 5 | Oxygen Sports Zone | First-party name, address, public phone and football corroborated. The operator reports online booking unavailable. No PlayFinder slots are created. [Operator](https://oxygensports.com.bd/aboutus) · [Football](https://www.oxygensports.com.bd/sports/d/4) |
| 6 | Game On Khulna | Operator brand and venue corroborated. Hold until the specific branch contact and pin match. [Operator](https://gameon.bd/) · [Sonadanga listing](https://www.bookmybattle.com/turfs/khulna/sonadanga) |
| 7 | Rajshahi Turf | First-party address, phone and football/cricket corroborated. Import as one campus without inferring separate venues from its courts. [Operator](https://rajshahiturf.com/) |
| 8 | Kick Off Rajshahi | First-party Shyampur address and phone corroborated. Distinct from the Nader Hazir Mor sites. [Operator](https://kickoffrajshahi.com/) |
| 9 | Play Land | Address and phone align with the candidate, but the directory classifies it as a gaming café. Keep separate from Rajshahi Turf and verify the physical turf and operator. [Directory](https://gamezonefinder.com/bd/gaming-cafes/rajshahi-division/rajshahi/play-land-multisport-game-zone) |
| 10 | Futsal Arena Sports Center | Boroikandi indoor venue corroborated. Confirm the branch contact and exact pin. [Directory](https://wanderlog.com/place/details/14845443/futsal-arena-sports-center) |
| 11 | Goal Indoor Sports Centre | Name, Kumarpara address and phone corroborated. Confirm branch location and contact with operator before public release. [Local directory](https://sylhettoday24.com/jayaga/gol-inador-sportas-sentar-silet) |
| 12 | Ball Park Sports Center | Similar Sadarpara ground has a different name, conflicting category and no matched business phone. Hold for identity resolution. [Similar listing](https://deshdirectory.com/business/ball-park-sports-ground-0xrxs0ko/) |
| 13 | Crossbar Indoor Football | Street and contact each have candidate matches. One listing describes Onside Sports Park in the body, so confirm venue identity and pin first. [Street listing](https://fitnessprobd.com/turf/crossbar-indoor-football-sylhet/) · [Conflicting listing](https://sports.sammx.com/turfs/crossbar-indoor-football/) |
| 14 | S.K. Sports Arena | Jafar Khan Road and phone corroborated. Confirm operator and pin before publication. [Listing](https://fitnessprobd.com/turf/s-k-sports-arena/) |
| 15 | Cumilla Turf Zone | Noapara Road and phone corroborated. Different name and landmark from K Ali. Confirm pins independently. [Listing](https://fitnessprobd.com/turf/cumilla-turf-zone/) |
| 16 | K Ali Sports Complex | Noapara location opposite Open University corroborated. Confirm business contact and exact pin independently from Cumilla Turf Zone. [Listing](https://www.localgymsandfitness.com/BD/Cumilla/537567036108847/K-ALI-Sports-Complex) |
| 17 | Ashrafpur Turf & Swimming Zone | Named in a local team’s match notice. The notice cannot establish the supplied branch address or phone. [Match notice](https://www.localgymsandfitness.com/BD/Cumilla/727388250457516/Thunder-Strikers) |
| 18 | Bhuiyan Turf Ground | Same-name listing has a different street and phone. Hold both fields until the operator confirms whether there are distinct branches. [Conflicting listing](https://www.khelbei.com/bhuiyan-turf-ground) |
| 19 | Doctors Sports Arena | Bahubal and phone corroborated. Directory reports football and cricket. Confirm the precise pin and cricket availability with the operator. [Listing](https://fitnessprobd.com/turf/doctors-sports-arena-bahubal/) |
| 20 | The Hub Tangail | Rabna Bypass and football corroborated. Confirm the public phone, operating details and pin. [Listing](https://fitnessprobd.com/turf/the-hub-tangail/) |

The staging importer uses the pinned database, ledger and SQL, and compares existing records by stable slug, normalized district/name and public business phone. It leaves matching rows in place. Publication, location pins and bookable slots require their own verified data. The additional Faridpur references are outside the first 20.

The staging run inserted five pending facilities and skipped zero existing records. Its readback verified the five slugs, addresses, business contacts, sports, pending status, null coordinates and no published slots or public catalog exposure. The other 15 candidates were held. The disposable repeat skipped all five, confirming the rerun behavior. [Staging evidence](../dist/playfinder-ai-local-acceptance/intake-20261214-135741-25464) · [Disposable intake evidence](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/local-run-Ms82iZT4)

## Final local acceptance follow-up

All 20 candidates are accounted for. The saved staging readback has **5 pending inserts, 0 skipped existing, 0 duplicate inserts, 15 held, 0 published and 0 verified pins**. No new staging intake was run this increment. The latest disposable repeat for the original import remains **0 inserted and 5 skipped**. A shared coordinate across sources is a pin conflict and does not establish a duplicate facility identity.

- Turf Nation's first-party map searches its street address. The BookMyBattle point and Khelbei map center differ, so the location stays null. [Operator](https://turfnationbd.com/contact) [BookMyBattle](https://www.bookmybattle.com/turfs/turf-nation) [Khelbei](https://www.khelbei.com/turf-nation)
- JAFF's first-party embed and Waze identify the same named venue, while the BookMyBattle coordinates disagree with the Bashundhara Main Gate reference. The embed center does not establish the exact entrance. Confirm the pin before publishing. [Operator](https://jaff.com.bd/) [Waze](https://www.waze.com/live-map/directions/bd/dhaka-division/dhaka/jaff-arena-and-academy?to=place.ChIJIzmzlPzHVTcRtdcrjrbrsT0) [BookMyBattle](https://www.bookmybattle.com/turfs/jaff-arena-academy)
- Riverview and Oxygen display the same coordinate in BookMyBattle despite separate Firingi Bazar and Bayazid addresses. The Oxygen operator embeds a venue-named map for its own address, but an embed viewport is insufficient to verify the precise marker. Require separate branch pins. [Riverview](https://www.bookmybattle.com/turfs/riverview-sports-arena) [Oxygen listing](https://www.bookmybattle.com/turfs/oxygen-sports-zone) [Oxygen operator](https://oxygensports.com.bd/contactus)
- Rajshahi Turf has an operator-confirmed campus, but its site uses a venue search for directions. Kick Off has a separate operator-confirmed Shyampur address. Keep Play Land separate and held because the matching directory categorizes it as a gaming café. [Rajshahi Turf](https://rajshahiturf.com/) [Kick Off](https://kickoffrajshahi.com/) [Play Land directory](https://gamezonefinder.com/bd/gaming-cafes/rajshahi-division/rajshahi/play-land-multisport-game-zone)

Local draft 015 adds an audited Super Admin pin approval for a proposed coordinate and its address revision. The review form can record the first sourced pin on an unassigned intake record. Only approved pins on public facilities enter Discover and facility maps. A change to the address or coordinates clears the existing approval. Facility publication and slot availability stay separate. After staging approval and deployment, obtain an operator-provided exact pin or corroborated place record with a public source and record the verification in the Super Admin dashboard. Preserve nulls for unresolved sources. Leaflet requires no additional map credential for this flow. [Draft scopes](STAGING_COMMUNITY_CHECKPOINTS_013_015.md)

## Full Appendix A pending intake

The original 20 supplied records are versioned in [the source dataset](../tools/staging-intake/appendix-a-facilities.json). It retains the supplied sports descriptions and contact values. Futsal and indoor football map to the existing `football` lookup. Generic sports labels and unconfirmed cricket do not introduce sports tags. The remaining identity or branch uncertainty is recorded above. The pending intake can store these records without verifying or publishing them.

The 20-row importer compares canonical slugs, normalized district/name and supplied phones, and stops the entire batch on an ambiguous identity. It retains the five previously stored rows and writes sports tags with the new pending row in the same statement. Its independent readback verifies stored data, visibility, absence of slots or coordinates, and preservation of existing rows. [Guarded runner](../tools/staging-intake/run-appendix-a-20.ps1)

| Evidence | Inserted | Existing skips or matches | Missing | Published | Coordinates |
|---|---:|---:|---:|---:|---:|
| Disposable expansion of the first five | 15 | 5 | 0 | 0 | 0 |
| Disposable repeat | 0 | 20 | 0 | 0 | 0 |
| Actual staging readback after the latest stopped write | 0 new verified | 5 | 15 | 0 among matched rows | 0 among matched rows |

The first live attempt successfully reconciled 20 identities but stopped on a PowerShell 5.1 array shape mismatch before any write. The parser now handles both supported envelopes. The CLI returned native exit 1 on the following write attempts without a captured SQLSTATE. The latest readback confirmed five existing rows remained and all 15 intended new rows were still missing. The exact reason for the native write rejection remains unresolved. Keep the original evidence and diagnose it as a staging intake failure. [Disposable evidence](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/local-run-IcIcrjI6) [Latest staging evidence](../dist/playfinder-ai-local-acceptance/appendix-a-20-20261214-155937-19796)
