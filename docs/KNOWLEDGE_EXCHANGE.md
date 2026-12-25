# Offline Knowledge Exchange

## Demonstration

Use two test accounts and synthetic materials. On the contributor account add a lecture to a notebook. In Knowledge Exchange choose **Share a concept**, copy a passage or type an explanation, choose an alias and give a supporting chapter or page. Edit out all personal or restricted details. Complete notes require a separate explicit option. Only the editable plain text enters the pack. The file size limit applies to either option.

Choose **Check and preview**. The exact JSON shown is the entire file. Check the material, permissions and identifying details yourself. Confirm both checkboxes. Changing a field invalidates the preview and resets consent. Approve, open the history entry and download the pack. No recipient is contacted. Approval creates a separate snapshot that survives changes to the original, including deletion of the notebook. Remove or revoke it separately.

On the other account choose **Import a pack**, select the target notebook and choose the received JSON file. Inspect the source claim, attribution, keywords and any matching private passage. Accept a supplement to read it from Exchange history. Rejection stores only a decision record with the file fingerprint, owner, notebook and date. Discarding the preview saves nothing. No pack modifies the original notes, updates the retrieval index or enters model training. Deleting the target notebook deletes its import decisions and feedback.

## Consent and privacy

- Private is the default. Each manual version 1 pack contains one item with a fresh random UUID, material type, title, subject, group, public alias, reference and reviewed text. No account fields, file paths, source identifiers, filenames, private vectors or timestamps are included automatically. Aliases and group names are unverified labels. Group filters organize your own records only.
- Screening flags contact details, IDs, paths, private metadata, sensitive phrases, hidden characters and active markup. Possible names receive a separate warning since academic titles can match. These are fallible heuristics. A short name, non-English identifier or contextual disclosure can evade them. Manual rights and privacy review is essential. Keep identifying data out of every field.
- Exact UTF-8 JSON is limited to 64 KiB. A concept supports 3,000 characters, complete note text 32,000 subject to the byte cap. The API rejects duplicate keys, extra fields, altered formatting, hidden controls and malformed content. It decodes no archives and fetches no links. File fingerprints bind approvals, decisions and withdrawal to one version. They cannot prove authorship.
- SQLite revision 12 keeps approved and accepted snapshots separate from sources. Routes under /api/exchange gate all personal history, downloads, reviews and decisions by account. The only shared signals are counts and local teacher status for the exact supplied pack, plus local withdrawal. Recipients make an explicit choice before adding feedback.
- Revoking or removing an approved contribution disables local download and reimport, hides the same content from local history after refresh and retains a digest to enforce the withdrawal. Revocation clears the contributor snapshot. It cannot delete downloaded files, other devices, backups, separately stored recipient copies or content already displayed in a window. A modified file is a different version. No remote deletion, revocation authority or network synchronization exists.

## Assessing quality

Topic overlap compares normalized keywords with up to 300 reviewed notebook passages. Exact normalized text matches are treated as duplicates. A matching title with different wording flags a possible conflict for human comparison. Absence in sampled material is a possible gap only. A word count, sentence count, longest sentence, topic mention, example wording and supplied reference help a human assess the explanation. They do not prove its correctness. The local comparison stays out of the file.

An accepting account can mark one exact item helpful or report it for review. These counts are visible to other local holders of the file. Local teachers must also manually receive and accept the specific file. There is no public feed or private document access. Each helpful vote on an active contribution awards one point. Three points earn the Helpful contributor badge. Points and feedback are recomputed when records change. A local block overrides verification. Removing a review, its parent import or the teacher permission withdraws that authority. Separate installations have independent moderation records.

Teacher permission requires an administrator with direct database access to identify a trusted, existing local account. No account is privileged by default. With the backend stopped after first launch and a verified backup, an administrator can run the following from backend. The command prompts privately for the existing account email. Replace grant with remove to withdraw the permission.

```powershell
.\.venv\Scripts\python.exe -m app.teacher grant
```

This is an optional administration operation. Development tests used disposable accounts exclusively.

## Future institutional service

An optional campus server would require separate deployment authorization, institutional identity checks, membership and teacher roles, consent per snapshot and group, an isolated approved-content index, rate limits and an audited moderation queue. A withdrawal ledger would allow connected peers to stop offering revoked versions. Offline copies would still require recipient action. A future client would need independent, explicit opt-in before contacting any campus service. This build implements no such service, synchronization job or external connection.

## Verification

Use tests/test_exchange.py and e2e/exchange.spec.ts as described in the [test plan](TEST_PLAN.md). Tests compare exported bytes to the preview, confirm unselected details stay private and exercise malformed input, duplicate and conflict warnings, permission changes, removal, voting and withdrawal. The Chrome demonstration transfers a synthetic file between sessions on the same test installation. Physical transfer between separate devices has not been tested.
