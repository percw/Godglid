# The Google Sheet

GodGlid creates this sheet on first sign-in. It is the only place your tests are stored, apart from a copy on your device.

One row per test result: a session with eight pairs takes eight rows that share `session_id`.

| Tab Name | Columns |
| --- | --- |
| `GodGlid_Config` | `key`, `value` (rows: `team_name`, `created_at`, `wax_inventory_json`, `race_bags_json`, `places_json`) |
| `GodGlid_Athletes` | `id`, `name`, `avatar_initials`, `team` |
| `GodGlid_Testers` | `id`, `name`, `initials` |
| `GodGlid_Skis` | `id`, `nickname`, `owner_id`, `brand`, `model`, `technique`, `construction`, `grind`, `structure`, `fa`, `hr`, `p1`, `p2`, `is_active`, `created_at`, `current_grind_since`, `grind_history_json` |
| `GodGlid_Sessions` | `session_id`, `date`, `location`, `session_type`, `product_category`, `test_mode`, `protocol`, `tester_name`, `air_temp`, `snow_temp`, `humidity`, `snow_type`, `grain_shape`, `track_state`, `notes`, `result_id`, `rank`, `ski_id`, `product_name`, `bib`, `diff_cm`, `grind`, `structure`, `is_race_pair`, `feeling`, `kick_score`, `glide_score`, `is_blind_test`, `blind_code`, `kick_base`, `kick_middle`, `kick_top` |

GodGlid also writes `GodGlid_Oversikt`, a first tab with one line per active pair: glide tests, wins, average gap, grip score and last test date. It is rebuilt after every sync, so edits there are overwritten.

Columns are found by position. Keep the header row and the column order in the other tabs; rows can be sorted and values edited freely.

Sync compares three versions: the sheet as it was last read, this device, and the sheet now. Only your own changes are written on top of teammates' rows. If both sides changed the same record, yours is kept and the app names the record.

## Several people in one sheet

- Each person is listed under their own name in `GodGlid_Athletes` when they first save something. `owner_id` in `GodGlid_Skis` says whose pair it is.
- A pair is known by its number, and a number can only be used once in the sheet. If a friend already has a pair 12, yours is saved as `12-KN` (12 and your initials). Tests you logged with it follow along.
- New rows are added at the end, and a changed pair or test only rewrites its own rows, so people can save at the same moment.
- The app checks once a minute whether the sheet has changed, and only reads it then. If Google asks it to slow down, it waits and tries again.
