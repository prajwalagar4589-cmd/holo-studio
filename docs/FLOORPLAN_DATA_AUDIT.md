# Floor-Plan Dataset and Provenance Audit

**Date:** 22 December 2026  
**Status:** Audit framework and known-source inventory; licence status not independently confirmed.  
**Rule:** No dataset is approved for training or commercial use until the exact source, version, licence and permitted use are verified.

## 1. Known material

The imported Claude archive manifest records:
- 5,557 plan JSON files (approximately 16 MB).
- 62 training-pair files/images (approximately 9.2 MB).
- 15 example JSON files.
- A 1.32 MB scan_model.joblib model.
- Related scripts for segmentation, floor-plan processing and training.

The manifest says these files were present in the source archive but were not all committed to the destination Git repository at the time of import. Verify current branch contents before relying on their availability.

The imported server's local blueprint reader states that it expects a ResPlan colour-style plan. This describes an implementation assumption; it does not establish the dataset's legal terms or quality.

## 2. Source-by-source register

| Source / asset | Current evidence | Licence / commercial rights | Decision |
|---|---|---|---|
| Imported ResPlan-style plans | Referenced by imported code and archive notes | Not verified in this audit | Hold from commercial training pending source and licence verification |
| Imported training pairs | Listed in archive manifest | Not verified | Hold |
| Imported example plans | Listed in archive manifest | Not verified | Hold |
| Trained scan_model.joblib | Listed in archive manifest | Training provenance and model terms not verified | Hold |
| User-uploaded property plans | Future product input | User permission/contract required; ownership may belong to third party | Process only with explicit rights/consent and no training by default |
| Public web images/plans | Not approved by default | Copyright/terms vary by source | Do not scrape/use until rights confirmed |
| Synthetic generated plans | Can be created internally | Record generator and source assets | Candidate for controlled tests after human review |

## 3. Required metadata for every dataset
- Dataset name and exact version.
- Original source URL/provider and retrieval date.
- Original author/rights holder if known.
- Licence name and full text/URL.
- Commercial use allowed? Yes/No/Unclear.
- Derivative works allowed? Yes/No/Unclear.
- Model training allowed? Yes/No/Unclear.
- Redistribution allowed? Yes/No/Unclear.
- Attribution requirements.
- Privacy/property-data restrictions.
- File count, formats, hashes and data dictionary.
- Known geographic/style bias and annotation quality.
- Train/validation/test split and leakage controls.
- Approval owner and review date.

## 4. Dataset quality checks
- Confirm coordinate units and scale provenance.
- Check room polygons and dimensions against labels/ground truth.
- Identify doors, windows and wall thickness where available.
- Identify whether the plan is a rendered image, vector drawing or structured geometry.
- Record missing vertical dimensions.
- Detect duplicates and near-duplicates.
- Check labels and annotations manually on a sample.
- Keep original source separate from normalized derivatives.
- Do not treat a colour segmentation class as ground truth without validation.

## 5. Benchmark separation
- Training data: only rights-cleared examples approved for the intended use.
- Validation data: tune processing and thresholds; not final reporting.
- Held-out test data: separate properties not used in prompts, training or tuning.
- Customer uploads: excluded from training by default.

Split by property/project, not random crops from the same plan, to reduce leakage.

## 6. Next actions
1. Extract the original archive and verify exact dataset folder names/files.
2. Recover source attribution and licence documents supplied with the archive.
3. Search for the original dataset provider's current terms and preserve a dated copy.
4. Confirm whether trained weights can be used commercially and whether training inputs are licensed.
5. Create a provenance CSV/JSON manifest with hashes.
6. Exclude unresolved assets from commercial training and public demos.
7. Build a small hand-verified benchmark with known dimensions.

No licence or commercial permission is asserted by this audit.
